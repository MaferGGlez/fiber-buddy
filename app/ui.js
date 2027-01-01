(function () {
  'use strict';
  const { Store: S, Parser: P, Reader: R, Spider: A, Demo: D } = window;
  const view = document.getElementById('view');
  const tabs = document.getElementById('tabs');
  const sheet = document.getElementById('sheet');
  if (S.DEMO) D.fill();

  // ---------- small helpers ----------
  // Builds an element. Text is always added as text, never as HTML.
  function h(tag, props, ...kids) {
    const [name, ...cls] = tag.split('.');
    const el = document.createElement(name || 'div');
    if (cls.length) el.className = cls.join(' ');
    for (const [k, v] of Object.entries(props || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'cls') el.classList.add(...v.split(' ').filter(Boolean));
      else if (k === 'art') el.innerHTML = v; // only ever our own drawings
      else if (k === 'css') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
      else if (['value', 'checked', 'open', 'disabled', 'hidden', 'htmlFor'].includes(k)) el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    el.append(...kids.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false && c !== ''));
    return el;
  }
  const PATHS = {
    back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', close: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3',
    edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4', page: 'M6 3h8l4 4v14H6zM9 12h6M9 16h6', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500a2.500 2.500 0 100 5 2.500 2.500 0 000-5zM9 14.500a2.500 2.500 0 100 5 2.500 2.500 0 000-5z',
    hook: 'M5 20L15.500 9.500M14 11c-2-2-2-5 0-6.500s5-.5 5.500 1.500-1 3.500-2.500 3', yarn: 'M12 3.500a8.500 8.500 0 100 17 8.500 8.500 0 000-17zM5 8c5-1 10 3 11 11M9 4.200c6 .8 10 5 11 9M4 14c4-1 7 2 7.500 6', upload: 'M12 16V4M7 9l5-5 5 5M4 20h16', list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01', camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 10a3.500 3.500 0 100 7 3.500 3.500 0 000-7z',
  };
  const icon = (n) => { const s = h('span', { art: `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[n]}"/></svg>` }); return s.firstChild; };
  const drawing = (html) => h('div', { art: html }).firstChild;
  const spider = (mood, colour) => drawing(A.draw(mood, colour));
  const ball = (hex) => drawing(A.ball(hex));
  const many = (n, one, more = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : more}`;
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const iconBtn = (name, label, onclick, cls = 'round') => h(`button.${cls}`, { type: 'button', 'aria-label': label, onclick }, icon(name));
  const btn = (label, onclick, cls = '') => h('button.btn', { type: 'button', cls, onclick }, label);

  let toastTimer = 0;
  function toast(text) {
    const t = document.getElementById('toast');
    t.textContent = text;
    t.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('on'), 2800);
  }
  const say = (text) => { document.getElementById('say').textContent = text; };
  function save() { if (!S.save()) toast(S.broken ? 'Your saved data could not be read, so nothing is being saved. Restore a backup in Settings.' : 'This device is out of space, so that was not saved.'); }

  const find = (kind, id) => S.data[kind].find((x) => x.id === id);
  const go = (hash) => { if (location.hash === hash) render(); else location.hash = hash; };

  // ---------- progress ----------
  const patternOf = (p) => (p.pattern && find('patterns', p.pattern)) || null;
  const patternsOf = (p) => [p.pattern, ...p.more.map((x) => x.id)].map((id) => id && find('patterns', id)).filter(Boolean);
  const ownerOf = (p, q) => patternsOf(p).find((t) => t.parts.includes(q)) || null;
  // While you write your own, its parts belong to the writing page and only the other patterns are counted.
  const partsOf = (p) => patternsOf(p).filter((t) => !(p.writing && t.id === p.pattern)).flatMap((t) => t.parts.filter((q) => q.rows.length && !p.skip.includes(q.id)));
  const isWriting = (p) => p.writing && !!patternOf(p) && !partsOf(p).some((q) => q.id === p.part);
  // Two patterns can both have a Head, so say whose it is.
  const partName = (p, q) => { const t = partsOf(p).some((x) => x !== q && x.name.toLowerCase() === q.name.toLowerCase() && ownerOf(p, x) !== ownerOf(p, q)) && ownerOf(p, q); return t ? `${q.name} (${t.title})` : q.name; };
  const need = (q) => q.make * q.rows.length;
  const at = (p, q) => Math.min(p.at[q.id] || 0, need(q));
  function progress(p) {
    if (isWriting(p)) return { done: patternOf(p).parts.reduce((a, q) => a + q.rows.length, 0), total: 0, part: null };
    const parts = partsOf(p);
    if (!parts.length) return { done: p.free.n, total: p.free.goal, part: null };
    const part = parts.find((q) => q.id === p.part) || parts.find((q) => at(p, q) < need(q)) || parts[parts.length - 1];
    return { done: parts.reduce((a, q) => a + at(p, q), 0), total: parts.reduce((a, q) => a + need(q), 0), part };
  }
  const word = (p, q) => (q && q.word) || (((q && p.more.length && ownerOf(p, q)) || p).craft === 'knit' ? 'row' : 'round');
  const sizeOf = (p, q) => { const t = p.more.length && ownerOf(p, q); const x = t && p.more.find((m) => m.id === t.id); return x ? x.size : p.size; };
  const stitches = (row, p, q) => (Array.isArray(row.st) ? row.st[Math.min(sizeOf(p, q), row.st.length - 1)] : row.st);
  const sizesIn = (t) => (t ? Math.max(1, ...t.parts.flatMap((q) => q.rows.map((r) => (Array.isArray(r.st) ? r.st.length : 1)))) : 1);
  const colourOf = (p) => { const y = p.yarns.map((u) => find('yarns', u.id)).find(Boolean); return y ? y.hex : { lilac: '#8f6bd8', butter: '#f08a3c', pink: '#e85d8a', mint: '#3f9d72', sky: '#4a86d9', peach: '#e0603f' }[p.theme]; };
  // A finished project has really used its yarn, once you've said how much was left over. Until then yarn is only set aside.
  const round2 = (n) => Math.round(n * 100) / 100;
  const told = (p, u) => p.status === 'done' && typeof u.left === 'number';
  const spent = (p, u) => (told(p, u) ? round2(u.use - u.left) : u.use);
  const sumUses = (y, which) => S.data.projects.reduce((a, p) => a + p.yarns.filter((u) => u.id === y.id && which(p, u)).reduce((b, u) => b + spent(p, u), 0), 0);
  const leftOf = (y) => Math.max(0, round2(y.skeins - sumUses(y, () => true)));
  const owned = (y) => Math.max(0, round2(y.skeins - sumUses(y, told)));
  const onShelf = (y) => !y.gone && owned(y) > 0;
  function where(p) {
    const g = progress(p);
    if (isWriting(p)) return g.done ? `${many(g.done, word(p))} written` : 'Ready to write';
    if (!g.part) return g.total ? `${cap(word(p))} ${g.done} of ${g.total}` : g.done ? many(g.done, word(p)) : 'Not started';
    if (g.done >= g.total) return 'All rounds done';
    const d = at(p, g.part);
    if (d >= need(g.part)) return `${partName(p, g.part)} is done`;
    const row = g.part.rows[d % g.part.rows.length];
    return `${partName(p, g.part)}${row.n ? `, ${word(p, g.part)} ${row.n}` : ''}`;
  }
  const bar = (g) => h('div.bar-line', { role: 'img', 'aria-label': g.total ? `${Math.round((100 * g.done) / g.total)}% done` : 'Progress' }, h('i', { css: { width: `${g.total ? Math.min(100, (100 * g.done) / g.total) : 0}%` } }));
  const percent = (g) => (g.total ? `${Math.floor(Math.min(100, (100 * g.done) / g.total))}%` : '');

  // ---------- sheets ----------
  const stack = [];
  function drawSheet() {
    const top = stack[stack.length - 1];
    if (!top) { sheet.close(); sheet.replaceChildren(); document.documentElement.style.overflow = ''; return; }
    sheet.replaceChildren(h('div.sheet-top', null, h('h2', { id: 'sheet-title' }, top.title), iconBtn('close', stack.length > 1 ? 'Back' : 'Close', closeSheet)), top.body);
    if (!sheet.open) { sheet.showModal(); document.documentElement.style.overflow = 'hidden'; }
  }
  function openSheet(title, ...kids) {
    const s = { title, body: h('div.sheet-body', null, ...kids) };
    stack.push(s);
    drawSheet();
    return s;
  }
  function closeSheet() { const s = stack.pop(); if (s && s.closed) s.closed(); drawSheet(); }
  function closeAll() { while (stack.length) { const s = stack.pop(); if (s.closed) s.closed(); } drawSheet(); }
  sheet.addEventListener('cancel', (e) => { e.preventDefault(); closeSheet(); });
  const ask = (title, text, yes, fn) => openSheet(title, h('p', null, text), h('div.two', null, btn('Cancel', closeSheet), btn(yes, () => { closeSheet(); fn(); }, 'danger')));
  const field = (label, input) => h('label.field', null, h('span', null, label), input);
  const text = (value, props) => h('input', { type: 'text', autocomplete: 'off', value: value || '', ...props });
  const number = (value, props) => h('input', { type: 'number', inputmode: 'decimal', min: 0, step: 'any', value: value || value === 0 ? value : '', ...props });
  const toNumber = (el) => { const n = Number(String(el.value).replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : 0; };
  function segments(label, options, value, onpick) {
    const el = h('div.seg', { role: 'group', 'aria-label': label });
    const draw = () => el.replaceChildren(...options.map(([v, name]) => h('button', { type: 'button', 'aria-pressed': String(v === value), onclick: () => { value = v; draw(); el.children[options.findIndex((o) => o[0] === v)].focus(); if (onpick) onpick(v); } }, name)));
    draw();
    return { el, get value() { return value; } };
  }

  // ---------- frame ----------
  const TABS = [['projects', 'Projects', 'hook', 'lilac'], ['patterns', 'Patterns', 'page', 'butter'], ['shelf', 'Yarn shelf', 'yarn', 'mint']];
  function drawTabs(on) {
    tabs.replaceChildren(...(on ? [h('div', null, TABS.map(([id, name, pic, theme]) => h('button', { type: 'button', cls: theme, 'aria-current': on === id && 'page', onclick: () => go(`#${id}`) }, icon(pic), name)))] : []));
  }
  const band = (theme, bar, title, sub, mood, colour) => h('header.band.tint', { cls: theme }, h('div.wrap', null,
    h('div.hang', null, spider(mood, colour)), h('div.bar', null, bar), h('div.words', null, h('h1', null, title), sub && h('p.muted', null, sub))));

  const urls = new Map();
  async function photoInto(img, key) {
    if (!urls.has(key)) { const b = await S.files.get(key).catch(() => null); if (!b) { img.remove(); return; } urls.set(key, URL.createObjectURL(b)); }
    img.src = urls.get(key);
  }

  // ---------- projects ----------
  let filter = 'active';
  function home() {
    const all = [...S.data.projects].sort((a, b) => b.touched - a.touched);
    const shown = all.filter((p) => p.status === filter);
    const active = all.filter((p) => p.status === 'active');
    const main = filter === 'active' ? shown[0] : null;
    const rest = main ? shown.slice(1) : shown;
    const body = h('div.wrap.body');
    if (S.broken) body.append(h('p.error', { role: 'alert' }, 'Your saved data could not be read. It has not been changed. Restore a backup in Settings to carry on.'));
    if (!all.length) {
      body.append(h('section.card.empty', null, h('h2', null, 'Start your first project'), h('p.muted', null, 'Log your yarn, hook or needles, then count your rounds as you go.'), btn('New project', () => projectForm(), 'main wide'), btn('Try the sample mushroom', trySample, 'wide')));
    } else {
      const seg = segments('Show projects', [['active', 'On the go'], ['planned', 'Planned'], ['done', 'Finished']], filter, (v) => { filter = v; home(); view.querySelector('.seg [aria-pressed=true]').focus(); });
      body.append(seg.el);
      if (main) {
        const g = progress(main);
        body.append(h('section.card.tint.feature', { cls: main.theme }, h('button.row', { type: 'button', onclick: () => go(`#project/${main.id}`) }, h('span.stack', null, h('h2', null, main.name), h('span.muted', null, where(main))), balls(main)),
          g.total ? h('div.row', null, h('div.stack', null, bar(g)), h('strong.nums', null, percent(g))) : null, btn('Keep going', () => go(`#count/${main.id}`), 'main wide')));
      }
      if (rest.length) body.append(h('div.grid', null, rest.map((p) => { const g = progress(p); return h('button.tile.tint', { type: 'button', cls: p.theme, onclick: () => go(`#project/${p.id}`) }, h('span.row', null, p.status === 'done' ? drawing(A.web(colourOf(p), 1, 4)) : balls(p, 1), g.total && p.status !== 'done' ? h('strong.nums', null, percent(g)) : null), h('span.stack', null, h('h3', null, p.name), h('span.muted', null, p.status === 'done' ? 'Finished' : where(p)))); })));
      if (!shown.length) body.append(h('section.card.empty', null, spider('asleep', '#a9d4ff'), h('p', null, { active: 'Nothing on the go right now.', planned: 'No plans yet. What’s next?', done: 'Finished projects will show up here.' }[filter])));
      body.append(btn([icon('plus'), 'New project'], () => projectForm(), main ? '' : 'main wide'));
    }
    view.replaceChildren(band('lilac', [h('strong.big', null, 'Fiber Buddy'), iconBtn('gear', 'Settings', settings)], active.length ? 'What are we making today?' : 'Let’s make something', null, active.length ? 'open' : 'happy', active[0] ? colourOf(active[0]) : '#ffd766'), body);
  }
  const balls = (p, max = 3) => { const y = p.yarns.map((u) => find('yarns', u.id)).filter(Boolean).slice(0, max); return h('span.balls', null, (y.length ? y.map((v) => v.hex) : [colourOf(p)]).map(ball)); };
  function trySample() {
    const t = D.sample();
    S.data.patterns.push(t);
    const p = S.cleanProject({ name: t.title, pattern: t.id, tools: t.tools, materials: t.materials.map((m) => ({ text: m })) });
    S.data.projects.push(p);
    save();
    go(`#project/${p.id}`);
  }

  function projectPage(id) {
    const p = find('projects', id);
    if (!p) return go('#projects');
    const all = patternsOf(p);
    const g = progress(p);
    const body = h('div.wrap.body');
    if (p.photo) { const img = h('img.photo', { alt: `Photo of ${p.name}` }); photoInto(img, `photo:${p.id}`); body.append(img); }
    body.append(h('section.card', null, h('div.row', null, h('div.stack', null, h('h2', null, p.status === 'done' ? 'Finished!' : where(p)), h('p.muted.nums', null, g.part ? `${g.done.toLocaleString()} of ${g.total.toLocaleString()} ${word(p, g.part)}s done` : g.total ? `Goal: ${many(g.total, word(p))}` : isWriting(p) ? 'Writing your own pattern' : 'Counting without a pattern')), h('div.mini', null, drawing(A.web(colourOf(p), g.total ? Math.min(1, g.done / g.total) : (g.done % 10) / 10, 5)), g.total ? h('strong.nums', null, percent(g)) : null)), btn(p.status === 'done' ? 'Open the counter' : isWriting(p) ? 'Keep writing' : g.done ? 'Keep going' : 'Start counting', () => { if (p.status === 'planned') { p.status = 'active'; save(); } go(`#count/${p.id}`); }, 'main wide'),
      p.status !== 'done' && g.total && g.done >= g.total ? btn('Mark as finished', () => finish(p), 'wide') : null));

    if (!all.length && p.status !== 'done') body.append(h('section.card', null, h('h2', null, 'Want to log your stitches?'), h('p.muted', null, `Start counting only counts ${word(p)}s. Log stitches notes how many are in each one too, and turns it into a pattern you can keep or share.`), btn([icon('edit'), 'Log stitches'], () => partStart(p, null), 'wide')));
    body.append(h('section.card', null, h('h2', null, 'Yarn'), p.yarns.length ? h('div.list', null, p.yarns.map((u) => { const y = find('yarns', u.id); return y && h('button.item', { type: 'button', onclick: () => yarnForm(y) }, ball(y.hex), h('span.stack', null, h('strong', null, [y.name, y.colour].filter(Boolean).join(', ') || 'Yarn'), h('span.muted', null, [special(y), y.weight, mm(y), y.lot && `lot ${y.lot}`, told(p, u) ? `${many(spent(p, u), 'skein')} used` : many(u.use, 'skein')].filter(Boolean).join(' · '))), icon('next')); })) : h('p.muted', null, 'No yarn picked yet.'), btn(p.yarns.length ? 'Change yarn' : 'Pick from your shelf', () => projectForm(p, 'yarn')), p.status === 'done' && p.yarns.some((u) => find('yarns', u.id)) ? btn(p.yarns.some((u) => told(p, u)) ? 'Change what’s left' : 'How much is left?', () => leftovers(p)) : null));
    body.append(h('section.card', null, h('h2', null, p.craft === 'knit' ? 'Needles' : 'Hook'), h('div.pills', null, p.tools.length ? p.tools.map((n) => h('span.pill', null, `${n} mm`)) : h('p.muted', null, 'No size added yet.'))));
    if (p.materials.length) body.append(h('section.card', null, h('h2', null, 'Things you need'), h('div', null, p.materials.map((m) => h('label.check', null, h('input', { type: 'checkbox', checked: m.done, onchange: (e) => { m.done = e.target.checked; save(); } }), h('span', null, m.text))))));
    for (const t of all) {
      const mine = p.writing && t.id === p.pattern;
      const several = all.length > 1;
      const skipped = t.parts.every((q) => p.skip.includes(q.id));
      const ids = t.parts.map((q) => q.id);
      body.append(h('section.card', null, h('div.row', null, h('h2', null, several ? t.title : 'Pattern'), btn('See it all', () => go(`#pattern/${t.id}`))), several ? null : h('p.muted', null, t.title),
        t.parts.length ? h('div.list', null, t.parts.map((q) => {
          const off = p.skip.includes(q.id);
          const d = at(p, q);
          return h('div.row', null, h('button.item', { type: 'button', disabled: off, onclick: () => { p.part = q.id; save(); go(`#count/${p.id}`); } }, h('span.stack', null, h('strong', null, q.name, q.make > 1 ? ` ×${q.make}` : ''), h('span.muted.nums', null, mine || !q.rows.length ? many(q.rows.length, word(p, q)) : off ? 'Not making this one' : d >= need(q) ? 'Done' : q.rows[0].step ? 'To do' : `${d} of ${many(need(q), word(p, q))}`))), mine ? null : btn(off ? 'Add' : 'Skip', () => { p.skip = off ? p.skip.filter((x) => x !== q.id) : [...p.skip, q.id]; save(); render(); }));
        })) : h('p.muted', null, mine ? 'Nothing written yet.' : several ? 'No rounds were found in this one. Tap See it all to add them.' : 'No rounds were found in this one, so you count by hand.'),
        several && !mine && t.parts.length > 2 ? btn(skipped ? 'Add all of these' : 'Skip all of these', () => { p.skip = [...p.skip.filter((x) => !ids.includes(x)), ...(skipped ? [] : ids)]; save(); render(); }) : null));
    }
    if (all.length) {
      if (p.status !== 'done') body.append(btn([icon('plus'), 'Add another pattern'], () => {
        if (S.data.patterns.some((t) => !all.includes(t))) projectForm(p, 'pattern');
        else { go('#patterns'); toast('Add the other pattern here first, then add it to your project.'); }
      }));
    }
    if (p.notes) body.append(h('section.card', null, h('h2', null, 'Notes'), h('p.note', null, p.notes)));
    const pic = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => addPhoto(p, pic.files[0]) });
    body.append(h('div.two', null, btn([icon('camera'), p.photo ? 'New photo' : 'Add photo'], () => pic.click()), btn([icon('edit'), 'Edit'], () => projectForm(p))), pic,
      p.status !== 'done' && !(g.total && g.done >= g.total) ? btn('Mark as finished', () => finish(p)) : p.status === 'done' ? btn('Move back to On the go', () => { p.status = 'active'; p.yarns.forEach((u) => { u.left = null; }); save(); render(); }) : null);
    view.replaceChildren(band(p.theme, [iconBtn('back', 'Back to projects', () => go('#projects')), iconBtn('edit', 'Edit project', () => projectForm(p))], p.name, p.craft === 'knit' ? 'Knitting' : 'Crochet', p.status === 'done' ? 'happy' : 'open', colourOf(p)), body);
  }
  function finish(p) {
    p.status = 'done'; p.touched = Date.now(); save(); filter = 'done';
    const asks = p.yarns.some((u) => find('yarns', u.id));
    if (!asks) toast(`${p.name} is finished. Lovely work!`);
    if (location.hash === `#project/${p.id}`) { render(); if (asks) leftovers(p, true); return; }
    // Changing page closes any open sheet, so wait for the new page first.
    if (asks) window.addEventListener('hashchange', () => leftovers(p, true), { once: true });
    go(`#project/${p.id}`);
  }
  function leftovers(p, first) {
    const err = h('p.error', { role: 'alert' });
    const rows = p.yarns.map((u) => ({ u, y: find('yarns', u.id), left: typeof u.left === 'number' ? u.left : null })).filter((r) => r.y);
    const cards = rows.map((r) => {
      const { u, y } = r;
      const who = [y.name, y.colour].filter(Boolean).join(', ') || 'Yarn';
      const others = round2(owned(y) + (told(p, u) ? spent(p, u) : 0)); // what you had before this project used any
      const set = (v, from) => { r.left = v; if (from !== skeins) skeins.value = v === null ? '' : v; if (grams && from !== grams) grams.value = v === null ? '' : Math.round(v * y.grams); draw(); };
      const typed = (el, by) => () => set(el.value === '' ? null : round2(toNumber(el) / by), el);
      const skeins = number(r.left, { oninput: () => typed(skeins, 1)() });
      const grams = y.grams ? number(r.left === null ? '' : Math.round(r.left * y.grams), { inputmode: 'numeric', oninput: () => typed(grams, y.grams)() }) : null;
      const chips = h('div.pills');
      const note = h('p.muted', { role: 'status' });
      const draw = () => {
        chips.replaceChildren(...[['None', 0], ['¼', 0.25], ['½', 0.5], ['¾', 0.75]].filter(([, v]) => v < u.use).map(([label, v]) => h('button.pill', { type: 'button', 'aria-label': v ? `${label} of a skein left` : 'None left', 'aria-pressed': String(r.left === v), onclick: (e) => { const i = [...chips.children].indexOf(e.currentTarget); set(v); chips.children[i].focus(); } }, label)));
        const rest = r.left === null ? null : Math.max(0, round2(others - u.use + r.left));
        note.hidden = rest === null || r.left > u.use;
        note.textContent = rest === null ? '' : rest > 0 ? `You’ll have ${many(rest, 'skein')} of it.` : 'All used up, so it leaves your shelf.';
      };
      draw();
      return h('section.card', null, h('div.item.plain', null, ball(y.hex), h('span.stack', null, h('strong', null, who), h('span.muted', null, `${many(u.use, 'skein')} for this project`))), chips, grams ? h('div.two', null, field('Skeins left', skeins), field('Or grams left', grams)) : field('Skeins left', skeins), note);
    });
    openSheet(first ? 'Finished! Any yarn left?' : 'How much yarn is left?', h('p.muted', null, 'Tap how much of it is left over, or type it. If you’re not sure, leave it empty.'), cards, err, btn('Save', () => {
      const over = rows.find((r) => r.left !== null && r.left > r.u.use);
      if (over) { err.textContent = `${over.y.colour || over.y.name || 'That yarn'}: you set aside ${many(over.u.use, 'skein')}, so there can’t be more than that left.`; return; }
      const before = new Set(rows.filter((r) => onShelf(r.y)).map((r) => r.y));
      rows.forEach((r) => { r.u.left = r.left; });
      save();
      closeAll();
      render();
      const out = [...before].filter((y) => !onShelf(y)).map((y) => y.colour || y.name || 'Yarn');
      toast(out.length ? `${out.join(', ')} ${out.length === 1 ? 'is' : 'are'} used up and off your shelf.` : rows.some((r) => r.left !== null) ? 'Your shelf is up to date.' : `${p.name} is finished. Lovely work!`);
    }, 'main wide'), first ? btn('Not now', closeSheet, 'wide') : null);
  }
  async function addPhoto(p, file) {
    if (!file) return;
    try {
      const bmp = await createImageBitmap(file);
      const k = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
      const c = h('canvas', { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85));
      await S.files.put(`photo:${p.id}`, blob);
      urls.delete(`photo:${p.id}`);
      p.photo = true;
      save();
      render();
    } catch { toast('That photo could not be opened. Try a JPG or PNG.'); }
  }

  function projectForm(p, start, patternId, write) {
    const isNew = !p;
    const draft = p ? { ...p, yarns: p.yarns.map((u) => ({ ...u })) } : S.cleanProject({ theme: S.THEMES[S.data.projects.length % S.THEMES.length], pattern: patternId || null });
    if (isNew) draft.name = '';
    let mats = draft.materials.map((m) => m.text).join('\n');
    const name = text(draft.name, { maxlength: 60, placeholder: 'e.g. Bunny for Emma' });
    const craft = segments('Craft', [['crochet', 'Crochet'], ['knit', 'Knitting']], draft.craft);
    const tools = text(draft.tools.join(', '), { inputmode: 'text', placeholder: 'e.g. 4 or 3.5, 4' });
    const things = h('textarea', { placeholder: 'One per line: safety eyes, stuffing…', value: mats });
    const notes = h('textarea', { value: draft.notes, placeholder: 'Changes you made, who it’s for…' });
    const status = segments('Status', [['active', 'On the go'], ['planned', 'Planned'], ['done', 'Finished']], draft.status);
    // One entry for each pattern in the project; the first one leads.
    const chosen = write ? [{ id: NEW, size: 0 }] : [{ id: draft.pattern || '', size: draft.size }, ...draft.more.map((x) => ({ ...x }))];
    if (start === 'pattern') { if (chosen[0].id) chosen.push({ id: '', size: 0 }); }
    const patternBox = h('div.patterns');
    let fromYarn = null; // a size suggested by the yarn; a pattern's own size wins
    let craftBox = craft;
    const craftSlot = h('div', null, craft.el);
    const others = (c) => chosen.filter((x) => x !== c).map((x) => x.id);
    function drawPatterns() {
      patternBox.replaceChildren(...chosen.map((c, i) => {
        const pick = h('select', { onchange: () => { choose(c, pick.value); drawPatterns(); const again = patternBox.children[Math.min(i, chosen.length - 1)].querySelector('select'); again.focus(); } },
          h('option', { value: '' }, i ? 'Pick a pattern' : 'No pattern, just count rounds'), isNew && !i ? h('option', { value: NEW }, 'Write my own, with stitches') : null, S.data.patterns.filter((t) => !others(c).includes(t.id)).map((t) => h('option', { value: t.id }, t.title)));
        pick.value = c.id;
        const n = sizesIn(find('patterns', c.id));
        const size = n > 1 ? h('select', { onchange: () => { c.size = Number(size.value); } }, Array.from({ length: n }, (_, k) => h('option', { value: k }, `Size ${k + 1}${k === 0 ? ' (first number in the pattern)' : ''}`))) : null;
        if (size) { c.size = Math.min(c.size, n - 1); size.value = String(c.size); }
        const box = field(i ? `Pattern ${i + 1}` : 'Pattern', pick);
        return h('div.stack', null, i ? h('div.row.extra', null, box, iconBtn('close', `Take out pattern ${i + 1}`, () => { choose(c, ''); chosen.splice(chosen.indexOf(c), 1); drawPatterns(); })) : box, isNew && !i && (!c.id || c.id === NEW) ? h('p.muted', null, c.id ? 'You log the stitches in each round, and it becomes a pattern you can export.' : 'This only counts rounds. To log stitches too, choose “Write my own, with stitches”.') : null, size ? field('Which size are you making?', size) : null);
      }), ...(chosen.every((c) => c.id) && S.data.patterns.some((t) => !others(null).includes(t.id)) ? [btn([icon('plus'), 'Add another pattern'], () => { chosen.push({ id: '', size: 0 }); drawPatterns(); patternBox.children[chosen.length - 1].querySelector('select').focus(); })] : []));
    }
    // A pattern brings its hook sizes and materials along, and takes them away again if you change your mind.
    function choose(c, id) {
      const old = find('patterns', c.id);
      const t = find('patterns', id);
      const rest = others(c).map((x) => find('patterns', x)).filter(Boolean);
      const lead = chosen[0] === c;
      const got = new Set(draft.materials.filter((m) => m.done).map((m) => m.text));
      const lines = things.value.split('\n').map((x) => x.trim()).filter(Boolean).filter((x) => !(old && old.materials.includes(x)) || got.has(x) || rest.some((r) => r.materials.includes(x)));
      if (t) lines.push(...t.materials.filter((x) => !lines.includes(x)));
      things.value = lines.join('\n');
      if (t && t.tools.length && tools.value === fromYarn) tools.value = '';
      const sizes = tools.value.split(/[^\d.]+/).filter(Boolean).map(Number);
      if (t && (!lead || !sizes.length)) tools.value = [...new Set([...sizes, ...t.tools])].join(', ');
      if (t && !name.value.trim()) name.value = t.title;
      if (t && lead) { craftBox = segments('Craft', [['crochet', 'Crochet'], ['knit', 'Knitting']], t.craft); craftSlot.replaceChildren(craftBox.el); }
      c.id = id;
      c.size = 0;
      if (lead && !id && chosen.length > 1) chosen.shift();
    }
    if (patternId) { const c = chosen[chosen.length - 1]; c.id = ''; choose(c, patternId); }
    drawPatterns();

    const shelf = h('div.picks');
    const drawShelf = () => {
      const list = S.data.yarns.filter((y) => onShelf(y) || draft.yarns.some((u) => u.id === y.id));
      shelf.replaceChildren(...list.map((y) => {
        const u = draft.yarns.find((x) => x.id === y.id);
        const saved = p ? p.yarns.filter((x) => x.id === y.id).reduce((a, x) => a + spent(p, x), 0) : 0;
        const free = Math.round((leftOf(y) + saved) * 100) / 100;
        return h('div', null, h('button.pick', { type: 'button', 'aria-pressed': String(!!u), onclick: () => { draft.yarns = u ? draft.yarns.filter((x) => x !== u) : [...draft.yarns, { id: y.id, use: Math.min(1, free) || 1 }]; if (!u && !tools.value.trim() && /^\d+(?:\.\d+)?$/.test(y.tool)) { tools.value = y.tool; fromYarn = y.tool; } const i = list.indexOf(y); drawShelf(); shelf.children[i].firstChild.focus(); } }, ball(y.hex), h('span.stack', null, h('strong', null, [y.name, y.colour].filter(Boolean).join(', ') || 'Yarn'), h('span.muted', null, [special(y), y.weight, y.lot && `lot ${y.lot}`, `${free} free`].filter(Boolean).join(' · ')))),
          u ? h('label.use', null, number(u.use, { 'aria-label': `Skeins of ${y.name || 'this yarn'} to use`, oninput: (e) => { u.use = toNumber(e.target); } }), h('span.muted', null, 'skeins for this project')) : null);
      }), btn([icon('plus'), list.length ? 'New yarn' : 'Add your first yarn'], () => yarnForm(null, (y) => { draft.yarns.push({ id: y.id, use: Math.min(1, y.skeins) || 1 }); drawShelf(); })));
    };
    drawShelf();
    const colours = h('div.swatches', { role: 'group', 'aria-label': 'Card color' });
    const drawColours = () => colours.replaceChildren(...S.THEMES.map((c) => h('button.swatch', { type: 'button', 'aria-label': cap(c), 'aria-pressed': String(draft.theme === c), css: { background: `var(--${c})` }, onclick: () => { draft.theme = c; drawColours(); colours.children[S.THEMES.indexOf(c)].focus(); } })));
    drawColours();
    const yarnSet = h('fieldset', null, h('legend', null, 'Yarn from your shelf'), shelf);
    const s = openSheet(isNew ? 'New project' : 'Edit project', field('Name', name), patternBox, craftSlot, yarnSet, field('Hook or needle sizes in mm', tools), field('Things you need', things), h('fieldset', null, h('legend', null, 'Status'), status.el), h('fieldset', null, h('legend', null, 'Color'), colours), field('Notes', notes),
      btn(isNew ? 'Create project' : 'Save', () => {
        const list = chosen.filter((c) => find('patterns', c.id));
        const t = list[0] && find('patterns', list[0].id);
        const before = new Map(draft.materials.map((m) => [m.text, m.done]));
        const switched = !!p && (p.pattern || null) !== (t ? t.id : null);
        const had = p ? patternsOf(p) : [];
        const fresh = list.map((c) => find('patterns', c.id)).filter((x) => !had.includes(x)).flatMap((x) => x.parts);
        const next = S.cleanProject({ ...draft, name: name.value.trim() || (t ? t.title : 'My project'), pattern: t ? t.id : null, size: t ? list[0].size : 0, more: list.slice(1), craft: craftBox.value, status: status.value, notes: notes.value,
          tools: tools.value.split(/[^\d.]+/).filter(Boolean), materials: things.value.split('\n').map((x) => x.trim()).filter(Boolean).map((x) => ({ text: x, done: !!before.get(x) })), touched: isNew ? Date.now() : draft.touched });
        next.skip = [...next.skip.filter((x) => !fresh.some((q) => q.id === x)), ...fresh.filter((q) => q.ref).map((q) => q.id)];
        if (!patternsOf(next).some((x) => x.parts.some((q) => q.id === next.part))) next.part = null;
        if (switched) next.writing = false;
        if (isNew && chosen[0].id === NEW) startWriting(next);
        if (isNew) S.data.projects.push(next); else S.data.projects[S.data.projects.findIndex((x) => x.id === p.id)] = next;
        save();
        closeAll();
        const asks = next.status === 'done' && !next.writing && (!p || p.status !== 'done') && next.yarns.some((u) => find('yarns', u.id));
        if (asks && isNew) window.addEventListener('hashchange', () => leftovers(next, true), { once: true });
        if (isNew) go(`#${next.writing ? 'count' : 'project'}/${next.id}`); else render();
        if (asks && !isNew) leftovers(next, true);
      }, 'main wide'),
      isNew ? null : btn('Delete project', () => ask('Delete this project?', `${p.name} and its progress will be gone for good. ${p.yarns.some((u) => told(p, u)) ? 'The yarn it used up stays used.' : 'Its yarn goes back to your shelf.'}`, 'Delete', () => { p.yarns.filter((u) => told(p, u)).forEach((u) => { const y = find('yarns', u.id); if (y) y.skeins = Math.max(0, round2(y.skeins - spent(p, u))); }); S.data.projects = S.data.projects.filter((x) => x.id !== p.id); S.files.drop(`photo:${p.id}`).catch(() => {}); save(); closeAll(); go('#projects'); }), 'danger wide'));
    if (start === 'yarn') yarnSet.scrollIntoView(); else if (start === 'pattern') patternBox.scrollIntoView(); else s.body.scrollTop = 0;
  }

  // ---------- counting ----------
  let shownAt = null; // how much of the web was spun, so the spider carries on from there
  let begun = ''; // the copy just started, e.g. arm 2
  let lock = null;
  async function keepAwake(on) {
    try {
      if (on && !lock && navigator.wakeLock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); }
      if (!on && lock) await lock.release();
    } catch { lock = null; }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && location.hash.startsWith('#count/')) keepAwake(true); });

  function countPage(id, focus) {
    const p = find('projects', id);
    if (!p) return go('#projects');
    if (isWriting(p)) return writePage(p, focus);
    keepAwake(true);
    const g = progress(p);
    const q = g.part;
    const t = (q && ownerOf(p, q)) || patternOf(p);
    const len = q ? q.rows.length : 0;
    const d = q ? at(p, q) : p.free.n;
    const allDone = q && d >= need(q);
    const between = q && d > 0 && d % len === 0 && (allDone || begun !== `${q.id}:${d}`);
    const copy = q ? Math.min(q.make, Math.floor(d / len) + (between ? 0 : 1)) : 1;
    const i = q ? (between ? len : d % len) : d;
    const row = q && !between ? q.rows[i] : null;
    const w = word(p, q);
    const set = (n) => { p.at[q.id] = Math.max(0, Math.min(need(q), n)); p.part = q.id; p.reps = 0; p.touched = Date.now(); if (p.status === 'planned') p.status = 'active'; save(); countPage(id, true); };
    const setFree = (n) => { p.free.n = Math.max(0, n); p.touched = Date.now(); if (p.status === 'planned') p.status = 'active'; save(); countPage(id, true); };

    // Each finished round spins the next stretch of the web. Without a goal, ten rounds make a web.
    const spinsIn = q ? len : p.free.goal || 10;
    const full = between || (!q && d > 0 && (p.free.goal ? d >= p.free.goal : d % 10 === 0));
    const frac = full ? 1 : q ? i / len : (p.free.goal ? d : d % 10) / spinsIn;
    const web = A.spin(full ? 'happy' : 'open', colourOf(p), Math.max(3, Math.min(6, spinsIn)));
    const from = shownAt === null || (shownAt === 1 && !full) ? 0 : shownAt;
    shownAt = frac;
    requestAnimationFrame(() => web.move(from, frac, full));

    let number;
    let label;
    let under;
    if (!q) { number = d; label = `${cap(w)}s done`; under = p.free.goal ? `of ${p.free.goal}` : 'Tap to change'; } else if (between) { number = '✓'; label = q.name; under = q.make > 1 ? `${copy} of ${q.make} made` : 'Done'; } else if (row.step) { number = '…'; label = 'Next step'; under = ''; } else if (row.open) { number = p.reps; label = 'Repeats so far'; under = ''; } else {
      number = row.n || i + 1;
      label = cap(w);
      under = `of ${Math.max(len, ...q.rows.map((r) => r.n || 0))}`;
    }
    const big = h('button.big-n', { type: 'button', 'aria-label': `${label} ${number} ${under}. Change`, onclick: () => (q ? jump(p, q) : freeForm(p)) }, h('span.big.nums', null, String(number)), h('span.stack', null, h('span.label', null, label), under ? h('span.muted', null, under) : null));

    const inner = h('div.scroll', { tabindex: -1 });
    let main;
    if (!q) {
      if (p.free.st) inner.append(h('div.sts', null, h('span.total', null, many(p.free.st, 'stitch', 'stitches')), h('span.muted', null, `each ${w}`)));
      inner.append(h('p.does', null, p.free.goal && d >= p.free.goal ? `That’s all ${p.free.goal} ${w}s. Nice!` : `Tap each time you finish a ${w}.`), btn([icon('edit'), 'Log stitches too'], () => partStart(p, null)));
      main = h('button.done', { type: 'button', onclick: () => setFree(d + 1) }, `${cap(w)} done`);
    } else if (between) {
      const rest = partsOf(p).filter((x) => at(p, x) < need(x));
      const nextPart = rest.find((x) => partsOf(p).indexOf(x) > partsOf(p).indexOf(q)) || rest[0];
      inner.append(h('p.does', null, allDone ? (rest.length ? `${q.name} finished! ${many(rest.length, 'part')} to go.` : p.writing ? `${q.name} finished! Back to your own part.` : 'That was the last one. You made it!') : `Number ${copy} is done. ${q.make - copy} to go.`));
      if (q.after) inner.append(h('div.tip', null, h('strong', null, 'Before you move on'), h('p.note', null, q.after)));
      if (!allDone) main = h('button.done', { type: 'button', onclick: () => { begun = `${q.id}:${d}`; countPage(id, true); } }, `Start number ${copy + 1}`);
      else if (nextPart) main = h('button.done', { type: 'button', onclick: () => { p.part = nextPart.id; begun = `${nextPart.id}:${at(p, nextPart)}`; save(); countPage(id, true); } }, `Start ${partName(p, nextPart)}`);
      else if (p.writing) main = h('button.done', { type: 'button', onclick: () => { p.part = null; shownAt = null; save(); render(); } }, 'Back to writing');
      else main = h('button.done', { type: 'button', onclick: () => finish(p) }, 'Finish project');
    } else {
      const st = stitches(row, p, q);
      const prev = i > 0 ? stitches(q.rows[i - 1], p, q) : null;
      if (row.before) inner.append(h('div.tip', null, h('strong', null, `Before this ${row.step ? 'step' : w}`), h('p.note', null, row.before)));
      inner.append(h('p.does.note', { cls: row.text.length > 110 ? 'long' : '' }, row.text));
      if (st) {
        const diff = Number.isFinite(prev) && row.how !== 'sum' && q.rows[i - 1].how !== 'sum' ? st - prev : null;
        inner.append(h('div.sts', null, h('span.total.nums', null, `${row.how === 'sum' ? 'About ' : ''}${many(st, 'stitch', 'stitches')}`), diff !== null ? h('span.pill.nums', null, diff ? `${diff > 0 ? '+' : '−'}${Math.abs(diff)} from last ${w}` : `same as last ${w}`) : null, row.how !== 'given' ? h('span.muted', null, 'counted by the app') : null));
      } else if (!row.step && !row.open) inner.append(h('p.muted', null, `The pattern gives no stitch count for this ${w}.`));
      if (row.flag) inner.append(h('p.warn', null, `The instructions add up to ${row.flag}, not ${st}. Worth a check.`));
      const n = q.rows[i + 1];
      if (n) inner.append(h('p.muted', null, `Next: ${n.text.length > 80 ? `${n.text.slice(0, 80).replace(/\s\S*$/, '')}…` : n.text}`));
      if (row.open) {
        inner.append(btn('That’s enough, move on', () => set(d + 1)));
        main = h('button.done', { type: 'button', onclick: () => { p.reps += 1; p.touched = Date.now(); save(); countPage(id, true); } }, 'One more repeat');
      } else main = h('button.done', { type: 'button', onclick: () => set(d + 1) }, row.step ? 'Done' : `${cap(w)} done`);
    }
    const undo = iconBtn('undo', `Undo last ${w}`, () => { begun = q && d % len === 1 ? `${q.id}:${d - 1}` : begun; if (!q) setFree(d - 1); else if (row && row.open && p.reps) { p.reps -= 1; save(); countPage(id, true); } else set(d - 1); }, 'undo');
    undo.disabled = d === 0 && !p.reps;
    const has = t && t.file;
    view.replaceChildren(h('div.count', { cls: p.theme },
      h('div.wrap.tint.top', null, h('div.bar', null, iconBtn('back', 'Back to project', () => go(`#project/${p.id}`)), q ? h('button.btn', { type: 'button', onclick: () => pickPart(p) }, icon('list'), h('span', null, q.make > 1 ? `${partName(p, q)}, ${copy} of ${q.make}` : partName(p, q))) : h('button.btn', { type: 'button', onclick: () => freeForm(p) }, h('span', null, p.name)), has ? iconBtn('page', 'See the original pattern', () => original(t)) : null)),
      h('div.wrap.stage.tint', null, big, h('div.lane', null, web.el)),
      h('div.panel', { cls: p.theme }, h('div.wrap', null, inner, h('div.acts', null, undo, main)))));
    if (focus) { main.focus({ preventScroll: true }); say(`${label} ${number}`); }
  }
  function pickPart(p) {
    const item = (q) => h('button.item', { type: 'button', onclick: () => { p.part = q.id; begun = `${q.id}:${at(p, q)}`; save(); closeAll(); render(); } }, h('span.stack', null, h('strong', null, q.name, q.make > 1 ? ` ×${q.make}` : ''), h('span.muted.nums', null, at(p, q) >= need(q) ? 'Done' : q.rows[0].step ? 'To do' : `${at(p, q)} of ${many(need(q), word(p, q))}`)), icon('next'));
    const from = patternsOf(p).map((t) => [t, partsOf(p).filter((q) => t.parts.includes(q))]).filter(([, parts]) => parts.length);
    openSheet('Parts', from.map(([t, parts]) => [patternsOf(p).length > 1 ? h('h3', null, t.title) : null, h('div.list', null, parts.map(item))]),
      p.writing ? btn([icon('edit'), 'Write my own part'], () => { p.part = null; shownAt = null; save(); closeAll(); render(); }, 'wide') : null);
  }
  function jump(p, q) {
    const len = q.rows.length;
    const now = at(p, q);
    const copy = Math.min(q.make - 1, Math.floor(now / len));
    const n = number(Math.min(len, (now - copy * len) + 1), { min: 1, max: len, inputmode: 'numeric' });
    const which = h('select', null, Array.from({ length: q.make }, (_, i) => h('option', { value: i }, `Number ${i + 1}`)));
    which.value = String(copy);
    openSheet(`Jump in ${q.name}`, q.make > 1 ? field('Which one?', which) : null, field(`I’m working on ${word(p, q)} (1 to ${len})`, n), btn('Go there', () => { const to = Number(which.value) * len + Math.max(1, Math.min(len, Math.round(toNumber(n)) || 1)) - 1; p.at[q.id] = to; begun = `${q.id}:${to}`; p.part = q.id; p.reps = 0; save(); closeAll(); render(); }, 'main wide'));
  }
  function freeForm(p) {
    const w = word(p);
    const n = number(p.free.n, { inputmode: 'numeric' });
    const goal = number(p.free.goal || '', { inputmode: 'numeric', placeholder: 'No goal' });
    const st = number(p.free.st || '', { inputmode: 'numeric', placeholder: 'Not set' });
    openSheet('Counter', field(`${cap(w)}s done`, n), field(`How many ${w}s in all?`, goal), field(`Stitches in each ${w}`, st), btn('Save', () => { p.free = { n: Math.round(toNumber(n)), goal: Math.round(toNumber(goal)), st: Math.round(toNumber(st)) }; save(); closeAll(); render(); }, 'main wide'));
  }

  // ---------- writing your own pattern ----------
  const NEW = '*new';
  const STITCHES = { crochet: [['sc', 'sc'], ['hdc', 'hdc'], ['dc', 'dc'], ['tr', 'tr']], knit: [['knit', 'Knit'], ['purl', 'Purl'], ['rib', 'Rib']] };
  const LATER = 'Not written down yet';
  const face = (s) => (/^(purl|\(p\d)/i.test(s) ? 'purl' : /^(knit|\(k\d)/i.test(s) ? 'knit' : '');
  let pen = { key: '' }; // the round being written, before it's saved
  function startWriting(p) {
    const t = S.cleanPattern({ title: p.name, craft: p.craft, mine: true });
    S.data.patterns.push(t);
    const more = p.pattern ? [{ id: p.pattern, size: p.size }, ...p.more] : [];
    Object.assign(p, { pattern: t.id, size: 0, more, writing: true, part: null, reps: 0 });
    if (p.status === 'planned') p.status = 'active';
    save();
    return t;
  }
  // Rounds that were only counted can get their stitches afterwards, all in one go.
  function fillEarlier(p, q) {
    const w = word(p, q);
    const rows = q.rows.map((r, i) => ({ r, i, el: null })).filter(({ r }) => r.text === LATER);
    rows.forEach((x) => { x.el = number(Number.isFinite(x.r.st) ? x.r.st : '', { inputmode: 'numeric', step: 1, 'aria-label': `Stitches in ${w} ${x.i + 1}` }); });
    openSheet('Stitches so far', h('p.muted', null, `How many stitches did each ${w} have? Skip any you don’t remember.`), h('div.list', null, rows.map((x) => h('label.row.fill', null, h('strong', null, `${cap(w)} ${x.i + 1}`), x.el))), btn('Save', () => {
      const stitch = p.stitch || STITCHES[p.craft][0][0];
      for (const { r, i, el } of rows) {
        const now = Math.round(toNumber(el));
        if (!now) continue;
        const was = i ? q.rows[i - 1].st : q.start;
        r.st = now; r.edited = true;
        r.text = P.suggest({ prev: Number.isFinite(was) ? was : null, now, craft: p.craft, stitch, begin: i ? '' : q.begin, word: w }) || `Work to ${many(now, 'stitch', 'stitches')}`;
      }
      P.countStitches(q.rows, q.start);
      save();
      closeAll();
      render();
    }, 'main wide'));
  }
  function writePage(p, focus) {
    const t = patternOf(p);
    keepAwake(true);
    const q = t.parts.find((x) => x.id === p.part) || t.parts[t.parts.length - 1];
    const last = q && q.rows[q.rows.length - 1];
    const w = word(p, q);
    const prev = last ? (Number.isFinite(last.st) ? last.st : null) : q ? q.start : null;
    const key = q ? `${q.id}:${q.rows.length}:${prev}` : '';
    if (q && pen.key !== key) pen = { key, st: prev === null ? (q.begin === 'ring' && !last ? 6 : '') : prev, text: null, before: !last && q.start ? `Cast on ${many(q.start, 'stitch', 'stitches')}.` : '' };
    const stitch = p.stitch && STITCHES[p.craft].some(([v]) => v === p.stitch) ? p.stitch : STITCHES[p.craft][0][0];
    const n = q ? q.rows.length : 0;
    const frac = n && n % 10 === 0 ? 1 : (n % 10) / 10;
    const web = A.spin(frac === 1 ? 'happy' : 'open', colourOf(p), 6);
    const from = shownAt === null || (shownAt === 1 && frac < 1) ? 0 : shownAt;
    shownAt = frac;
    requestAnimationFrame(() => web.move(from, frac, frac === 1));

    const panel = h('div.wrap');
    let main = null;
    if (!q) {
      main = h('button.done', { type: 'button', onclick: () => partStart(p, t) }, 'Start the first part');
      panel.append(h('ol.how', null, h('li', null, `Name the part you’re making, like ${p.craft === 'knit' ? 'Sleeve' : 'Head'}.`), h('li', null, `After each ${w}, set how many stitches it has and tap ${cap(w)} done.`), h('li', null, 'When the part is complete, tap Part finished.')), main);
    } else {
      const st = number(pen.st, { inputmode: 'numeric', step: 1, 'aria-label': `Stitches in this ${w}`, id: 'pen-st', onfocus: () => st.select(), oninput: () => { pen.st = st.value === '' ? '' : Math.round(toNumber(st)); draw(); } });
      const did = h('textarea', { rows: 2, id: 'pen-text', maxlength: 1000, oninput: () => { pen.text = did.value.trim() ? did.value : null; draw(true); } });
      const kind = h('select', { 'aria-label': 'Main stitch', onchange: () => { p.stitch = kind.value; save(); pen.text = null; draw(); } }, STITCHES[p.craft].map(([v, name]) => h('option', { value: v }, name)));
      kind.value = stitch;
      const chips = h('div.pills.quick');
      const warn = h('p.warn', { role: 'status' });
      const hint = () => P.suggest({ prev, now: Number(pen.st), craft: p.craft, stitch: kind.value, begin: q.begin, word: w });
      const step = (by) => { pen.st = Math.max(0, (Number(pen.st) || 0) + by); st.value = pen.st; draw(); };
      // The size of the last change, since shapes usually grow by the same amount each time.
      let jump6 = p.craft === 'knit' ? 2 : 6;
      for (let i = q.rows.length - 1; i > 0; i--) { const d = Number.isFinite(q.rows[i].st) && Number.isFinite(q.rows[i - 1].st) ? q.rows[i].st - q.rows[i - 1].st : 0; if (d) { jump6 = Math.abs(d); break; } }
      const draw = (typing) => {
        if (!typing) did.value = pen.text === null ? hint() : pen.text;
        did.placeholder = `What did you do this ${w}?`;
        if (prev !== null) chips.replaceChildren(...[['Same', prev], [`+${jump6}`, prev + jump6], [`−${jump6}`, prev - jump6]].filter(([, v]) => v > 0).map(([name, v]) => h('button.pill', { type: 'button', 'aria-pressed': String(Number(pen.st) === v), onclick: () => { pen.st = v; st.value = v; draw(); } }, name)));
        let off = '';
        if (pen.text !== null && Number(pen.st) > 0) {
          let r = null;
          try { r = P.run(P.tidy(P.given(did.value).body), prev); } catch { /* free wording can't be checked */ }
          if (r && r.p !== Number(pen.st)) off = `What you wrote makes ${many(r.p, 'stitch', 'stitches')}, not ${pen.st}.`;
          else if (r && prev !== null && r.c !== prev) off = `What you wrote uses ${r.c} of the ${prev} stitches from last ${w}.`;
        }
        warn.hidden = !off;
        warn.textContent = off;
      };
      draw();
      main = h('button.done', { type: 'button', onclick: () => {
        const words = did.value.trim();
        if (!words && !(Number(pen.st) > 0)) { toast('Add the stitches, or what you did.'); return; }
        const has = Number(pen.st) > 0;
        q.rows.push({ n: n + 1, text: words || `Work to ${many(Number(pen.st), 'stitch', 'stitches')}`, st: has ? Number(pen.st) : null, ...(has ? { edited: true } : {}), ...(pen.before ? { before: pen.before } : {}) });
        P.countStitches(q.rows, q.start);
        // Knit one row, purl the next: once it's started, carry on without asking.
        const [a, b] = n && w === 'row' && p.craft === 'knit' ? [face(q.rows[n - 1].text), face(words)] : [];
        if (a && b && a !== b) p.stitch = a;
        p.at[q.id] = q.rows.length; p.part = q.id; p.touched = Date.now();
        save();
        writePage(p, true);
      } }, `${cap(w)} done`);
      const undo = iconBtn('undo', `Undo last ${w}`, () => {
        const r = q.rows.pop();
        const was = q.rows.length ? q.rows[q.rows.length - 1].st : q.start;
        const same = (kind) => P.suggest({ prev: Number.isFinite(was) ? was : null, now: r.st, craft: p.craft, stitch: kind, begin: q.begin, word: w }) === r.text;
        const [match] = STITCHES[p.craft].map(([v]) => v).filter(same);
        if (match) p.stitch = match;
        pen = { key: `${q.id}:${q.rows.length}:${Number.isFinite(was) ? was : null}`, st: Number.isFinite(r.st) ? r.st : '', text: match ? null : r.text, before: r.before || '' };
        p.at[q.id] = q.rows.length;
        save();
        writePage(p, true);
      }, 'undo');
      undo.disabled = !n;
      const blanks = q.rows.filter((r) => r.text === LATER).length;
      if (blanks) panel.append(btn([icon('edit'), `Add earlier stitches (${many(blanks, w)})`], () => fillEarlier(p, q)));
      else if (t.parts.length === 1 && n < 2) panel.append(h('p.muted', null, `Tap the number to type this ${w}’s stitches, or use − and +. I’ll write the instruction for you, and you can change it.`));
      panel.append(h('div.row', null, h('label.stack', { for: 'pen-st' }, h('strong', null, 'Stitches'), h('span.muted', null, `in this ${w}`)), h('div.stepper', null, h('button', { type: 'button', 'aria-label': 'One less', onclick: () => step(-1) }, '−'), st, h('button', { type: 'button', 'aria-label': 'One more', onclick: () => step(1) }, '+'))),
        h('div.row', null, chips, h('button.pill', { type: 'button', 'aria-pressed': String(!!pen.before), onclick: () => noteForm(p, w) }, pen.before ? 'Edit note' : 'Add a note')),
        h('div.field', null, h('div.row', null, h('label', { for: 'pen-text' }, h('strong', null, 'What you did')), kind), did, warn), h('div.acts', null, undo, main));
    }
    view.replaceChildren(h('div.count.writing', { cls: p.theme },
      h('div.wrap.tint.top', null, h('div.bar', null, iconBtn('back', 'Back to project', () => go(`#project/${p.id}`)), h('button.btn', { type: 'button', onclick: () => writtenParts(p, t) }, icon('list'), h('span', null, q ? q.name : t.title)), iconBtn('page', 'See the pattern so far', () => go(`#pattern/${t.id}`)))),
      h('div.wrap.stage.tint', null, h('div.row', null, h('div.big-n', null, h('span.big.nums', null, String(n + 1)), h('span.stack', null, h('span.label', null, cap(w)), h('span.muted', null, 'writing it down'))), n ? btn('Part finished', () => partEnd(p, t, q)) : null), h('div.lane', null, web.el)),
      h('div.panel', { cls: p.theme }, panel)));
    if (focus && main) { main.focus({ preventScroll: true }); say(`${cap(w)} ${n + 1}`); }
  }
  function noteForm(p, w) {
    const note = h('textarea', { value: pen.before, placeholder: 'e.g. Put the eyes in between rounds 4 and 5' });
    openSheet(`Note before this ${w}`, note, btn('Save', () => { pen.before = note.value.trim(); closeAll(); writePage(p); }, 'main wide'));
  }
  function writtenParts(p, t) {
    openSheet('Parts', t.parts.length ? h('div.list', null, t.parts.map((q) => h('button.item', { type: 'button', onclick: () => { p.part = q.id; shownAt = null; save(); closeAll(); render(); } }, h('span.stack', null, h('strong', null, q.name, q.make > 1 ? ` ×${q.make}` : ''), h('span.muted.nums', null, many(q.rows.length, word(p, q)))), icon('next')))) : null,
      btn([icon('plus'), 'New part'], () => { closeAll(); partStart(p, t); }, 'wide'), t.parts.some((q) => q.rows.length) ? btn('Finish the pattern', () => { closeAll(); endWriting(p, t); }, 'wide') : null, partsOf(p).length ? btn('Parts from other patterns', () => { closeSheet(); pickPart(p); }, 'wide') : null);
  }
  function partStart(p, t) {
    const knit = p.craft === 'knit';
    const first = !t || !t.parts.length;
    const name = text('', { maxlength: 60, placeholder: knit ? 'e.g. Sleeve' : 'e.g. Head' });
    const how = segments('Worked in', [['round', 'Rounds'], ['row', 'Rows']], knit ? 'row' : 'round');
    const begin = segments('How it starts', [['ring', 'Magic ring'], ['chain', 'Chain'], ['', 'Other']], 'ring');
    const on = number('', { inputmode: 'numeric', placeholder: 'e.g. 40' });
    const had = first ? p.free.n : 0;
    openSheet(first ? 'Your first part' : 'Next part', field('What is it?', name), h('fieldset', null, h('legend', null, 'Worked in'), how.el), knit ? field('How many stitches do you cast on?', on) : h('fieldset', null, h('legend', null, 'How does it start?'), begin.el),
      had ? h('p.muted', null, `You’ve already counted ${many(had, word(p))}. You can add their stitches next.`) : null,
      btn('Start', () => {
        const q = S.cleanPart({ name: name.value.trim() || `Part ${t ? t.parts.length + 1 : 1}`, word: how.value, begin: knit ? '' : begin.value, start: knit && toNumber(on) ? Math.round(toNumber(on)) : null,
          rows: Array.from({ length: Math.min(had, 1000) }, (_, i) => ({ n: i + 1, text: LATER, st: p.free.st || null, edited: !!p.free.st })) });
        (t || startWriting(p)).parts.push(q);
        P.countStitches(q.rows, q.start);
        p.part = q.id; p.at[q.id] = q.rows.length; shownAt = null;
        save();
        closeAll();
        go(`#count/${p.id}`);
      }, 'main wide'));
  }
  function partEnd(p, t, q) {
    const make = number(q.make, { min: 1, inputmode: 'numeric' });
    const after = h('textarea', { value: q.after, placeholder: 'e.g. Fasten off and leave a long tail for sewing' });
    const keep = () => { q.make = Math.max(1, Math.min(50, Math.round(toNumber(make)) || 1)); q.after = after.value.trim(); save(); closeAll(); };
    openSheet(`${q.name} is done`, field('How many of these does it need?', make), field('What happens at the end?', after), btn('Start the next part', () => { keep(); partStart(p, t); }, 'main wide'), btn('That was the last part', () => { keep(); endWriting(p, t); }, 'wide'));
  }
  function endWriting(p, t) {
    t.materials = materialsOf(p);
    t.tools = [...p.tools];
    t.weight = (p.yarns.map((u) => find('yarns', u.id)).find((y) => y && y.weight) || { weight: '' }).weight;
    t.parts = t.parts.filter((q) => q.rows.length);
    p.writing = false;
    p.part = null;
    save();
    // Changing page closes any open sheet, so wait for the new page first.
    window.addEventListener('hashchange', () => exportForm(t), { once: true });
    go(`#pattern/${t.id}`);
  }
  const materialsOf = (p) => [...p.yarns.map((u) => { const y = find('yarns', u.id); return y && [`${[y.name, y.colour && `in ${y.colour}`].filter(Boolean).join(' ') || 'Yarn'}${special(y) ? `, ${special(y).toLowerCase()}` : ''}${y.weight ? `, ${y.weight} weight` : ''}`, many(spent(p, u), 'skein')].join(', '); }).filter(Boolean),
    ...p.tools.map((n) => `${n} mm ${p.craft === 'knit' ? 'needles' : 'crochet hook'}`), ...p.materials.map((m) => m.text)];

  function exportForm(t) {
    const from = S.data.projects.filter((p) => p.pattern === t.id);
    const p = from.find((x) => x.photo) || from[0];
    const title = text(t.title, { maxlength: 80 });
    const by = text(t.by || (S.data.patterns.find((x) => x.by) || { by: '' }).by, { maxlength: 60, placeholder: 'As you’d like it printed' });
    const mats = h('textarea', { value: (t.materials.length || !p ? t.materials : materialsOf(p)).join('\n') });
    const notes = h('textarea', { value: t.notes, placeholder: 'Finished size, how to put it together…' });
    const photo = p && p.photo ? h('input', { type: 'checkbox', checked: true }) : null;
    const keep = () => { t.title = title.value.trim() || t.title; t.by = by.value.trim(); t.notes = notes.value.trim(); t.materials = mats.value.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 40); save(); render(); };
    const name = () => t.title.replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'pattern';
    const make = btn('Make the PDF', async () => {
      keep();
      make.disabled = true;
      make.textContent = 'Making it…';
      try {
        const theme = p ? p.theme : 'butter';
        const r = await window.Exporter.pdf(t, { by: t.by, notes: t.notes, photo: photo && photo.checked ? await S.files.get(`photo:${p.id}`) : null, yarn: p ? colourOf(p) : '#ff8f7a', tint: getComputedStyle(document.documentElement).getPropertyValue(`--${theme}`).trim() });
        if (r.lost) toast('Some letters can’t be printed in the PDF and were left out. Copying as text keeps them all.');
        await hand(new File([r.blob], `${name()}.pdf`, { type: 'application/pdf' }));
      } catch { toast('The PDF could not be made. You can still copy the pattern as text.'); }
      make.disabled = false;
      make.textContent = 'Make the PDF';
    }, 'main wide');
    const gaps = t.parts.reduce((n, q) => n + q.rows.filter((r) => r.text === LATER).length, 0);
    openSheet('Export your pattern', gaps ? h('p.warn', null, `${gaps === 1 ? '1 round still says' : `${gaps} rounds still say`} “${LATER}”. Tap them on the pattern page to fill them in.`) : null, field('Name', title), field('Designed by', by), field('Materials, one per line', mats), field('Notes', notes), photo ? h('label.check', null, photo, h('span.plain', null, 'Include the project photo')) : null, make,
      btn('Copy as text', async () => { keep(); try { await navigator.clipboard.writeText(window.Exporter.text(t, { by: t.by, notes: t.notes })); toast('Copied. Paste it anywhere.'); } catch { toast('Copying isn’t allowed here. Try the PDF instead.'); } }, 'wide'));
  }
  // On a phone this opens the share menu (save to Files, print, send). Elsewhere it downloads.
  async function hand(file) {
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = h('a', { href: URL.createObjectURL(file), download: file.name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    toast('Your PDF is ready.');
  }

  // ---------- patterns ----------
  const rounds = (t) => t.parts.reduce((a, q) => a + (q.ref ? 0 : q.rows.filter((r) => !r.step).length * q.make), 0);
  function patternsPage() {
    const list = [...S.data.patterns].sort((a, b) => b.added - a.added);
    const body = h('div.wrap.body', null, btn([icon('upload'), 'Add a pattern'], () => addPattern(), 'main wide'), btn([icon('edit'), 'Write my own'], () => projectForm(null, '', null, true)),
      list.length ? h('section.card', null, h('div.list', null, list.map((t) => h('button.item', { type: 'button', onclick: () => go(`#pattern/${t.id}`) }, h('span.stack', null, h('strong', null, t.title), h('span.muted', null, [t.mine && 'By you', t.craft === 'knit' ? 'Knitting' : 'Crochet', t.parts.length ? many(t.parts.length, 'part') : t.mine ? 'Not started' : 'No rounds found', t.parts.length > 0 && many(rounds(t), t.craft === 'knit' ? 'row' : 'round')].filter(Boolean).join(' · '))), icon('next')))))
        : h('section.card.empty', null, h('h2', null, 'No patterns yet'), h('p.muted', null, 'Add a PDF or Word file and I’ll find the parts, the rounds and the stitch counts.')));
    view.replaceChildren(band('butter', [h('strong.big', null, 'Patterns')], 'Give me something to read', null, 'read', '#ff8f7a'), body);
  }
  function keepPattern(found, title, file, type) {
    const t = S.cleanPattern({ ...found, title, file: type });
    S.data.patterns.push(t);
    save();
    if (type) S.files.put(`pattern:${t.id}`, file).catch(() => { t.file = ''; save(); toast('The original file could not be kept, but its rounds are saved.'); });
    closeAll();
    fresh = t.id;
    go(`#pattern/${t.id}`);
  }
  let fresh = '';
  function addPattern() {
    const box = h('div.body');
    const pick = h('input', { type: 'file', hidden: true, accept: '.pdf,.docx,.txt,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document', onchange: () => load(pick.files[0]) });
    const area = h('textarea', { rows: 9, placeholder: 'Rnd 1: 6 sc in MR (6)\nRnd 2: inc x 6 (12)…' });
    const title = text('', { maxlength: 80, placeholder: 'e.g. Little frog' });
    const err = h('p.error', { role: 'alert' });
    let kept = null; // a file that couldn't be read, so pasted text can still go with it
    const show = (...kids) => box.replaceChildren(...kids.filter(Boolean));
    const start = () => show(h('div.empty.card', null, spider('read', '#ff8f7a'), h('p', null, 'Choose a PDF, Word or text file. It’s read on this device and never uploaded anywhere.'), err, btn('Choose a file', () => pick.click(), 'main wide'), btn('Paste the text instead', paste, 'wide')), pick);
    const paste = () => { err.textContent = ''; show(kept ? h('p.muted', null, 'The original file will be kept with it.') : null, field('Pattern name', title), field('Pattern text', area), err, btn('Find the rounds', () => { const f = P.parse(area.value.split('\n')); if (!f.parts.length) { err.textContent = 'No rounds found. Start each line with its number, like “Rnd 1: 6 sc in MR (6)”.'; return; } keepPattern(f, title.value.trim() || 'My pattern', ...(kept || [])); }, 'main wide')); title.focus(); };
    async function load(file) {
      if (!file) return;
      kept = null;
      pick.value = '';
      err.textContent = '';
      show(h('div.empty.card', { role: 'status' }, spider('read', '#ff8f7a'), h('h2', null, 'Reading…'), h('p.muted', null, file.name)));
      try {
        const r = await R.read(file);
        const f = P.parse(r.lines);
        const name = (r.title && !/^(?:untitled|microsoft word)/i.test(r.title) ? r.title : file.name.replace(/\.\w+$/, '').replace(/[_-]+/g, ' ')).slice(0, 80);
        const type = r.type === 'text' ? '' : r.type;
        if (f.parts.length) return keepPattern(f, name, file, type);
        const empty = !r.lines.some((l) => (l.text || l).trim && (l.text || l).trim());
        kept = [file, type];
        title.value = name;
        show(h('div.empty.card', null, spider('asleep', '#ff8f7a'), h('h2', null, empty ? 'This one is all pictures' : 'I couldn’t find any rounds'), h('p', null, empty ? 'Its pages are photos of the words, so there’s no text for me to read. Most phones can copy words out of a picture:' : 'It may use a chart, or number its rounds in a way I don’t know. You can keep it and count by hand, or paste the rounds yourself.'), empty ? h('ol.how', null, h('li', null, 'Take a screenshot of a page and open it in Photos.'), h('li', null, 'Hold a finger on the words, select them and tap Copy. If there are two columns, copy one at a time.'), h('li', null, 'Paste them here, one after the other.')) : null, btn('Paste the rounds', paste, 'main wide'), btn('Keep it and count by hand', () => keepPattern(f, name, file, type), 'wide')));
      } catch (e) {
        err.textContent = e && e.name === 'PasswordException' ? 'This PDF is locked with a password. Save an unlocked copy and try that one.' : e && e.message === 'kind' ? 'I can read PDF, Word (.docx) and text files. This looks like something else.' : 'This file could not be opened. It may be damaged.';
        start();
      }
    }
    start();
    openSheet('Add a pattern', box);
  }

  // Rounds that repeat word for word are shown as one line, e.g. 6–9.
  function groups(rows) {
    const out = [];
    rows.forEach((r, i) => {
      const g = out[out.length - 1];
      const prev = g && rows[g.to];
      if (g && r.n && prev.n && r.text === prev.text && String(r.st) === String(prev.st) && !r.before && r.n === prev.n + 1 && !!r.fill === !!prev.fill) g.to = i; else out.push({ from: i, to: i });
    });
    return out;
  }
  const showSt = (r) => (r.st === null || r.st === undefined ? '' : Array.isArray(r.st) ? r.st.join(' / ') : `${r.how === 'sum' ? '~' : ''}${r.st}`);
  const openParts = new Set();
  function patternPage(id) {
    const t = find('patterns', id);
    if (!t) return go('#patterns');
    const rows = t.parts.flatMap((q) => q.rows);
    const flags = rows.filter((r) => r.flag).length;
    const fills = rows.filter((r) => r.fill).length;
    const none = rows.filter((r) => !r.step && !r.open && r.st === null).length;
    const body = h('div.wrap.body');
    if (fresh === id) body.append(h('section.tip', null, h('strong', null, `I found ${many(t.parts.length, 'part')} and ${many(rounds(t), t.craft === 'knit' ? 'row' : 'round')}`), h('p', null, 'Have a quick look before you start, and tap anything to fix it. Once you start a project you can skip parts you don’t need.')));
    if (flags || fills || none) body.append(h('section.card', null, h('h2', null, 'Worth a look'), h('ul.list', null, flags ? h('li.check', null, `${many(flags, 'round')} where the instructions don’t add up to the count given`) : null, fills ? h('li.check', null, `${many(fills, 'row')} the pattern didn’t write out, filled in for you`) : null, none ? h('li.check', null, `${many(none, 'round')} without a stitch count`) : null)));
    const writer = S.data.projects.find((p) => p.writing && p.pattern === id);
    if (writer) body.append(btn('Keep writing', () => go(`#count/${writer.id}`), 'main wide'));
    const maker = !writer && t.mine && S.data.projects.find((p) => p.pattern === id && p.status !== 'done');
    if (t.mine && rows.length) body.append(btn([icon('upload'), 'Export pattern'], () => exportForm(t), writer ? '' : 'main wide'));
    if (maker) body.append(btn([icon('edit'), 'Write more'], () => { maker.writing = true; maker.part = null; save(); go(`#count/${maker.id}`); }));
    if (!writer) body.append(btn('Start a project with this', () => projectForm(null, '', id), t.mine ? '' : 'main wide'));
    const open = S.data.projects.filter((p) => p.status !== 'done' && !patternsOf(p).includes(t));
    if (!writer && open.length) body.append(btn([icon('plus'), 'Add to a project'], () => openSheet('Add to which project?', h('div.list', null, open.map((p) => h('button.item', { type: 'button', onclick: () => { closeSheet(); projectForm(p, 'pattern', id); } }, balls(p, 1), h('span.stack', null, h('strong', null, p.name), h('span.muted', null, patternsOf(p).map((x) => x.title).join(', ') || 'No pattern yet')), icon('next')))))));
    if (t.file) body.append(btn([icon('page'), 'See the original'], () => original(t)));
    body.append(...t.parts.map((q) => h('details', { open: openParts.has(q.id), ontoggle: (e) => { if (e.target.open) openParts.add(q.id); else openParts.delete(q.id); } },
      h('summary', null, icon('next'), h('span.stack', null, h('h3', null, q.name, q.make > 1 ? ` ×${q.make}` : ''), h('span.muted', null, q.rows[0] && q.rows[0].step ? 'A step to tick off' : [many(q.rows.length, q.word || (t.craft === 'knit' ? 'row' : 'round')), q.ref && 'for looking up'].filter(Boolean).join(', ')))),
      h('div.rows', null, groups(q.rows).map(({ from, to }) => { const r = q.rows[from]; return h('button.line', { type: 'button', onclick: () => rowForm(t, q, from, to) }, h('b.nums', null, r.n ? (to > from ? `${r.n}–${q.rows[to].n}` : r.n) : r.step ? 'Step' : 'Rep'), h('span.note', { css: { 'grid-column': 'auto' } }, r.text), h('span.st.nums', null, showSt(r)), r.flag ? h('span.warn', null, `Adds up to ${r.flag}`) : null, r.before ? h('span.muted.note', null, `First: ${r.before}`) : null); }),
        h('div.pills', null, btn('Edit part', () => partForm(t, q)), btn('Add a round', () => rowForm(t, q, q.rows.length, -1)))))));
    body.append(btn([icon('plus'), 'Add a part'], () => partForm(t)), btn('Rename or delete', () => patternForm(t)));
    view.replaceChildren(band('butter', [iconBtn('back', 'Back to patterns', () => go('#patterns'))], t.title, [t.craft === 'knit' ? 'Knitting' : 'Crochet', t.tools.length && `${t.tools.join(' and ')} mm`, t.weight].filter(Boolean).join(' · '), 'read', '#ff8f7a'), body);
  }
  // The counter remembers how many rounds are done, so keep it inside the part when rounds go away.
  const recount = (t, q) => { P.countStitches(q.rows, q.start); save(); closeAll(); render(); };
  function rowForm(t, q, from, to) {
    const r = q.rows[from] || { text: '', st: null };
    const isNew = to < from;
    const words = h('textarea', { value: r.text });
    const st = text(Array.isArray(r.st) ? r.st.join(', ') : r.st === null || r.st === undefined ? '' : String(r.st), { inputmode: 'numeric', placeholder: 'Leave empty to work it out' });
    const before = h('textarea', { value: r.before || '', placeholder: 'e.g. Put the eyes in now' });
    const times = number(isNew ? 1 : to - from + 1, { min: 1, inputmode: 'numeric' });
    const had = st.value;
    const single = r.step || r.open;
    const shift = (start, by) => { for (const x of q.rows.slice(start)) if (x.n) x.n += by; };
    openSheet(isNew ? 'Add a round' : r.step ? 'Edit step' : r.open ? 'Edit repeat' : `Edit ${q.word || 'round'} ${r.n || ''}${to > from ? `–${q.rows[to].n}` : ''}`, field('Instructions', words), single ? null : field('Stitches at the end', st), single ? null : field('How many times in a row?', times), field('Reminder before it starts', before),
      btn('Save', () => {
        const list = st.value.split(/[^\d]+/).filter(Boolean).map(Number);
        const typed = st.value !== had;
        const last = q.rows.slice(0, from).reverse().find((x) => x.n);
        const first = r.n || (last ? last.n : 0) + 1;
        const n = single ? 1 : Math.max(1, Math.min(500, Math.round(toNumber(times)) || 1));
        const made = Array.from({ length: n }, (_, i) => ({ ...r, n: single ? r.n : first + i, text: words.value.trim(), st: list.length > 1 ? list : list.length ? list[0] : null, edited: list.length ? typed || !!r.edited : false, before: i ? '' : before.value.trim(), fill: false }));
        const old = isNew ? 0 : to - from + 1;
        q.rows.splice(from, old, ...made);
        if (!single) shift(from + n, n - old);
        recount(t, q);
      }, 'main wide'), isNew ? null : btn('Delete', () => { q.rows.splice(from, to - from + 1); if (!single) shift(from, -(to - from + 1)); recount(t, q); }, 'danger wide'));
  }
  function partForm(t, q) {
    const name = text(q ? q.name : '', { maxlength: 60, placeholder: 'e.g. Left ear' });
    const make = number(q ? q.make : 1, { min: 1, inputmode: 'numeric' });
    openSheet(q ? 'Edit part' : 'Add a part', field('Name', name), field('How many do you make?', make), btn('Save', () => {
      const n = Math.max(1, Math.min(50, Math.round(toNumber(make)) || 1));
      if (q) { q.name = name.value.trim() || q.name; q.make = n; } else { const id = S.id(); t.parts.push({ id, name: name.value.trim() || 'New part', make: n, rows: [], after: '', ref: false, word: '', start: null, begin: '' }); openParts.add(id); }
      save(); closeAll(); render();
    }, 'main wide'), q ? btn('Delete part', () => ask('Delete this part?', `${q.name} and its rounds will be removed from the pattern.`, 'Delete', () => { t.parts = t.parts.filter((x) => x !== q); save(); closeAll(); render(); }), 'danger wide') : null);
  }
  function patternForm(t) {
    const title = text(t.title, { maxlength: 80 });
    const used = S.data.projects.filter((p) => patternsOf(p).includes(t));
    openSheet('Pattern', field('Name', title), btn('Save', () => { t.title = title.value.trim() || t.title; save(); closeAll(); render(); }, 'main wide'),
      btn('Delete pattern', () => ask('Delete this pattern?', used.length ? `${used.map((p) => p.name).join(', ')} will lose its rounds and the progress on them.` : 'The rounds and the saved file will be gone for good.', 'Delete', () => { S.data.patterns = S.data.patterns.filter((x) => x !== t); used.forEach((p) => {
        const gone = t.parts.map((q) => q.id);
        const left = [{ id: p.pattern, size: p.size }, ...p.more].filter((x) => x.id !== t.id);
        if (p.pattern === t.id) p.writing = false;
        Object.assign(p, { pattern: left.length ? left[0].id : null, size: left.length ? left[0].size : 0, more: left.slice(1), skip: p.skip.filter((x) => !gone.includes(x)), part: gone.includes(p.part) ? null : p.part });
        gone.forEach((x) => { delete p.at[x]; });
      }); S.files.drop(`pattern:${t.id}`).catch(() => {}); save(); closeAll(); go('#patterns'); }), 'danger wide'));
  }
  async function original(t) {
    const pages = h('div.pages', { role: 'status' }, 'Opening…');
    const s = openSheet(t.title, pages);
    try {
      const file = await S.files.get(`pattern:${t.id}`);
      if (!file) { pages.replaceChildren(h('p', null, 'The original file isn’t on this device. Backups don’t include files, so add the pattern again to see it.')); return; }
      if (t.file === 'docx') { const { lines } = await R.readDocx(file); pages.replaceChildren(h('div.card.note', null, lines.map((l) => l.text).join('\n').trim())); return; }
      const doc = await R.openPdf(file);
      const slots = Array.from({ length: doc.numPages }, (_, i) => h('div.ghost', { 'data-n': i + 1 }));
      pages.replaceChildren(...slots);
      // Pages are drawn as they come into view, to stay light on the phone.
      const eye = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) { eye.unobserve(e.target); R.drawPage(doc, Number(e.target.dataset.n), pages.clientWidth).then((c) => { c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Page ${e.target.dataset.n}`); e.target.replaceWith(c); }).catch(() => {}); } }, { root: s.body, rootMargin: '600px' });
      slots.forEach((x) => eye.observe(x));
      s.closed = () => { eye.disconnect(); doc.destroy(); };
    } catch { pages.replaceChildren(h('p.error', null, 'The original could not be opened.')); }
  }

  // ---------- yarn shelf ----------
  let weight = '';
  let showUsed = false;
  const special = (y) => (y.kind && y.kind !== 'Regular' && y.kind !== 'Other' ? y.kind : '');
  const mm = (y) => (y.tool ? (/\d$/.test(y.tool) ? `${y.tool} mm` : y.tool) : '');
  function shelfPage() {
    const all = S.data.yarns.filter(onShelf).sort((a, b) => b.added - a.added);
    const out = S.data.yarns.filter((y) => !y.gone && !onShelf(y));
    const free = (y) => { const has = owned(y); const n = leftOf(y); return !has ? 'Used up' : n === has ? many(has, 'skein') : `${n.toLocaleString()} of ${has.toLocaleString()} free`; };
    const tile = (y) => h('button.tile.yarn-tile', { type: 'button', onclick: () => yarnForm(y) }, ball(y.hex), h('span.stack', null, h('h3', null, y.colour || y.name || 'Yarn'), h('span.muted', null, (y.colour && y.name) || ''), h('span.pills', null, h('span.pill.nums', null, free(y)), special(y) ? h('span.pill', null, special(y)) : null, y.weight ? h('span.pill', null, y.weight) : null, y.tool ? h('span.pill.nums', null, mm(y)) : null)));
    const weights = P.WEIGHTS.filter((w) => all.some((y) => y.weight === w));
    if (weight && !weights.includes(weight)) weight = '';
    const list = weight ? all.filter((y) => y.weight === weight) : all;
    const total = Math.round(all.reduce((a, y) => a + leftOf(y), 0) * 100) / 100;
    const body = h('div.wrap.body', null, btn([icon('plus'), 'Add yarn'], () => yarnForm(), 'main wide'));
    if (weights.length > 1) { const sel = h('select', { 'aria-label': 'Yarn weight', onchange: () => { weight = sel.value; render(); } }, h('option', { value: '' }, 'All weights'), weights.map((w) => h('option', { value: w }, w))); sel.value = weight; body.append(sel); }
    body.append(list.length ? h('div.grid', null, list.map(tile))
      : h('section.card.empty', null, h('h2', null, 'Your shelf is empty'), h('p.muted', null, 'Add the yarn you own and you can pick from it when you start a project.')));
    if (out.length) body.append(btn(showUsed ? 'Hide used up yarn' : `Show used up yarn (${out.length})`, () => { showUsed = !showUsed; render(); }), showUsed ? h('div.grid.used', null, out.map(tile)) : null);
    view.replaceChildren(band('mint', [h('strong.big', null, 'Yarn shelf')], all.length ? `${many(total, 'skein')} ready to use` : 'Let’s fill this up', null, all.length ? 'happy' : 'open', all[0] ? all[0].hex : '#ff8f7a'), body);
  }
  const HUES = ['#f7f1e6', '#f4b740', '#ef8a4b', '#e5484d', '#f38fb5', '#8f6bd8', '#4a86d9', '#3aa6a0', '#5fa777', '#8a5a44', '#9a97a3', '#2b2b38'];
  // The phone's own camera reads the words, right inside a text box; the app only sorts them.
  function labelForm(fill) {
    const area = h('textarea', { rows: 7, id: 'label-text', placeholder: 'The words from the label go here' });
    const err = h('p.error', { role: 'alert' });
    openSheet('Read a label', h('ol.how', null, h('li', null, 'Tap the box below, then tap it again so a menu pops up.'), h('li', null, 'Choose Scan Text. On newer iPhones it’s inside AutoFill.'), h('li', null, 'Point the camera at the label and tap Insert. Do the back too if you like.')),
      field('Label text', area), h('p.muted', null, 'You can also paste words copied from a photo.'), err,
      btn('Fill in the yarn', () => {
        const got = window.Label.read(area.value);
        const found = [['name', 'name'], ['colour', 'color'], ['lot', 'dye lot'], ['weight', 'weight'], ['fiber', 'fiber'], ['kind', 'type'], ['tool', 'hook or needles'], ['grams', 'grams'], ['metres', 'meters']].filter(([k]) => got[k]).map(([, n]) => n);
        if (!found.length) { err.textContent = area.value.trim() ? 'I couldn’t find any yarn details in that. Try the side with the small print.' : 'Scan or paste the label first.'; return; }
        closeSheet();
        fill(got, found);
      }, 'main wide'));
  }
  function yarnForm(y, then) {
    const v = y || S.cleanYarn({ hex: HUES[S.data.yarns.length % HUES.length], skeins: 1 });
    let hex = v.hex;
    const name = text(v.name, { maxlength: 80, placeholder: 'e.g. Drops Safran' });
    const colour = text(v.colour, { maxlength: 60, placeholder: 'e.g. Mustard' });
    const lot = text(v.lot, { maxlength: 40, placeholder: 'On the label' });
    const fiber = text(v.fiber, { maxlength: 60, placeholder: 'e.g. Cotton' });
    const w = h('select', null, h('option', { value: '' }, 'Not sure'), P.WEIGHTS.map((x) => h('option', { value: x }, x)));
    w.value = v.weight;
    // Older entries may have these two written in the fiber or the notes.
    const guess = y && window.Label ? { kind: v.kind || window.Label.kind(`${v.name}\n${v.fiber}\n${v.notes}`), tool: v.tool || window.Label.tool(v.notes) } : { kind: v.kind, tool: v.tool };
    const kinds = window.Label ? window.Label.KINDS : ['Regular', 'Chenille', 'Other'];
    const kind = h('select', null, h('option', { value: '' }, 'Not sure'), [...kinds, ...(v.kind && !kinds.includes(v.kind) ? [v.kind] : [])].map((x) => h('option', { value: x }, x)));
    kind.value = guess.kind;
    const tool = text(guess.tool, { maxlength: 40, placeholder: 'e.g. 3 or 3.5' });
    const before = y ? round2(v.skeins - owned(v)) : 0; // already used by finished projects
    const skeins = number(y ? owned(v) : v.skeins);
    const grams = number(v.grams || '');
    const metres = number(v.metres || '');
    const notes = h('textarea', { value: v.notes, placeholder: 'Where you bought it, how it washes…' });
    const show = h('div.empty', null);
    const sw = h('div.swatches', { role: 'group', 'aria-label': 'Yarn color' });
    const own = h('input', { type: 'color', value: hex, 'aria-label': 'Pick another color', oninput: () => { hex = own.value; draw(); } });
    const draw = () => { const b = ball(hex); b.style.width = '96px'; b.style.margin = '0 auto'; show.replaceChildren(b); [...sw.children].forEach((c) => c.dataset.hex && c.setAttribute('aria-pressed', String(c.dataset.hex === hex))); };
    sw.append(...HUES.map((c) => h('button.swatch', { type: 'button', 'data-hex': c, 'aria-label': c, css: { background: c }, onclick: () => { hex = c; own.value = c; draw(); } })), own);
    ['Cream', 'Yellow', 'Orange', 'Red', 'Pink', 'Purple', 'Blue', 'Teal', 'Green', 'Brown', 'Gray', 'Black'].forEach((n, i) => sw.children[i].setAttribute('aria-label', n));
    draw();
    const used = y ? S.data.projects.filter((p) => p.yarns.some((u) => u.id === y.id)) : [];
    const read = () => S.cleanYarn({ ...v, hex, name: name.value.trim(), colour: colour.value.trim(), lot: lot.value.trim(), fiber: fiber.value.trim(), weight: w.value, kind: kind.value, tool: tool.value.replace(/\s*mm\s*$/i, '').trim(), skeins: round2(toNumber(skeins) + before), grams: toNumber(grams), metres: toNumber(metres), notes: notes.value });
    const moved = y ? [guess.kind !== v.kind && 'Type', guess.tool !== v.tool && 'Hook or needles'].filter(Boolean) : [];
    const told = h('p.tip', { role: 'status', hidden: !moved.length }, moved.length ? `I filled in ${moved.join(' and ')} from what you wrote before. Tap Save to keep it.` : '');
    const fill = (got, found) => {
      for (const [k, el] of [['name', name], ['colour', colour], ['lot', lot], ['fiber', fiber], ['weight', w], ['kind', kind], ['tool', tool], ['grams', grams], ['metres', metres]]) if (got[k]) el.value = got[k];
      if (got.notes && !notes.value.includes(got.notes)) notes.value = [notes.value.trim(), got.notes].filter(Boolean).join('\n');
      const near = ['Cream', 'Yellow', 'Orange', 'Red', 'Pink', 'Purple', 'Blue', 'Teal', 'Green', 'Brown', 'Gray', 'Black'].indexOf(got.swatch);
      if (near >= 0) { hex = HUES[near]; own.value = hex; draw(); }
      told.hidden = false;
      told.textContent = `Found: ${found.join(', ')}. Have a quick look, cameras can misread small print.`;
    };
    openSheet(y ? 'Edit yarn' : 'New yarn', show, window.Label ? btn([icon('camera'), 'Read a label'], () => labelForm(fill), 'wide') : null, told, sw, field('Brand and name', name), h('div.two', null, field('Color name', colour), field('Dye lot', lot), field('Type', kind), field('Fiber', fiber), field('Weight', w), field('Hook or needles, mm', tool)), field('How many skeins do you have?', skeins), h('div.two', null, field('Grams in each', grams), field('Meters in each', metres)), field('Notes', notes),
      used.length ? h('p.muted', null, `Used in ${used.map((p) => p.name).join(', ')}`) : null,
      btn(y ? 'Save' : 'Put it on the shelf', () => { const n = read(); if (y) S.data.yarns[S.data.yarns.findIndex((x) => x.id === y.id)] = n; else S.data.yarns.push(n); save(); closeSheet(); if (then) then(n); if (!stack.length) render(); }, 'main wide'),
      y ? btn('Copy as a new color or lot', () => { closeSheet(); const c = S.cleanYarn({ ...read(), id: S.id(), lot: '', skeins: 1, added: Date.now() }); S.data.yarns.push(c); save(); render(); yarnForm(c); }, 'wide') : null,
      y ? btn('Take it off the shelf', () => ask('Take this yarn off your shelf?', used.length ? 'Projects that use it will still show it.' : 'This can’t be undone.', 'Take it off', () => { if (used.length) find('yarns', y.id).gone = true; else S.data.yarns = S.data.yarns.filter((x) => x.id !== y.id); save(); closeAll(); render(); }), 'danger wide') : null);
  }

  // ---------- settings ----------
  function settings() {
    const pick = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => {
      let raw = null;
      try { raw = JSON.parse(await pick.files[0].text()); } catch { /* handled below */ }
      pick.value = '';
      if (!S.looksRight(raw)) { toast('That isn’t a Fiber Buddy backup.'); return; }
      ask('Restore this backup?', `It has ${many(raw.projects.length, 'project')}, ${many(raw.patterns.length, 'pattern')} and ${many(raw.yarns.length, 'yarn')}. It replaces everything here now.`, 'Restore', () => { S.replace(raw); closeAll(); render(); toast('Backup restored.'); });
    } });
    const last = S.data.lastBackup;
    openSheet('Settings', h('section.card', null, h('h3', null, 'Backup'), h('p.muted', null, `Everything is stored on this device only. A backup holds your projects, rounds and yarn, but not photos or original pattern files. ${last ? `Last one: ${new Date(last).toLocaleDateString()}.` : 'You haven’t made one yet.'}`),
      btn('Save a backup', () => { S.data.lastBackup = Date.now(); const d = new Date(); const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(S.data)], { type: 'application/json' })), download: `fiber-buddy-backup-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); save(); }, 'main wide'), btn('Restore a backup', () => pick.click(), 'wide'), pick));
  }

  // ---------- routes ----------
  let lastRoute = '';
  function render() {
    const [page, id] = location.hash.slice(1).split('/');
    const route = `${page}/${id || ''}`;
    if (page !== 'count') keepAwake(false);
    if (route !== lastRoute) { closeAll(); shownAt = null; begun = ''; }
    drawTabs(page === 'count' || page === 'project' || page === 'pattern' ? null : page === 'patterns' || page === 'shelf' ? page : 'projects');
    if (page === 'project') projectPage(id); else if (page === 'count') countPage(id); else if (page === 'patterns') patternsPage(); else if (page === 'pattern') patternPage(id); else if (page === 'shelf') shelfPage(); else home();
    if (route !== lastRoute) window.scrollTo(0, 0);
    lastRoute = route;
  }
  window.addEventListener('hashchange', render);
  render();
  if (navigator.storage && navigator.storage.persist && !S.DEMO) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && location.hostname !== 'localhost') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
