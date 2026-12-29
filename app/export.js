// Turns a pattern you wrote into a PDF or plain text. Made on this device, with no library.
(function (root) {
  'use strict';
  const FULL = [
    ['MR', /\bMR\b/, 'magic ring'], ['ch', /\bch\b/i, 'chain'], ['sl st', /\bsl ?st\b/i, 'slip stitch'], ['sc', /\bsc\b/i, 'single crochet'], ['hdc', /\bhdc\b/i, 'half double crochet'], ['dc', /\bdc\b/i, 'double crochet'], ['tr', /\btr\b/i, 'treble crochet'],
    ['inc', /\binc\b/i, 'increase: 2 stitches in the same stitch'], ['dec', /\bdec\b/i, 'decrease: 2 stitches worked together'], ['k', /\bk\d*\b/, 'knit'], ['p', /\bp\d*\b/, 'purl'], ['m1', /\bm1\b/i, 'make 1 stitch'], ['m1p', /\bm1p\b/i, 'make 1 stitch purlwise'],
    ['k2tog', /\bk2tog\b/i, 'knit 2 together'], ['p2tog', /\bp2tog\b/i, 'purl 2 together'], ['rep', /\brep\b/i, 'repeat'], ['st', /\bsts?\b/i, 'stitch'],
  ];
  const line = (kind, text, label = '') => ({ kind, text: text.trim(), label });

  // Everything that goes in the pattern, in order. The PDF and the text version both come from this.
  function outline(t, extra = {}) {
    const out = [];
    const list = (extra.materials || t.materials || []).filter(Boolean);
    if (list.length) out.push(line('h', 'Materials'), ...list.map((m) => line('item', m)));
    const all = t.parts.flatMap((q) => q.rows.flatMap((r) => [r.text, r.before || ''])).join('\n');
    const used = FULL.filter(([, re]) => re.test(all));
    if (used.length) {
      out.push(line('h', 'Abbreviations'), ...used.map(([a, , b]) => line('item', `${a} = ${b}`)));
      if (/\) x \d/.test(all)) out.push(line('item', '( ) x 6 = repeat what’s inside that many times'));
      out.push(line('item', 'The number in parentheses at the end is how many stitches you should have.'));
    }
    if (extra.notes) out.push(line('h', 'Notes'), ...extra.notes.split('\n').filter((x) => x.trim()).map((x) => line('p', x)));
    for (const q of t.parts) {
      if (!q.rows.length) continue;
      out.push(line('h', q.make > 1 ? `${q.name} (make ${q.make})` : q.name));
      const [one, some] = (q.word || (t.craft === 'knit' ? 'row' : 'round')) === 'row' ? ['Row', 'Rows'] : ['Rnd', 'Rnds'];
      for (let i = 0; i < q.rows.length; i++) {
        const r = q.rows[i];
        if (r.before) out.push(...r.before.split('\n').filter((x) => x.trim()).map((x) => line('p', x)));
        let j = i;
        while (r.n && q.rows[j + 1] && q.rows[j + 1].n === q.rows[j].n + 1 && q.rows[j + 1].text === r.text && String(q.rows[j + 1].st) === String(r.st) && !q.rows[j + 1].before) j += 1;
        const st = r.st === null || r.st === undefined || r.how === 'sum' || root.Parser.given(r.text).st !== null ? '' : ` (${Array.isArray(r.st) ? r.st.join(', ') : r.st})`;
        if (!r.n) out.push(line('p', r.text)); else out.push(line('row', r.text.replace(/\s*\n\s*/g, ' ') + st, j > i ? `${some} ${r.n}-${q.rows[j].n}:` : `${one} ${r.n}:`));
        i = j;
      }
      if (q.after) out.push(...q.after.split('\n').filter((x) => x.trim()).map((x) => line('p', x)));
    }
    return out;
  }
  const text = (t, extra = {}) => [t.title, extra.by ? `by ${extra.by}` : '', ...outline(t, extra).map((l) => (l.kind === 'h' ? `\n${l.text.toUpperCase()}` : l.kind === 'row' ? `${l.label} ${l.text}` : l.kind === 'item' ? `- ${l.text}` : l.text))].filter((x) => x !== '').join('\n');

  // ---------- PDF ----------
  // Widths of the two built-in fonts, for characters 32 to 126.
  const digits = Array(10).fill(556);
  const WIDTHS = {
    F1: [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, ...digits, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584],
    F2: [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, ...digits, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584],
  };
  const HIGH = { '€': 128, '…': 133, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '™': 153, 'Š': 138, 'š': 154, 'Ž': 142, 'ž': 158, 'Œ': 140, 'œ': 156 };
  const code = (ch) => { const n = ch.codePointAt(0); return HIGH[ch] || ((n >= 32 && n < 127) || (n >= 160 && n < 256) ? n : 0); };
  // The built-in fonts only know Western letters. `lost` says when something had to be left out.
  function fit(s, note) {
    let out = '';
    for (const ch of s.normalize('NFC').replace(/[\t\u2009\u202f]/g, ' ').replace(/\u2212/g, '-')) {
      if (code(ch)) out += ch;
      else if (!/[\p{Extended_Pictographic}\u200d\ufe0f\u20e3]/u.test(ch) && note) note.lost = true;
    }
    return out;
  }
  function wide(s, font, size) {
    let w = 0;
    for (const ch of s) { const base = ch.normalize('NFD').codePointAt(0); w += base >= 32 && base < 127 ? WIDTHS[font][base - 32] : 556; }
    return (w * size) / 1000;
  }
  function wrap(s, font, size, room) {
    const out = [''];
    for (let word of s.split(/\s+/).filter(Boolean)) {
      while (wide(word, font, size) > room) { let k = word.length; while (k > 1 && wide(word.slice(0, k), font, size) > room) k -= 1; if (out[out.length - 1]) out.push(''); out[out.length - 1] = word.slice(0, k); out.push(''); word = word.slice(k); }
      const last = out[out.length - 1];
      const next = last ? `${last} ${word}` : word;
      if (wide(next, font, size) <= room) out[out.length - 1] = next; else out.push(word);
    }
    return out;
  }
  const show = (s) => `<${[...s].map((ch) => code(ch).toString(16).padStart(2, '0')).join('')}>`;

  const loadImage = (src) => new Promise((yes, no) => { const i = new Image(); i.onload = () => yes(i); i.onerror = no; i.src = src; });
  const jpeg = async (canvas) => ({ w: canvas.width, h: canvas.height, bytes: new Uint8Array(await (await new Promise((r) => { canvas.toBlob(r, 'image/jpeg', 0.92); })).arrayBuffer()) });

  // The colourful top of the first page: title, name and the spider wearing the project's yarn.
  async function banner(title, by, tint, yarn) {
    const c = document.createElement('canvas');
    c.width = 1836; c.height = 560;
    const g = c.getContext('2d');
    g.fillStyle = tint;
    g.fillRect(0, 0, c.width, c.height);
    await document.fonts.load('800 100px Grandstander').catch(() => {});
    const art = root.Spider.draw('happy', yarn).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="1040" height="980" ');
    try {
      const pic = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(art)}`);
      g.fillStyle = '#1f1923';
      g.fillRect(1553, 0, 8, 90);
      g.drawImage(pic, 1337, 70, 440, 415);
    } catch { /* the title still works without the picture */ }
    g.fillStyle = '#1f1923';
    let size = 132;
    let lines = [];
    for (; size > 56; size -= 8) {
      g.font = `800 ${size}px Grandstander, system-ui, sans-serif`;
      lines = [''];
      for (const word of title.split(/\s+/)) { const next = `${lines[lines.length - 1]} ${word}`.trim(); if (g.measureText(next).width <= 1130) lines[lines.length - 1] = next; else lines.push(word); }
      if (lines.length <= 2 && lines.every((l) => g.measureText(l).width <= 1130)) break;
    }
    const tall = lines.length * size * 1.05 + (by ? 78 : 0);
    let y = (c.height - tall) / 2 + size * 0.86;
    for (const l of lines.slice(0, 4)) { g.fillText(l, 150, y, 1150); y += size * 1.05; }
    if (by) { g.font = '600 46px system-ui, -apple-system, sans-serif'; g.fillText(`by ${by}`, 152, y + 4, 1130); }
    return jpeg(c);
  }

  async function pdf(t, extra = {}) {
    const W = 612; const H = 792; const L = 50; const R = W - 50;
    const note = { lost: false };
    const pages = [];
    let ops = [];
    let y = 0;
    const images = [];
    const put = (font, size, x, at, s, hidden) => { if (s) ops.push(`q BT ${hidden ? '3 Tr ' : ''}/${font} ${size} Tf ${x.toFixed(2)} ${at.toFixed(2)} Td ${show(s)} Tj ET Q`); };
    const image = (img, x, at, w, h) => { images.push(img); ops.push(`q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${at.toFixed(2)} cm /I${images.length} Do Q`); };
    const newPage = () => { ops = []; pages.push(ops); y = H - 56; };
    const room = (h) => { if (y - h < 60) newPage(); };
    newPage();
    const bannerH = (W * 560) / 1836;
    // Real text sits behind the picture, so the title can be searched and copied.
    put('F2', 24, L, H - 90, fit(t.title), true);
    image(await banner(t.title, extra.by || '', extra.tint || '#cbb8fb', extra.yarn || '#ffd766'), 0, H - bannerH, W, bannerH);
    y = H - bannerH - 34;
    if (extra.photo) {
      try {
        const url = URL.createObjectURL(extra.photo);
        const pic = await loadImage(url);
        const c = document.createElement('canvas');
        const k = Math.min(1, 1400 / Math.max(pic.naturalWidth, pic.naturalHeight));
        c.width = Math.round(pic.naturalWidth * k); c.height = Math.round(pic.naturalHeight * k);
        c.getContext('2d').drawImage(pic, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        const h = Math.min(250, ((R - L) * c.height) / c.width);
        const w = (h * c.width) / c.height;
        image(await jpeg(c), (W - w) / 2, y - h + 12, w, h);
        y -= h + 18;
      } catch { /* leave the photo out */ }
    }
    for (const l of outline(t, extra)) {
      const s = fit(l.text, note);
      if (l.kind === 'h') {
        y -= 14;
        room(64);
        const rows = wrap(s, 'F2', 17, R - L);
        for (const r of rows) { put('F2', 17, L, y, r); y -= 21; }
        y -= 3;
      } else if (l.kind === 'row') {
        const x = L + Math.max(66, wide(l.label, 'F2', 11) + 10);
        wrap(s, 'F1', 11, R - x).forEach((r, i) => { room(17); if (!i) put('F2', 11, L, y, l.label); put('F1', 11, x, y, r); y -= 16; });
        y -= 3;
      } else {
        const x = l.kind === 'item' ? L + 13 : L;
        if (l.kind === 'p') y -= 3;
        wrap(s, 'F1', 11, R - x).forEach((r, i) => { room(17); if (!i && l.kind === 'item') put('F1', 11, L, y, '•'); put('F1', 11, x, y, r); y -= 16; });
        if (l.kind === 'p') y -= 5;
      }
    }
    pages.forEach((p, i) => { ops = p; const f = fit(`${t.title}${extra.by ? ` by ${extra.by}` : ''}`); put('F1', 9, L, 34, wrap(f, 'F1', 9, 400)[0]); const n = `${i + 1} / ${pages.length}`; put('F1', 9, R - wide(n, 'F1', 9), 34, n); });

    // Put the file together: numbered objects, then a table of where each one starts.
    const enc = new TextEncoder();
    const chunks = [];
    let at = 0;
    const starts = [];
    const push = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; chunks.push(b); at += b.length; };
    const obj = (n, head, body) => { starts[n] = at; push(`${n} 0 obj\n${head}`); if (body) { push('\nstream\n'); push(body); push('\nendstream'); } push('\nendobj\n'); };
    const firstPage = 5 + images.length;
    push('%PDF-1.4\n');
    obj(1, '<</Type/Catalog/Pages 2 0 R>>');
    obj(2, `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${firstPage + i * 2} 0 R`).join(' ')}]>>`);
    ['Helvetica', 'Helvetica-Bold'].forEach((f, i) => obj(3 + i, `<</Type/Font/Subtype/Type1/BaseFont/${f}/Encoding/WinAnsiEncoding>>`));
    images.forEach((m, i) => obj(5 + i, `<</Type/XObject/Subtype/Image/Width ${m.w}/Height ${m.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${m.bytes.length}>>`, m.bytes));
    pages.forEach((p, i) => {
      const body = enc.encode(p.join('\n'));
      obj(firstPage + i * 2, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Contents ${firstPage + i * 2 + 1} 0 R/Resources<</Font<</F1 3 0 R/F2 4 0 R>>/XObject<<${images.map((_, k) => `/I${k + 1} ${5 + k} 0 R`).join('')}>>>>>>`);
      obj(firstPage + i * 2 + 1, `<</Length ${body.length}>>`, body);
    });
    const info = firstPage + pages.length * 2;
    const utf = (s) => `<feff${Array.from({ length: s.length }, (_, i) => s.charCodeAt(i).toString(16).padStart(4, '0')).join('')}>`;
    obj(info, `<</Title${utf(t.title)}${extra.by ? `/Author${utf(extra.by)}` : ''}>>`);
    const table = at;
    push(`xref\n0 ${info + 1}\n0000000000 65535 f \n${Array.from({ length: info }, (_, i) => `${String(starts[i + 1]).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size ${info + 1}/Root 1 0 R/Info ${info} 0 R>>\nstartxref\n${table}\n%%EOF\n`);
    return { blob: new Blob(chunks, { type: 'application/pdf' }), pages: pages.length, lost: note.lost };
  }
  root.Exporter = { outline, text, pdf };
})(window);
