// The spider and the yarn. Original artwork, drawn here as vectors.
(function (root) {
  'use strict';
  const INK = '#33252c';
  const FUR = '#94705f';
  const FUR_DARK = '#7b5a4d';
  const TOE = '#dcb9a0';
  const BLUSH = '#f2938c';
  const line = (w = 5) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
  const both = (f) => f(1) + `<g transform="translate(220 0) scale(-1 1)">${f(-1)}</g>`;
  let ids = 0;

  function mix(hex, other, by) {
    const a = parseInt(hex.slice(1), 16);
    const b = parseInt(other.slice(1), 16);
    const at = (s) => Math.round(((a >> s) & 255) * (1 - by) + ((b >> s) & 255) * by);
    return `#${[16, 8, 0].map((s) => at(s).toString(16).padStart(2, '0')).join('')}`;
  }
  const safe = (hex) => (/^#[0-9a-f]{6}$/i.test(hex || '') ? hex : '#f6b73c');
  const isDark = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 < 90; };

  // A wound ball of yarn.
  function ball(cx, cy, r, colour, w = 5) {
    const c = safe(colour);
    const id = `ball${++ids}`;
    const strand = isDark(c) ? mix(c, '#ffffff', 0.28) : mix(c, INK, 0.3);
    const shade = mix(c, INK, 0.14);
    const curve = (k) => `<ellipse rx="${r * 1.25}" ry="${r * k}" cy="${r * 0.95}"/>`;
    return `
      <clipPath id="${id}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="${c}"/>
      <g clip-path="url(#${id})">
        <circle cx="${cx + r * 0.16}" cy="${cy - r * 0.14}" r="${r * 1.02}" fill="none" stroke="${shade}" stroke-width="${r * 0.22}"/>
        <g fill="none" stroke="${strand}" stroke-width="${r * 0.062}" stroke-linecap="round">
          <g transform="translate(${cx} ${cy}) rotate(-38)">${[0.55, 0.85, 1.15, 1.45, 1.75].map(curve).join('')}</g>
          <g transform="translate(${cx} ${cy}) rotate(128)"><path d="M${-r * 1.2} ${r * 0.12}Q0 ${-r * 0.42} ${r * 1.2} ${r * 0.12}V${r * 2}H${-r * 1.2}Z" fill="${c}"/>${[0.12, 0.38, 0.64].map((y) => `<path d="M${-r * 1.2} ${r * y}Q0 ${r * (y - 0.54)} ${r * 1.2} ${r * y}"/>`).join('')}</g>
        </g>
      </g>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" ${line(w)}/>`;
  }

  // Each leg: outline, fur, then a pale toe.
  const leg = (d, x, y) => `
    <path d="${d}" fill="none" stroke="${INK}" stroke-width="25" stroke-linecap="round"/>
    <path d="${d}" fill="none" stroke="${FUR}" stroke-width="15.500" stroke-linecap="round"/>
    <circle cx="${x}" cy="${y}" r="7.750" fill="${TOE}"/>`;
  const LEGS = {
    out: leg('M74 122C58 104 42 102 32 112', 32, 112),
    up: leg('M72 124C48 112 36 92 38 72', 38, 72),
    mid: leg('M66 138C46 128 30 132 22 146', 22, 146),
    low: leg('M68 152C50 150 36 158 32 172', 32, 172),
    foot: leg('M82 164C70 172 64 182 68 194', 68, 194),
  };

  const EYES = {
    open: both(() => `
      <ellipse cx="88" cy="146" rx="11.500" ry="13" fill="${INK}"/><circle cx="91.500" cy="140.500" r="4.600" fill="#fff"/><circle cx="84" cy="151.500" r="2.200" fill="#fff"/>
      <ellipse cx="69" cy="132" rx="5.200" ry="6" fill="${INK}"/><circle cx="70.600" cy="129.600" r="2" fill="#fff"/>`),
    happy: both(() => `
      <path d="M77 149Q88 134 99 149" fill="none" ${line(5.5)}/><path d="M64 134Q69 127 74 134" fill="none" ${line(4)}/>`),
    asleep: both(() => `
      <path d="M77 145Q88 155 99 145" fill="none" ${line(5)}/><path d="M64 131Q69 136 74 131" fill="none" ${line(3.6)}/>`),
  };
  const MOUTHS = {
    open: `<path d="M103 160Q110 166 117 160" fill="none" ${line(3.6)}/><path d="M106 162.500L107.500 167L109.500 163.500ZM114 162.500L112.500 167L110.500 163.500Z" fill="#fff"/>`,
    happy: `<path d="M100 157Q110 160 120 157Q119 171 110 171Q101 171 100 157Z" fill="${INK}"/><path d="M104 158.200L106 162.500L108 158.900ZM116 158.200L114 162.500L112 158.900Z" fill="#fff"/><ellipse cx="110" cy="168" rx="5" ry="2.600" fill="${BLUSH}"/>`,
    asleep: `<path d="M106 161Q110 164 114 161" fill="none" ${line(3.4)}/>`,
  };
  const GLASSES = `<g fill="#fff" fill-opacity=".08" ${line(3.6)}><circle cx="88" cy="146" r="18"/><circle cx="132" cy="146" r="18"/><path d="M106 144Q110 141 114 144" fill="none"/></g>`;
  const PAGE = `
    <g transform="rotate(-5 110 194)"><rect x="76" y="172" width="68" height="46" rx="6" fill="#fff" ${line(4.5)}/>
    <path d="M87 185H133M87 195H124M87 205H129" fill="none" stroke="#c9b8f4" stroke-width="4.500" stroke-linecap="round"/></g>`;

  function spider(mood, colour) {
    const face = mood === 'read' ? 'open' : mood;
    return `
      ${ball(110, 72, 50, colour)}
      ${both(() => LEGS.low + LEGS.mid + (mood === 'happy' ? LEGS.up : LEGS.out) + LEGS.foot)}
      <path d="M110 98C147 98 168 118 168 144C168 171 145 186 110 186C75 186 52 171 52 144C52 118 73 98 110 98Z" fill="${FUR}"/>
      <path d="M56 156C62 175 82 186 110 186C138 186 158 175 164 156C154 170 134 176 110 176C86 176 66 170 56 156Z" fill="${FUR_DARK}" opacity=".55"/>
      <path d="M110 98C147 98 168 118 168 144C168 171 145 186 110 186C75 186 52 171 52 144C52 118 73 98 110 98Z" fill="none" ${line()}/>
      <path d="M101 98Q104 89 109 95Q113 87 119 98" fill="${FUR}" ${line(4.5)}/>
      ${both(() => `<ellipse cx="69" cy="158" rx="8.500" ry="5" fill="${BLUSH}" opacity=".85"/>`)}
      ${EYES[face]}${MOUTHS[face]}
      ${mood === 'read' ? GLASSES + PAGE + both(() => `<circle cx="78" cy="196" r="9" fill="${TOE}" ${line(4.5)}/>`) : ''}`;
  }

  // ---------- the web ----------
  // One long strand of yarn, spiralling out over ten spokes and sagging a little between them.
  const SPOKES = [1, 0.93, 0.99, 0.94, 1, 0.95, 0.98, 0.92, 1, 0.95];
  const spot = (k, r) => { const a = (k / SPOKES.length) * 2 * Math.PI - Math.PI / 2; return [200 + Math.cos(a) * r, 200 + Math.sin(a) * r]; };
  const f = (n) => n.toFixed(1);
  function strand(turns) {
    const total = turns * SPOKES.length;
    const radius = (k) => (30 + (158 * k) / total) * SPOKES[k % SPOKES.length];
    let d = `M200 200L${spot(0, radius(0)).map(f).join(' ')}`;
    for (let k = 1; k <= total; k++) d += `Q${spot(k - 0.5, ((radius(k - 1) + radius(k)) / 2) * 0.86).map(f).join(' ')} ${spot(k, radius(k)).map(f).join(' ')}`;
    return d;
  }
  const spun = (part) => `${Math.max(0, Math.min(1, part)) * 100} 200`;
  // part: how much is spun, 0 to 1. rider: anything to draw on top, such as the spider.
  function web(colour, part, turns = 6, rider = '') {
    const c = safe(colour);
    const d = strand(turns);
    const go = `pathLength="100" stroke-dasharray="${spun(part)}"${part > 0 ? '' : ' visibility="hidden"'}`;
    return `
      <g fill="none" stroke-linejoin="round" stroke-linecap="round">
        <g stroke="${INK}" stroke-opacity=".3" stroke-width="3">${SPOKES.map((s, k) => { const [x, y] = spot(k, 196 * s); return `<path d="M200 200L${f(x)} ${f(y)}"/>`; }).join('')}<path d="${d}" stroke-width="2.500" stroke-opacity=".16"/></g>
        <path class="spun" d="${d}" ${go} stroke="${INK}" stroke-width="10.500"/>
        <path class="spun" d="${d}" ${go} stroke="${c}" stroke-width="6"/>
      </g>${rider}`;
  }

  const svg = (box, art, cls) => `<svg class="${cls}" viewBox="${box}" aria-hidden="true" focusable="false">${art}</svg>`;
  root.Spider = {
    // Decorative: the words beside it always say the same thing.
    draw: (mood = 'open', colour = '#f6b73c') => svg(mood === 'read' ? '6 14 208 212' : '6 14 208 196', spider(mood, colour), 'spider'),
    ball: (colour) => svg('0 0 100 100', `${ball(50, 50, 43, colour, 4)}`, 'ball'),
    web: (colour, part, turns) => svg('0 0 400 400', web(colour, part, turns), 'web'),
    // The web with the spider on it. move(from, to) spins from one point to the other.
    spin(mood, colour, turns) {
      const box = document.createElement('div');
      const size = 118;
      box.innerHTML = svg('-22 -22 444 444', web(colour, 0, turns, `<svg class="rider" viewBox="6 14 208 196" width="${size}" height="${(size * 196) / 208}">${spider(mood, colour)}</svg>`), 'web');
      const el = box.firstChild;
      const lines = [...el.querySelectorAll('.spun')];
      const rider = el.querySelector('.rider');
      const place = (part, home) => {
        const at = lines[0].getPointAtLength(lines[0].getTotalLength() * part);
        // When the web is finished the spider goes back to sit in the middle.
        rider.setAttribute('x', at.x + (200 - at.x) * home - size / 2);
        rider.setAttribute('y', at.y + (200 - at.y) * home - size * 0.6);
        for (const l of lines) { l.setAttribute('stroke-dasharray', spun(part)); l.setAttribute('visibility', part > 0 ? 'visible' : 'hidden'); }
      };
      const move = (from, to, home) => {
        if (matchMedia('(prefers-reduced-motion: reduce)').matches || (from === to && !home)) return place(to, home ? 1 : 0);
        const start = performance.now();
        const step = (now) => {
          if (!el.isConnected) return;
          const t = Math.min(1, Math.max(0, (now - start) / 750));
          const ease = 1 - (1 - t) ** 3;
          const back = home ? Math.max(0, Math.min(1, (now - start - 750) / 600)) : 0;
          place(from + (to - from) * ease, back * back * (3 - 2 * back));
          if (t < 1 || (home && back < 1)) requestAnimationFrame(step);
        };
        place(from, 0);
        requestAnimationFrame(step);
      };
      return { el, move };
    },
    mix, safe, isDark,
  };
})(window);
