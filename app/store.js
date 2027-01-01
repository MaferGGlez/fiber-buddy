// Everything is saved on this device: lists in localStorage, pattern files and photos in IndexedDB.
(function (root) {
  'use strict';
  const KEY = 'fiber-buddy.v1';
  const DEMO = new URLSearchParams(location.search).get('demo') === '1';
  const THEMES = ['lilac', 'butter', 'pink', 'mint', 'sky', 'peach'];
  const STATUSES = ['active', 'planned', 'done'];
  const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const blank = () => ({ yarns: [], patterns: [], projects: [], lastBackup: null });

  // Reads only the shape this app writes, so a damaged backup can't break it.
  const str = (v, max = 200) => (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, max) : '');
  const int = (v, lo, hi, or) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Math.min(hi, Math.max(lo, Math.round(Number(v)))) : or);
  const dec = (v, or = 0) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.min(100000, Math.round(Number(v) * 100) / 100) : or);
  const list = (v, max = 500) => (Array.isArray(v) ? v.slice(0, max) : []);
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const okId = (v) => (/^[\w-]{1,40}$/.test(str(v)) ? str(v) : id());
  const count = (v) => (Array.isArray(v) ? v.slice(0, 20).map((n) => int(n, 0, 99999, 0)) : v === null || v === undefined || v === '' ? null : int(v, 0, 99999, null));

  const cleanYarn = (y) => ({ id: okId(y.id), name: str(y.name, 80), colour: str(y.colour, 60), hex: root.Spider.safe(y.hex), weight: str(y.weight, 30), fiber: str(y.fiber, 60), kind: str(y.kind, 20), tool: str(y.tool, 40), lot: str(y.lot, 40), skeins: dec(y.skeins, 1), grams: dec(y.grams), metres: dec(y.metres), notes: str(y.notes, 2000), gone: !!y.gone, added: int(y.added, 0, 1e14, Date.now()) });
  const cleanRow = (r) => {
    const out = { n: r.n === null || r.n === undefined ? null : int(r.n, 0, 99999, null), text: str(r.text, 1500), st: count(r.st) };
    if (['given', 'maths', 'sum'].includes(r.how)) out.how = r.how;
    if (r.before) out.before = str(r.before, 1500);
    if (Number.isFinite(r.flag)) out.flag = r.flag;
    for (const k of ['open', 'step', 'fill', 'edited']) if (r[k]) out[k] = true;
    return out;
  };
  const cleanPart = (q) => ({ id: okId(q.id), name: str(q.name, 60) || 'Part', make: int(q.make, 1, 50, 1), rows: list(q.rows, 3000).map((r) => cleanRow(obj(r))), after: str(q.after, 1500), ref: !!q.ref, word: ['row', 'round'].includes(q.word) ? q.word : '', start: Number.isFinite(q.start) ? q.start : null, begin: ['ring', 'chain'].includes(q.begin) ? q.begin : '' });
  const cleanPattern = (p) => ({ id: okId(p.id), title: str(p.title, 80) || 'Untitled pattern', craft: p.craft === 'knit' ? 'knit' : 'crochet', file: ['pdf', 'docx'].includes(p.file) ? p.file : '', tools: list(p.tools, 12).map((n) => dec(n)).filter(Boolean), weight: str(p.weight, 30), materials: list(p.materials, 40).map((m) => str(m, 200)).filter(Boolean), parts: list(p.parts, 200).map((q) => cleanPart(obj(q))), mine: !!p.mine, by: str(p.by, 60), notes: str(p.notes, 3000), added: int(p.added, 0, 1e14, Date.now()) });
  // The first pattern plus any others mixed in, each with its own size. If the first one is gone, the next takes its place.
  const patternsIn = (p) => { const seen = new Set(); return [{ id: p.pattern, size: p.size }, ...list(p.more, 20).map(obj)].filter((x) => x.id && !seen.has(x.id) && seen.add(x.id)).map((x) => ({ id: okId(x.id), size: int(x.size, 0, 20, 0) })); };
  const cleanProject = (p, [first, ...more] = patternsIn(p)) => ({
    id: okId(p.id), name: str(p.name, 60) || 'My project', craft: p.craft === 'knit' ? 'knit' : 'crochet',
    status: STATUSES.includes(p.status) ? p.status : 'active', theme: THEMES.includes(p.theme) ? p.theme : THEMES[0],
    pattern: first ? first.id : null, size: first ? first.size : 0, more,
    yarns: list(p.yarns, 40).map((y) => ({ id: okId(obj(y).id), use: dec(obj(y).use, 1), left: p.status === 'done' && ![null, undefined, ''].includes(obj(y).left) ? Math.min(dec(obj(y).use, 1), dec(obj(y).left)) : null })), // left: what remained of it when the project was finished
    tools: list(p.tools, 30).map((n) => dec(n)).filter(Boolean),
    materials: list(p.materials, 200).map((m) => ({ text: str(obj(m).text), done: !!obj(m).done })).filter((m) => m.text),
    notes: str(p.notes, 5000), photo: !!p.photo, writing: !!p.writing && !!p.pattern, stitch: str(p.stitch, 10),
    at: Object.fromEntries(Object.entries(obj(p.at)).slice(0, 1000).map(([k, v]) => [okId(k), int(v, 0, 1e6, 0)])),
    skip: list(p.skip, 1000).map(okId), part: p.part ? okId(p.part) : null, reps: int(p.reps, 0, 99999, 0),
    free: { n: int(obj(p.free).n, 0, 99999, 0), goal: int(obj(p.free).goal, 0, 99999, 0), st: int(obj(p.free).st, 0, 99999, 0) },
    made: int(p.made, 0, 1e14, Date.now()), touched: int(p.touched, 0, 1e14, Date.now()),
  });
  const clean = (raw) => { const r = obj(raw); return { yarns: list(r.yarns, 5000).map((y) => cleanYarn(obj(y))), patterns: list(r.patterns, 1000).map((p) => cleanPattern(obj(p))), projects: list(r.projects, 2000).map((p) => cleanProject(obj(p))), lastBackup: Number.isFinite(r.lastBackup) ? r.lastBackup : null }; };

  let data = blank();
  let broken = false;
  if (!DEMO) {
    try { const saved = localStorage.getItem(KEY); if (saved) data = clean(JSON.parse(saved)); } catch { broken = true; }
  }
  function save() {
    if (DEMO) return true;
    if (broken) return false;
    try { localStorage.setItem(KEY, JSON.stringify(data)); return true; } catch { return false; }
  }

  // ---------- files ----------
  const memory = new Map();
  let opening = null;
  const db = () => (opening = opening || new Promise((yes, no) => {
    const r = indexedDB.open('fiber-buddy', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files');
    r.onsuccess = () => yes(r.result);
    r.onerror = () => { opening = null; no(r.error); };
  }));
  const act = async (mode, fn) => {
    const store = (await db()).transaction('files', mode).objectStore('files');
    return new Promise((yes, no) => { const r = fn(store); r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
  };
  const files = {
    // Saved as plain bytes: some iPhones lose Blobs kept in a database.
    put: async (key, blob) => (DEMO ? memory.set(key, blob) : act('readwrite', ((bytes) => (s) => s.put({ bytes, type: blob.type }, key))(await blob.arrayBuffer()))),
    get: async (key) => { if (DEMO) return memory.get(key) || null; const f = await act('readonly', (s) => s.get(key)); return f ? new Blob([f.bytes], { type: f.type }) : null; },
    drop: async (key) => (DEMO ? memory.delete(key) : act('readwrite', (s) => s.delete(key))),
  };

  root.Store = {
    get data() { return data; }, get broken() { return broken; }, DEMO, THEMES, id, save, files, cleanYarn, cleanProject, cleanPattern, cleanPart: (q) => cleanPart(obj(q)),
    replace(raw) { data = clean(raw); broken = false; return save(); },
    looksRight: (raw) => !!raw && Array.isArray(raw.yarns) && Array.isArray(raw.patterns) && Array.isArray(raw.projects),
  };
})(window);
