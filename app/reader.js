// Opens a PDF, Word or text file and gives back its lines, in reading order. Nothing leaves this device.
(function (root) {
  'use strict';
  const HERE = document.currentScript.src;
  let lib = null;
  async function pdfjs() {
    if (!lib) {
      lib = await import('./vendor/pdf.min.mjs');
      lib.GlobalWorkerOptions.workerSrc = new URL('vendor/pdf.worker.min.mjs', HERE).href;
    }
    return lib;
  }
  const openPdf = async (blob) => (await pdfjs()).getDocument({ data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false }).promise;

  const median = (list) => { const s = [...list].sort((a, b) => a - b); return s[s.length >> 1] || 0; };
  const ROWLABEL = /^\s*(?:rnds?|rounds?|rows?|r)\.?\s*\d+(?:\s*[-–&]\s*\d+)?\s*[:.]?\s*$/i;

  // Groups loose words into lines, top to bottom.
  function toLines(items) {
    const rows = [];
    for (const it of [...items].sort((a, b) => b.y - a.y || a.x - b.x)) {
      const row = rows.find((r) => Math.abs(r.y - it.y) < Math.max(2, 0.45 * (it.str.trim().length < 4 || r.items.every((i) => i.str.trim().length < 4) ? Math.max : Math.min)(r.size, it.size)));
      if (row) { row.items.push(it); if (it.size > row.size) { row.size = it.size; row.y = it.y; } } else rows.push({ y: it.y, size: it.size, items: [it] });
    }
    return rows.sort((a, b) => b.y - a.y).map((r) => {
      r.items.sort((a, b) => a.x - b.x);
      let text = '';
      let end = null;
      for (const it of r.items) {
        if (end !== null && it.x - end > 0.14 * it.size && !/\s$/.test(text) && !/^\s/.test(it.str)) text += ' ';
        text += it.str;
        end = Math.max(end === null ? -Infinity : end, it.x + it.w);
      }
      return { text, y: r.y, size: r.size, x: r.items[0].x };
    });
  }

  // Finds an empty strip down the middle of the page. Titles may cross it.
  function gutter(items, width) {
    let best = null;
    for (let x = width * 0.3; x <= width * 0.7; x += width * 0.01) {
      const crossing = items.filter((i) => i.x < x && i.x + i.w > x).length;
      const left = items.filter((i) => i.x + i.w <= x);
      const right = items.filter((i) => i.x >= x);
      if (crossing > items.length * 0.12) continue;
      if (!best || crossing < best.crossing) best = { x, crossing, left, right };
    }
    if (!best) return null;
    const l = toLines(best.left);
    const r = toLines(best.right);
    if (l.length < 4 || r.length < 4) return null;
    if (l.filter((a) => ROWLABEL.test(a.text)).length > l.length * 0.4) return null; // a table: label | instruction
    const wide = (side) => median(toLines(side).map((line) => side.filter((i) => Math.abs(i.y - line.y) < 3).reduce((a, i) => a + i.w, 0)));
    if (wide(best.left) < width * 0.12 || wide(best.right) < width * 0.12) return null;
    // Lines whose two halves almost touch are ordinary sentences.
    const starts = best.right.map((i) => i.x);
    const edge = median(starts);
    if (starts.filter((s) => Math.abs(s - edge) < width * 0.04).length < starts.length * 0.35) return null;
    return best.x;
  }

  async function readPdf(blob) {
    const doc = await openPdf(blob);
    const pages = [];
    let title = { text: '', size: 0 };
    for (let n = 1; n <= Math.min(doc.numPages, 200); n++) {
      const page = await doc.getPage(n);
      const width = page.getViewport({ scale: 1 }).width;
      const content = await page.getTextContent();
      const items = content.items.filter((i) => i.str && i.str.trim() && Math.abs(i.transform[1]) < 0.1 * Math.abs(i.transform[0] || 1))
        .map((i) => ({ str: i.str, x: i.transform[4], y: i.transform[5], w: i.width, size: Math.hypot(i.transform[2], i.transform[3]) || i.height }));
      const split = gutter(items, width);
      let groups = [items];
      if (split) {
        // Whatever sits above the columns, or crosses them, is read first.
        const across = items.filter((i) => i.x < split && i.x + i.w > split);
        groups = [across, items.filter((i) => i.x + i.w <= split), items.filter((i) => i.x >= split)];
      }
      const lines = [];
      for (const g of groups) {
        const set = toLines(g);
        const step = median(set.slice(1).map((l, i) => set[i].y - l.y).filter((d) => d > 0));
        set.forEach((l, i) => {
          const drop = i ? set[i - 1].y - l.y : Infinity;
          if (drop > Math.max(1.35 * step, 1.75 * l.size)) lines.push({ text: '' });
          lines.push(l);
        });
      }
      if (n <= 2) for (const l of lines) if (l.text && l.size > title.size * 1.05 && /[a-z]{3}/i.test(l.text) && l.text.length < 60) title = { ...l, next: lines[lines.indexOf(l) + 1] };
      pages.push(lines);
      page.cleanup();
    }
    let name = title.text;
    if (title.next && title.next.text && title.next.size > title.size * 0.9 && title.next.text.length < 40) name += ` ${title.next.text}`;
    const count = doc.numPages;
    await doc.destroy();

    // Headers and footers: the same words on many pages, apart from the page number.
    const key = (t) => t.replace(/\d+/g, '#').replace(/\s+/g, ' ').trim().toLowerCase();
    const seen = new Map();
    pages.forEach((p) => new Set(p.map((l) => key(l.text)).filter(Boolean)).forEach((k) => seen.set(k, (seen.get(k) || 0) + 1)));
    const often = Math.max(3, pages.length * 0.4);
    const lines = pages.flatMap((p) => [...p.filter((l) => !l.text || root.Parser.readLabel(l.text) || seen.get(key(l.text)) < often), { text: '' }]);
    return { lines, title: name.replace(/\s+/g, ' ').trim(), pages: count };
  }

  // A .docx is a zip holding one big XML file.
  async function docxXml(blob) {
    const buf = await blob.arrayBuffer();
    const v = new DataView(buf);
    let end = buf.byteLength - 22;
    while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) throw new Error('not a Word file');
    let at = v.getUint32(end + 16, true);
    for (let i = v.getUint16(end + 10, true); i > 0; i--) {
      const size = v.getUint32(at + 20, true);
      const nameLen = v.getUint16(at + 28, true);
      const name = new TextDecoder().decode(new Uint8Array(buf, at + 46, nameLen));
      if (name === 'word/document.xml') {
        const local = v.getUint32(at + 42, true);
        const from = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
        const data = new Blob([new Uint8Array(buf, from, size)]);
        if (v.getUint16(at + 10, true) === 0) return data.text();
        return new Response(data.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      }
      at += 46 + nameLen + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
    }
    throw new Error('not a Word file');
  }
  async function readDocx(blob) {
    const xml = new DOMParser().parseFromString(await docxXml(blob), 'application/xml');
    const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    const lines = [];
    for (const p of xml.getElementsByTagNameNS(W, 'p')) {
      let text = '';
      let bold = 0;
      let size = 0;
      for (const r of p.getElementsByTagNameNS(W, 'r')) {
        let part = '';
        for (const c of r.children) part += c.localName === 't' ? c.textContent : c.localName === 'br' ? '\n' : c.localName === 'tab' ? ' ' : '';
        const b = r.getElementsByTagNameNS(W, 'b')[0];
        if (b && b.getAttributeNS(W, 'val') !== '0') bold += part.length;
        const s = r.getElementsByTagNameNS(W, 'sz')[0];
        if (s) size = Math.max(size, Number(s.getAttributeNS(W, 'val')) / 2);
        text += part;
      }
      for (const t of text.split('\n')) lines.push({ text: t, hard: true, bold: bold > text.length * 0.7, size });
    }
    const top = lines.filter((l) => l.text.trim()).slice(0, 3).sort((a, b) => b.size - a.size)[0];
    return { lines, title: top && top.text.length < 60 ? top.text.trim() : '', pages: 0 };
  }

  async function read(file) {
    const head = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
    const start = String.fromCharCode(...head);
    if (start.includes('%PDF')) return { type: 'pdf', ...(await readPdf(file)) };
    if (start.startsWith('PK')) return { type: 'docx', ...(await readDocx(file)) };
    if (/\.txt$/i.test(file.name || '') || file.type === 'text/plain') return { type: 'text', lines: (await file.text()).split(/\r?\n/), title: '', pages: 0 };
    throw new Error('kind');
  }

  // Draws one page of the original, for looking things up.
  async function drawPage(doc, n, width) {
    const page = await doc.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: (width * Math.min(window.devicePixelRatio || 1, 2.5)) / base.width });
    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
    page.cleanup();
    return canvas;
  }
  root.Reader = { read, openPdf, readDocx, drawPage };
})(window);
