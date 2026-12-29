// Turns pattern text into parts and rounds, and works out how many stitches each round should have.
(function (root) {
  'use strict';
  const WORDS = { once: 1, twice: 2, thrice: 3, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
  const NUM = '(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)';
  const num = (s) => (/^\d+$/.test(s) ? Number(s) : WORDS[String(s).toLowerCase()] || null);
  const MAX_ROWS = 3000;

  // ---------- stitch maths ----------
  // Every way of writing a stitch is boiled down to a few short words first.
  const SWAPS = [
    [/\((?:rs|ws|right side|wrong side)\)/g, ''], [/[×✕✖]/g, 'x'], [/[“”"’'‘]/g, ''], [/[–—−]/g, '-'],
    [/\b(?:stitch(?:es)?|sts|puntos?)\b/g, 'st'], [/\bst\./g, 'st'], [/\bchains?\b|\bchs\b/g, 'ch'],
    [/\bslip st\b|\bsl\.? st\b|\bslst\b|\bss\b/g, 'slst'], [/\bskip\b/g, 'sk'], [/\bsk (?:one|a)\b/g, 'sk 1'],
    [/\banillo m[aá]gico\b|\bmagic (?:ring|circle|loop)\b|\badjustable (?:ring|loop)\b|\b(?:mr|mc)\b/g, 'mr'],
    [/\bhalf[- ]double crochets?\b/g, 'hdc'], [/\bsingle crochets?\b|\bpb\b/g, 'sc'], [/\bdouble crochets?\b/g, 'dc'], [/\btreble crochets?\b/g, 'tr'],
    [/\bincreas(?:e|es|ing)\b|\bincs\b|\baum(?:entos?)?\b/g, 'inc'], [/\bdecreas(?:e|es|ing)\b|\bdecs\b|\bdism(?:inuci[oó]n(?:es)?)?\b/g, 'dec'],
    [/\b(?:invisible|inv\.?) ?dec\b|\binvdec\b/g, 'dec'], [/\bsc ?inc\b/g, 'inc'], [/\bsc ?dec\b/g, 'dec'],
    [/\b(?:(?:in|into|through|working in) )?(?:the )?(?:back|front) loops?(?: only)?\b|\b(?:in )?(?:blo|flo|tbl|tfl)\b/g, ' '],
    [/(\d)(?=(?:sc|hdc|dc|tr|inc|dec|slst|st)\b)/g, '$1 '], [/\b(fp|bp) (?=[hd]?[dt]c)/g, '$1'],
    [/\brepeat(?:ed|ing)?\b|\brep\./g, 'rep'], [/\bknit\b/g, 'k'], [/\bpurl\b/g, 'p'], [/\byarn over\b/g, 'yo'],
    [/\bveces\b/g, 'times'], [/\binto\b/g, 'in'], [/\ben cada\b/g, 'in each'], [/\s+/g, ' '],
  ];
  const tidy = (s) => SWAPS.reduce((t, [a, b]) => t.replace(a, b), s.toLowerCase()).trim();

  const SC = '(?:fp|bp)?(?:sc|hdc|dc|dtr|tr|st)';
  const ALL = '(?:all around|around|across|to(?: the)? end|until(?: the)? end|even)';
  const END = '(?![a-z0-9])';
  const fail = () => { throw new Error('unknown'); };
  const re = (s) => new RegExp(`^${s}`);

  // Each rule: what it looks like, then [stitches used up, stitches made].
  // rest() is how many stitches are still unworked; `alone` means this is the whole instruction.
  const RULES = [
    [re('(?:start(?: with| by)?|make|work|begin(?: with)?|crochet|now|a|an|the|to)\\b'), () => [0, 0]],
    [re(`(\\d+) ${SC} in(?: an?| the)? (?:mr|ring|(?:first|1st|2nd|second) ch(?: from(?: the)? hook)?)${END}`), (m) => [0, +m[1]]],
    [re(`mr[ ,:]*(?:with )?(\\d+) ${SC}(?: in(?: the)? (?:mr|ring|it))?`), (m) => [0, +m[1]]],
    [re('(?:cast on|co) (\\d+)(?: st)?'), (m) => [0, +m[1]]],
    [re('(?:bind off|cast off|bo) (?:the )?(?:next |first )?(\\d+)[^,;.]*'), (m) => [+m[1], 0]],
    [re(`(?:bo|bobble|bob|pf|puff|popcorn|pc)(?: st)?${END}`), () => [1, 1]],
    [re('ch ?(\\d+),? ?sk(?: the)?(?: next)? (\\d+)(?: st)?'), (m) => [+m[2], +m[1]]],
    [re(`sk(?: the)?(?: next)? (\\d+)(?: st)?${END}`), (m) => [+m[1], 0]],
    [re('(?:join|slst)(?: with(?: an?)?)?(?: slst)? ?(?:(?:in|to)(?: the)? (?:first|1st|beg|top)[^,;.]*)?(?=$|[,;.\\s])'), (m, rest, alone, s) => (/^slst (?:in|\d)/.test(s) && !/first|1st|beg|top/.test(m[0]) ? fail() : [0, 0])],
    [re('(?:ch ?-?[123]|do not turn|dont turn|turn|do not join|place marker|pm|sm|slip marker|fasten off|fo|break yarn|cut yarn|move marker|leave)\\b[^,;.(\\[*]*'), (m) => (/count|sp\b|\d+ (?:sc|dc|hdc)/.test(m[0]) ? fail() : [0, 0])],
    [re('(?:on|with|using|change to|switch to) [\\d.]+ ?mm(?: circular)?(?: needles?| hook)?(?: and)?'), () => [0, 0]],
    [re('(?:change|switch|with) [^,;.(\\[*]*(?:colou?r|yarn)[^,;.(\\[*]*'), () => [0, 0]],
    [re(`(\\d+) ${SC} in (?:each|every)(?: of(?: the)?)?(?: next)? (\\d+)(?: ${SC})?`), (m) => [+m[2], m[1] * m[2]]],
    [re(`(\\d+) ${SC} in (?:each|every)(?: ${SC})?(?: ${ALL})?`), (m, rest) => [rest(), m[1] * rest()]],
    [re(`(\\d+) ${SC} in(?: the)? next (\\d+)(?: ${SC})?`), (m) => (+m[1] === 1 ? [+m[2], +m[2]] : fail())],
    [re(`(\\d+) ${SC} in(?: the)?(?: next| first| last| 1st)? ${SC}`), (m) => [1, +m[1]]],
    [re(`${SC} (\\d+) in(?: the)? (?:next|first|last) ${SC}`), (m) => [1, +m[1]]],
    [re(`${SC} in(?: (?:each|every)(?: of)?)?(?: the)?(?: next| first| last)? (\\d+)(?: ${SC})?`), (m) => [+m[1], +m[1]]],
    [re(`${SC} in (?:each|every)(?: ${SC})?(?: ${ALL})?`), (m, rest) => [rest(), rest()]],
    [re(`${SC} in(?: the)? (?:next|first|last)(?: ${SC})?`), () => [1, 1]],
    [re('(?:sc|hdc|dc|tr|k|p) ?(\\d)(?: ?st)? ?tog(?:ether)?(?: ?tbl)?'), (m) => [+m[1], 1]],
    [re('inc (?:in (?:each|every)(?! (?:of|next))(?: st)?(?: (?:around|across))?|around|across)'), (m, rest) => [rest(), 2 * rest()]],
    [re('dec (?:around|across|to end)'), (m, rest) => (rest() % 2 ? fail() : [rest(), rest() / 2])],
    [re('(inc|dec) (?:in|over) (?:each of )?(?:the )?next (\\d+)(?: st)?'), (m) => (m[1] === 'inc' ? [+m[2], 2 * m[2]] : m[2] % 2 ? fail() : [+m[2], m[2] / 2])],
    [re('(\\d+) ?x? ?(inc|dec)\\b'), (m) => (m[2] === 'inc' ? [+m[1], 2 * m[1]] : [2 * m[1], +m[1]])],
    [re(`(inc|dec) ?x? ?(\\d+)(?: times)?${END}`), (m) => (m[1] === 'inc' ? [+m[2], 2 * m[2]] : [2 * m[2], +m[2]])],
    [re('(inc|dec)\\b(?: in(?: the)?(?: next)? st)?'), (m) => (m[1] === 'inc' ? [1, 2] : [2, 1])],
    [re(`(\\d+) ${SC}${END}`), (m) => [+m[1], +m[1]]],
    [re(`${SC} ?x? ?(\\d+)(?: st| times)?${END}`), (m) => [+m[1], +m[1]]],
    [re(`${SC} ${ALL}`), (m, rest) => [rest(), rest()]],
    [re(`${SC}${END}`), () => [1, 1]],
    [re('(?:ssk|skp|ssp)\\b'), () => [2, 1]],
    [re('(?:sk2p|s2kp2?|sssk|cdd)\\b'), () => [3, 1]],
    [re('(?:kfb|pfb)\\b'), () => [1, 2]],
    [re('(?:m1[lrp]?|yo)\\b'), () => [0, 1]],
    [re(`sl ?(\\d+)?(?: ?st)?(?: (?:wyif|wyib|pwise|kwise|purlwise|knitwise|as if to [kp]))*${END}`), (m) => [+(m[1] || 1), +(m[1] || 1)]],
    [re('[kp] (?:to|until)(?: the)? last (\\d+)(?: st)?'), (m, rest) => (rest() < m[1] ? fail() : [rest() - m[1], rest() - m[1]])],
    [re('[kp] (?:1 row|(?:the )?(?:whole|entire) row|(?:(?:all|each|every)(?: st)? ?)?(?:around|across|to(?: the)? end|until end)|(?:all|each|every)(?: st)?)(?: of(?: the)? (?:row|round))?'), (m, rest) => [rest(), rest()]],
    [re(`[kp] ?(\\d+)(?: more)?(?: st)?${END}`), (m) => [+m[1], +m[1]]],
    [re(`[kp]${END}`), (m, rest, alone) => (alone ? [rest(), rest()] : [1, 1])],
  ];
  const TIMES = re(`[ ,;.]*(?:rep )?(?:from \\*+ ?)?(?:to \\*+ ?)?(?:a total of |another )?(?:x ?(\\d+)|(${NUM})( more)? ?(?:x\\b|times?\\b)|(once|twice|thrice)\\b)( more)?(?: in total| total)?`);
  const FILL = re(`[ ,;.]*(?:rep )?(?:from \\*+ ?)?(?:to \\*+ ?)?(?:(${ALL})|to(?: the)? last (\\d+)(?: st)?)(?: of(?: the)? (?:row|round|rnd))?`);
  const INONE = re(' ?(?:all )?in(?: the)?(?: next| same| first)? (?:st|sc|dc|hdc|ch(?:-?\\d)? ?sp)\\b');

  function closing(s) {
    const pair = { '(': ')', '[': ']', '{': '}' };
    const want = [];
    for (let j = 0; j < s.length; j++) {
      if (pair[s[j]]) want.push(pair[s[j]]);
      else if (s[j] === want[want.length - 1]) { want.pop(); if (!want.length) return j; }
    }
    return fail();
  }
  const isRemark = (inner, after) => !/\d+ ?(?:sc|hdc|dc|tr|inc|dec)\b/.test(inner) && !TIMES.test(after) && !FILL.test(after);

  // Works through one tidied instruction. `have` is the count before it, or null.
  function run(text, have) {
    let s = text;
    let c = 0;
    let p = 0;
    const known = Number.isFinite(have);
    const rest = () => (known ? have - c : fail());
    // Adds a bracketed or starred group, and returns what's left after its "x 6" or "around".
    const group = (inner, after, needsRepeat) => {
      const g = run(inner, null);
      let m = after.match(INONE);
      let times = 1;
      if (m) { c += 1; p += g.p; return after.slice(m[0].length); }
      if ((m = after.match(TIMES))) {
        times = num(m[1] || m[2] || m[4]);
        if (m[3] || m[5]) times += 1;
        // "rep from * 5 times" can mean 5 or 6 in all. Believe the one that fits.
        else if (/from/.test(m[0]) && known && c + g.c * times !== have && c + g.c * (times + 1) === have) times += 1;
      } else if ((m = after.match(FILL))) {
        const left = rest() - (m[2] ? +m[2] : 0);
        if (!g.c || left <= 0 || left % g.c) fail();
        times = left / g.c;
      } else if (needsRepeat) fail();
      c += g.c * times;
      p += g.p * times;
      return m ? after.slice(m[0].length) : after;
    };
    for (let guard = 0; guard < 400; guard++) {
      s = s.replace(/^(?:[\s,;.:&+-]|and\b|then\b)+/, '');
      if (!s) return { c, p };
      if (/^[([{]/.test(s)) {
        const end = closing(s);
        const inner = s.slice(1, end);
        const after = s.slice(end + 1);
        const before = [c, p];
        try { s = group(inner, after, false); } catch (e) {
          [c, p] = before;
          if (!isRemark(inner, after)) throw e;
          s = after;
        }
        continue;
      }
      if (s[0] === '*') {
        const from = s.match(/^\*+([^*]+?)[;,.]? ?(?=rep from \*+)/);
        const both = s.match(/^\*+([^*]+)\*+/);
        if (from) s = group(from[1], s.slice(from[0].length), true);
        else if (both) s = group(both[1], s.slice(both[0].length), true);
        else fail();
        continue;
      }
      let hit = null;
      for (const [rule, fn] of RULES) {
        const m = s.match(rule);
        if (m && m[0]) { hit = [m, fn(m, rest, !c && !p && m[0].length === s.replace(/[.\s]+$/, '').length, s)]; break; }
      }
      if (!hit) fail();
      c += hit[1][0];
      p += hit[1][1];
      s = s.slice(hit[0][0].length);
    }
    return fail();
  }

  // The count the designer wrote, e.g. (18), [18 sts], = 18, (26 sc + 4 chs), 60 (66, 72) sts.
  // Returns { st, body } where body is the instruction without it.
  const UNIT = '(?:sts?\\.?|stitches|sc|hdc|dc|tr|inc|pb|puntos?)';
  function given(text) {
    const t = text.replace(/[([]?\s*\b(?!1 )\d+ (?:rounds?|rows?|rnds?)(?: total| in total)?\s*[)\]]?\.?\s*$/i, '').trim();
    let m = t.match(new RegExp(`(\\d+) ?[(\\[] ?(\\d+(?: ?[,;/|] ?\\d+)+) ?[)\\]] ?${UNIT}?\\.?$`, 'i'));
    if (m) return { st: [m[1], ...m[2].split(/[^\d]+/)].map(Number), body: t.slice(0, m.index) };
    const found = [...t.matchAll(new RegExp(`[(\\[{<]\\s*=?\\s*(\\d+(?: ?[,;/|] ?\\d+)*)\\s*(?:total )?${UNIT}?((?:\\s*(?:\\+|and)\\s*\\d+ ?(?:${UNIT}|chs?|ch sts?|chains?))*)(?: (?:in )?total)?\\s*[)\\]}>]`, 'gi'))]
      .filter((x) => !/^\s*(?:x ?\d|×|\*|times|\d+ ?times|more)/i.test(t.slice(x.index + x[0].length)) && !/(?:\bx|\brep|\brepeat)\s*$/i.test(t.slice(0, x.index)));
    if (found.length) {
      const x = found[found.length - 1];
      const list = x[1].split(/[^\d]+/).map(Number);
      const extra = (x[2].match(/\d+/g) || []).reduce((a, b) => a + Number(b), 0);
      return { st: list.length > 1 ? list : list[0] + extra, body: t.slice(0, x.index) };
    }
    m = t.match(new RegExp(`=\\s*(\\d+)\\s*${UNIT}?\\.?$`, 'i')) || t.match(/(?:\s[-–—]|[.:])\s*(\d+) ?(?:sts|stitches)\.?$/i)
      || t.match(/\b(?:ending with|(?:you )?(?:should|will)(?: now)? have) (\d+) (?:sts|stitches)\b/i);
    if (m) return { st: Number(m[1]), body: t.slice(0, m.index) };
    return { st: null, body: t };
  }

  // Does this already read as a whole instruction?
  const complete = (text) => {
    if (/\b\d+ (?:rounds|rows|rnds)(?: total)?[\])]?\.?$/i.test(text)) return true;
    try { return run(tidy(given(text).body), 5040).p > 0; } catch { return false; }
  };

  // Last resort for free-form rows: add up the stitches that are spelled out.
  function addUp(tidied) {
    let odd = false;
    const s = tidied.replace(/\(([^()]*)\)( ?x ?\d+| ?\d+ times)?/g, (all, inner, rep) => { if (rep || /\d+ (?:sc|hdc|dc|tr|inc|dec)\b/.test(inner)) odd = true; return ' '; });
    if (odd || /\b(?:each|every|around|across|rep|last|off|bo|cast|end)\b|[*[\]]|\bx ?\d|\btog/.test(s)) return null;
    let sum = 0;
    for (const m of s.matchAll(/\b(\d+) (sc|hdc|dc|tr|inc|dec)\b/g)) sum += m[2] === 'inc' ? 2 * m[1] : Number(m[1]);
    return sum || null;
  }

  // Fills in counts for a part's rounds. how: 'given' by the designer, 'maths' worked out, 'sum' added up.
  function countStitches(rows, start) {
    let have = Number.isFinite(start) ? start : null;
    for (const row of rows) {
      if (row.step || row.open) { have = row.open ? null : have; continue; }
      delete row.flag;
      const g = row.edited ? { st: row.st, body: row.text } : given(row.text);
      const words = tidy(g.body);
      let r = null;
      try { r = run(words, have); } catch { /* not an instruction we can add up */ }
      if (g.st !== null && g.st !== undefined) {
        row.st = g.st;
        row.how = 'given';
        if (r && Number.isFinite(g.st) && r.c === have && r.p !== g.st) row.flag = r.p;
      } else if (r && r.p > 0 && !(have !== null && r.c > have)) {
        row.st = r.p;
        row.how = 'maths';
      } else {
        const same = have !== null && /\b\d+ (?:\w+ )?(?:rows?|rounds?)\b/.test(words) && !/\b(?:inc|dec|off|bo)\b|tog/.test(words);
        const sum = same ? have : addUp(words);
        row.st = sum;
        if (sum) row.how = same ? 'maths' : 'sum'; else delete row.how;
      }
      have = Number.isFinite(row.st) && row.how !== 'sum' ? row.st : null;
    }
    return rows;
  }

  // ---------- writing a round ----------
  // The other way round: from the counts before and after, what was probably done. '' when it can't tell.
  function suggest({ prev, now, craft = 'crochet', stitch = '', begin = '', word = 'round' }) {
    if (!(now > 0)) return '';
    const over = word === 'row' ? 'across' : 'around';
    const knit = craft === 'knit';
    const k = knit ? (stitch === 'purl' ? 'p' : 'k') : stitch || 'sc';
    const some = (n) => (knit ? `${k}${n}` : `${n} ${k}`);
    if (!(prev > 0)) {
      if (knit) return '';
      if (begin === 'ring') return `${now} ${k} in MR`;
      const skip = { sc: 1, hdc: 2, dc: 3, tr: 4 }[k] || 1;
      return begin === 'chain' ? `ch ${now + skip}, ${k} in ${['2nd', '3rd', '4th', '5th'][skip - 1]} ch from hook and in each ch across` : '';
    }
    const more = now - prev;
    if (!more) {
      if (!knit) return `${k} in each st ${over}`;
      if (stitch === 'rib') return prev < 2 ? '' : prev % 2 ? '*k1, p1; rep from * to last 1 st, k1' : '*k1, p1; rep from * to end';
      return `${stitch === 'purl' ? 'Purl' : 'Knit'} ${over}`;
    }
    if (stitch === 'rib') return '';
    const times = Math.abs(more);
    const each = Math.floor(prev / times); // stitches for every increase or decrease
    const left = prev % times;
    const tail = left ? `, ${some(left)}` : '';
    const group = (plain, special) => (plain > 0 ? `(${some(plain)}, ${special}) x ${times}${tail}` : knit ? `(${special}) x ${times}${tail}` : `${special} x ${times}${tail}`);
    if (more > 0) {
      if (each < 1) return '';
      if (knit) return group(each, stitch === 'purl' ? 'm1p' : 'm1');
      return each === 1 && !left ? `inc in each st ${over}` : group(each - 1, 'inc');
    }
    return each < 2 ? '' : group(each - 2, knit ? `${k}2tog` : 'dec');
  }

  // ---------- reading the page ----------
  const KIND = '(?:rounds?|rnds?|rds?|rows?|vueltas?|vtas?|hileras?|filas?|carreras?|r|v)';
  const LABEL = new RegExp(`^[^\\w([]*(${KIND})\\s*[.#]?\\s*(\\d+)((?:\\s*(?:-|–|—|to|through|thru|&|and|,|y|al?)\\s*(?:(?:rounds?|rnds?|rows?|r)\\.?\\s*)?\\d+)*)`
    + `\\s*(\\((?:rs|ws|right side|wrong side)[^)]*\\)|\\([^)]*\\b(?:rounds?|rows?|rnds?)\\b[^)]*\\))?`
    + `\\s*(?:,?\\s*\\(?(?:and|&)\\s+(?:all|every)\\s+([^:.)]*)\\)?)?\\s*([:.)=–—-]*)\\s*(.*)$`, 'i');
  const STITCHY = /\b(?:\d*(?:sc|hdc|dc|tr|inc|dec|sts?|slst|pb|aum|dism|invdec|k|p|k2tog|p2tog|ssk|yo|bo|co)|[kp]\d+|mr|mc|ch(?:ain)?|crochet|knit|purl|stitch(?:es)?|cast|bind|magic|repeat|rep|increase|decrease)\b/i;

  function readLabel(line) {
    const text = line.replace(/^(\d+)(?:st|nd|rd|th) (round|row|rnd)\b/i, '$2 $1');
    const m = text.match(LABEL);
    if (!m) return null;
    let [, kind, a, more, side, also, sep, body] = m;
    a = Number(a);
    // "Row 1 - 6 sc" is row 1, not rows 1 to 6.
    if (more && !sep && /^(?:sc|hdc|dc|tr|inc|dec|sts?|ch|slst)\b/i.test(body)) {
      const cut = more.match(/^\s*[-–—,]\s*(\d+)$/);
      if (cut) { body = `${cut[1]} ${body}`; more = ''; sep = '-'; }
    }
    if (!sep && (kind.length === 1 || !STITCHY.test(body))) return null;
    if (!body.trim() && !also && !sep) return null;
    if (/^(?:form|forms|are|is|was|of|from|sets?|until|again|only)\b/i.test(body)) return null;
    const list = [a];
    for (const x of more.matchAll(/(-|–|—|to|through|thru|al?|&|and|,|y)\s*(?:(?:rounds?|rnds?|rows?|r)\.?\s*)?(\d+)/gi)) {
      const n = Number(x[2]);
      const last = list[list.length - 1];
      if (/^(?:&|and|,|y)$/i.test(x[1])) list.push(n);
      else for (let k = last + 1; k <= n && k - last < 500; k++) list.push(k);
    }
    return { list, word: /^(?:row|hil|fil|car)/i.test(kind) ? 'row' : /^(?:r|v)$/i.test(kind) ? '' : 'round', also: also || '', body: [side && /rs|ws|side/i.test(side) ? side : '', body].filter(Boolean).join(' ').trim() };
  }

  const NOTPART = /^(?:materials?|supplies|you will need|what you need|tools?|needles?|notes?|pattern notes?|abbreviations?|gauge|tension|finished|measurements?|size|sizing|disclaimer|copyright|yarn|hook|skill|level|terms|stitch(?:es)? (?:guide|key|used)|special stitch|crochet symbol|pdf pattern|crochet pattern|knitting pattern|introduction|contents?|about|tips?|tutorial|qr|page|link|contact|email|facebook|instagram|thank|techniques?|difficulty|instructions?|pattern|easy print|colou?rs?)\b/i;
  const VERBS = /^(?:chain|ch|cast|co|join|fo|fasten|cut|insert|repeat|rep|stuff|sew|attach|work|turn|start|continue|change|switch|make|using|weave|leave|with|see|if|add|place|in|on|now|for|feel|then|when|pause|over|do|you|i|we|this|these|begin|pick|fold|knit|purl|use|don.?t|once|after|before|at|it|by)\b/i;
  const PIECES = /\b(?:head|face|body|bodies|legs?|arms?|ears?|tail|nose|snout|muzzle|eyes?|eyelids?|wings?|beak|feet|foot|paws?|hands?|horns?|antennae?|fins?|shell|hat|brim|crown|scarf|bow|collar|skirt|dress|hair|bun|leaf|leaves|leafs|stem|petals?|flower|cent(?:er|re)|base|bottom|top|sides?|lid|handles?|straps?|bag|pocket|flap|front|back|sleeves?|yoke|neck(?:line|band)?|cuffs?|hem|ribbing|shoulders?|hood|heel|toes?|gusset|sole|thumb|fingers?|edging|border|square|motif|panel|cheeks?|belly|tummy|mane|spikes?|horn|cap|spots?|joining|seaming|finishing|assembly|blocking|lining|details)\b/i;
  const FOOTER = /thank you for|copyright|©|all rights reserved|https?:|www\.|\S+@\S+\.\w|@[\w.]{3,}|personal use only|^\s*\d+\s*(?:\|\s*(?:p\s*a\s*g\s*e))?\s*$|^page \d+|^you.?re (?:finished|done)|\bhope you\b|^that.?s it\b|^pattern by\b|share your (?:finished|photos)/i;

  // How much a line looks like the name of a part. 3 or more counts.
  function heading(line, usual) {
    let name = line.text.replace(/\s+/g, ' ').trim();
    const colon = /:$/.test(name);
    const lead = name.match(/^([A-Z][^:.]{1,30}):\s+\S/);
    if (lead) name = lead[1];
    name = name.replace(/^[^\w¡¿]+/, '').replace(/\(?\b\d+(?:\.\d+)? ?mm\b.*$/i, '').replace(/\bcontinued\b.*$/i, '').replace(/[\s:–—-]+$/, '').trim();
    if (!name || name.length > 45 || !/^[A-Z¡¿]/.test(name) || /[.!?,;]$/.test(name) || NOTPART.test(name) || VERBS.test(name) || FOOTER.test(name)) return null;
    const words = name.replace(/\([^)]*\)/g, '').trim().split(' ');
    if (words.length > 6) return null;
    let score = words.length <= 3 ? 2 : 0;
    if (PIECES.test(name)) score += 3;
    if (colon) score += 1;
    if (line.size && usual && line.size > usual * 1.12) score += 2;
    if (line.bold) score += 1;
    if (/^[^a-z]+$/.test(name) || words.every((w) => /^[A-Z\d&]/.test(w) || w.length < 4)) score += 1;
    if (/\b(?:yarn|hook|loops?|photo|picture|stitch marker)\b/i.test(name)) score -= 3;
    if (lead) { if (!PIECES.test(name)) return null; score += 1; }
    return { name, score };
  }

  function makeCount(text) {
    const m = text.match(new RegExp(`\\b(?:make|work|knit|crochet) (?:x ?)?(${NUM})\\b(?! ?(?:sc|dc|hdc|st|sts|rows?|rounds?|ch))|\\b[x×] ?(\\d+)\\b|\\((\\d+)x?\\)$|\\b(\\d+) ?(?:pcs?|pieces?)\\b`, 'i'));
    const n = m ? num(m[1] || m[2] || m[3] || m[4]) : /\((?:front (?:&|and) back|back (?:&|and) front)\)/i.test(text) ? 2 : 1;
    return n > 0 && n <= 50 ? n : 1;
  }
  const cleanName = (name) => {
    const n = name.replace(/^attaching (?:the )?/i, '').replace(/^the /i, '').replace(/\(?\s*\b(?:make|x|×) ?(?:\d+|two|three|four|five|six|eight)\b\s*\)?/i, '').replace(/\s*\((\d+)x?\)$/, '').replace(/[\s,(–-]*\b\d+ ?(?:pcs?|pieces?)\b\.?\)?/i, '').trim() || name;
    const s = /[a-z]/.test(n) ? n : n.toLowerCase();
    return s[0].toUpperCase() + s.slice(1);
  };

  const stepName = (name) => { const s = /[a-z]/.test(name) ? name : name.toLowerCase(); return (s[0].toUpperCase() + s.slice(1)).replace(/^The (\w)/, (m, c) => c.toUpperCase()); };

  const REPEAT = new RegExp(`^(?:\\W*)rep(?:eat)?\\.?\\s+(?:the )?(?:last )?${KIND}s?\\.?\\s*(\\d+)(?:\\s*(?:-|–|—|to|through|&|and)\\s*(?:${KIND}\\.?\\s*)?(\\d+))?\\b[,:]?\\s*(.*)$`, 'i');

  function parse(input) {
    let lines = input.map((l) => (typeof l === 'string' ? { text: l } : { ...l })).map((l) => ({ ...l, text: l.text.replace(/\u00ad/g, '').replace(/[\s\u00a0]+/g, ' ').trim() }));
    // Several rounds written on one line.
    lines = lines.flatMap((l) => l.text.replace(/(\S)\s+(?=(?:Rnd|Row|Round|R)\s?\d+(?:\s?[-–]\s?\d+)?\s?:)/g, '$1\n').split('\n').map((text) => ({ ...l, text })));
    const sizes = lines.filter((l) => l.size && l.text).map((l) => l.size).sort((a, b) => a - b);
    const usual = sizes[sizes.length >> 1] || 0;
    const labelled = lines.some((l) => readLabel(l.text));
    if (!labelled) {
      // Some patterns number their rounds with nothing but "1.", "1)", "01:" or "04-06:".
      let n = 0;
      lines = lines.map((l) => {
        const m = l.text.match(/^(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?\s*([.):-])\s+(.*)$/);
        if (!m || !STITCHY.test(m[4])) return l;
        const from = Number(m[1]);
        const to = m[2] ? Number(m[2]) : from;
        // A colon is a clear sign, so a round that couldn't be read doesn't lose the ones after it.
        if (to < from || (from !== 1 && (from <= n || from > n + (m[3] === ':' ? 6 : 1)))) return l;
        n = to;
        return { ...l, text: `Rnd${to > from ? `s ${from}-${to}` : ` ${from}`}: ${m[4]}` };
      });
    }

    const parts = [];
    let part = null;
    let notes = []; // lines since the last round
    let row = null; // last round read, while its text may still go on
    let gap = false;
    let total = 0;
    const last = () => (part && part.rows.length ? part.rows[part.rows.length - 1] : null);
    const lastN = () => { for (let i = part ? part.rows.length - 1 : -1; i >= 0; i--) if (part.rows[i].n) return part.rows[i].n; return 0; };
    const add = (r) => { if (total++ < MAX_ROWS) part.rows.push(r); return r; };

    const bestHeading = () => {
      let best = null;
      notes.slice(-40).forEach((l, i) => { const h = heading(l, usual); if (h && h.score > 0 && (!best || h.score >= Math.min(5, best.score))) best = { ...h, at: Math.max(0, notes.length - 40) + i, line: l.text }; });
      return best;
    };
    const joinNotes = (list) => {
      let out = '';
      for (const l of list) if (l.text && !FOOTER.test(l.text) && !(part && cleanName((heading(l, usual) || { name: '?' }).name) === part.name)) out += (out ? (l.hard || l.gap || /[.:!?)]$/.test(out) ? '\n' : ' ') : '') + l.text;
      return out.slice(0, 1200);
    };
    // Named sections with no rounds ("Joining", "Finishing") become steps to tick off.
    const flushSteps = (list) => {
      let step = null;
      const kept = [];
      for (const l of list) {
        const h = heading(l, usual);
        if (h && h.score >= 5 && !/continued/i.test(l.text)) { step = { name: h.name, lines: [] }; kept.push(step); if (/^[^:]{1,30}:\s+\S/.test(l.text)) step.lines.push(l); } else if (step) step.lines.push(l);
        else kept.push(l);
      }
      const loose = kept.filter((k) => k.text !== undefined);
      if (part) {
        const text = joinNotes(loose);
        if (text && part.rows.length) part.after = text;
        const again = text.match(new RegExp(`\\brepeat for (?:the )?(?:other|second|remaining (${NUM}))`, 'i')) || text.match(new RegExp(`\\bmake (${NUM}) (?:in total|total|of these)`, 'i'));
        if (again && part.make === 1) part.make = again[1] ? num(again[1]) + (/remaining/i.test(again[0]) ? 1 : 0) : 2;
      }
      for (const s of kept.filter((k) => k.lines)) {
        const text = joinNotes(s.lines);
        const before = parts[parts.length - 1];
        if (NOTPART.test(text) || text.length <= 15) continue;
        if (before && before.name === stepName(s.name) && before.rows[0].step) before.rows[0].text += `\n${text}`;
        else parts.push({ name: stepName(s.name), make: 1, rows: [{ n: null, text, st: null, step: true }] });
      }
    };
    const openPart = () => {
      const h = bestHeading();
      const before = h ? notes.slice(0, h.at) : part ? [] : notes;
      const after = h ? notes.slice(h.at + 1) : notes;
      if (part) flushSteps(before);
      const name = h ? cleanName(h.name) : part ? `${part.name.replace(/ \(part \d+\)$/, '')} (part ${(part.run || 1) + 1})` : 'Pattern';
      const wasRun = part ? part.run || 1 : 1;
      part = { name, make: h ? makeCount(h.line) : 1, rows: [] };
      if (!h) part.run = wasRun + 1;
      if (h && h.line.length > h.name.length + 14 && /:\s+\S/.test(h.line)) after.unshift({ text: h.line.replace(/^[^:]*:\s*/, '') });
      parts.push(part);
      notes = part.rows.length || h ? after : after.slice(-6);
      const start = notes.map((l) => l.text).join(' ').match(/\b(?:cast on|co|chain|ch)\s*(\d+)/i);
      if (start && /cast|co/i.test(start[0])) part.start = Number(start[1]);
    };
    const takeNotes = () => { const t = joinNotes(notes); notes = []; return t; };
    const addRows = (list, text) => {
      const before = takeNotes();
      if (list.length > 1) text = text.replace(/\s*[([]?\b\d+ (?:rounds?|rows?|rnds?)(?: total| in total)?[)\]]?\.?$/i, '') || text;
      list.forEach((n, i) => { row = add({ n, text, st: null, ...(i === 0 && before ? { before } : {}) }); });
      row.group = list.length;
    };

    // Some patterns only say which stitch pattern to repeat: fill numbers the designer skipped.
    const fillTo = (n) => {
      const from = lastN() + 1;
      if (!last() || n <= from || n - from > 300) return;
      const said = notes.map((l) => l.text).join(' ');
      const ref = parts.find((q) => q !== part && q.ref);
      const usesRef = ref && /pattern|repeat/i.test(said);
      const off = usesRef ? (said.match(/row (\d+) of/i) || [0, 1])[1] - 1 : 0;
      const before = takeNotes();
      for (let k = from; k < n; k++) {
        const src = usesRef ? ref.rows[(k - from + off) % ref.rows.length] : null;
        add({ n: k, text: src ? src.text : before || 'Not written out in the pattern. Check the original.', st: null, fill: true, ...(k === from && src && before ? { before } : {}) });
      }
    };

    for (const l of lines) {
      if (!l.text) { gap = true; continue; }
      l.gap = gap;
      const wasGap = gap;
      gap = false;
      if (part && /\b(?:easy print|printer[- ]friendly|print[- ]friendly)\b/i.test(l.text) && l.text.length < 60) break;

      const label = readLabel(l.text);
      const prev = lastN();
      const fits = label && (label.list[0] === 1 || label.list[0] > prev);
      if (label && fits) {
        const h = notes.length ? bestHeading() : null;
        if (!part || label.list[0] <= prev || (label.list[0] === 1) || (h && h.score >= 5 && label.list[0] === 1)) openPart();
        else fillTo(label.list[0]);
        part.word = part.word || label.word;
        const rep = label.body.match(REPEAT);
        const src = rep ? part.rows.filter((r) => r.n >= +rep[1] && r.n <= +(rep[2] || rep[1])) : [];
        if (src.length) {
          const before = takeNotes();
          label.list.forEach((n, i) => { row = add({ n, text: src[i % src.length].text, st: null, ...(i === 0 && before ? { before } : {}) }); });
          row = null;
        } else addRows(label.list, label.body);
        if (label.also && row) row.also = /even|ws/i.test(label.also) ? 2 : /odd|rs/i.test(label.also) ? 2 : /alt|other|foll/i.test(label.also) ? 2 : 0;
        if (l.hard) row = null;
        continue;
      }

      // The rest of a round that ran over the end of the line.
      const open = row && (/[,;(&[]$|\b(?:and|in|the|of|to|next)$/i.test(row.text) || (row.text.match(/[([]/g) || []).length > (row.text.match(/[)\]]/g) || []).length);
      if (row && !label && (open || (!wasGap && given(row.text).st === null && !(/^[A-Z]/.test(l.text) && complete(row.text)))) && (heading(l, usual) || { score: 0 }).score < 5 && !FOOTER.test(l.text) && row.text.length < 900) {
        const text = `${row.text} ${l.text}`.trim();
        part.rows.slice(-row.group).forEach((r) => { r.text = text; });
        continue;
      }
      row = null;

      const rep = l.text.match(REPEAT);
      if (rep && part) {
        const src = part.rows.filter((r) => r.n >= +rep[1] && r.n <= +(rep[2] || rep[1]));
        const often = rep[3].match(new RegExp(`(${NUM}|once|twice)( more)? ?(times?|rows?|rounds?|rnds?)?`, 'i'));
        if (src.length && /until|til\b|desired/i.test(rep[3])) {
          const before = takeNotes();
          add({ n: null, text: l.text, st: null, open: true, ...(before ? { before } : {}) });
          continue;
        }
        if (src.length && often) {
          const count = num(often[1]) * (/^r/i.test(often[3] || '') ? 1 : src.length);
          const before = takeNotes();
          for (let i = 0, n = lastN() + 1; i < Math.min(count, 1000); i++) add({ n: n + i, text: src[i % src.length].text, st: null, ...(i === 0 && before ? { before } : {}) });
          continue;
        }
      }

      // "Knit 6 rows", "Work 10 rounds even": rounds without numbers.
      const loose = l.text.length < 140 && l.text.match(new RegExp(`\\b(?:work|knit|purl|crochet)(?: even)?(?: for)? (${NUM}) (?:more )?(?:(?:knit|purl|garter|rib|stockinette|sc|dc|hdc) )?(?:rows?|rounds?|rnds?)\\b`, 'i'));
      if (loose && !/\btogether\b|\bapart\b/i.test(l.text) && /^(?:work|knit|purl|crochet|on|change|continue|switch|using|with)\b/i.test(l.text)) {
        const h = bestHeading();
        if (!part || (h && h.score >= 5)) openPart();
        const n = lastN();
        part.word = part.word || (/\brows?\b/i.test(loose[0]) ? 'row' : 'round');
        addRows(Array.from({ length: Math.min(num(loose[1]), 500) }, (_, i) => n + 1 + i), l.text);
        row = null;
        continue;
      }
      notes.push(l);
      // A block of rows called "stitch pattern" is there to be looked up, not made.
      if (part && !part.ref && /\b(?:stitch|cable|lace|rib) pattern$/i.test(part.name)) part.ref = true;
    }
    if (part) flushSteps(notes);

    for (const q of parts) {
      // "Row 2 and all even rows": copy that row into the numbers in between.
      for (const r of q.rows.filter((x) => x.also)) {
        const have = new Map(q.rows.filter((x) => x.n && !x.fill).map((x) => [x.n, x]));
        const top = Math.max(...have.keys());
        for (let n = r.n + 2; n <= top + 1; n += 2) {
          if (have.has(n)) continue;
          const spare = q.rows.findIndex((x) => x.n === n);
          if (spare >= 0) Object.assign(q.rows[spare], { text: r.text }); else q.rows.push({ n, text: r.text, st: null });
        }
        if (q.rows.every((x) => x.n)) q.rows.sort((a, b) => a.n - b.n);
      }
      countStitches(q.rows, q.start);
      q.rows.forEach((r) => { delete r.also; delete r.group; });
      delete q.run;
    }
    const real = parts.filter((q) => q.rows.length);
    const knitted = (s) => (s.match(/\b(?:knit|purl|k2tog|p2tog|ssk|needles?|cast on|cast off|k\d+|p\d+)\b/gi) || []).length;
    const hooked = (s) => (s.match(/\b(?:crochet|sc|hdc|dc|hook|magic ring|mr|slst)\b/gi) || []).length;
    const all = lines.map((l) => l.text).join('\n');
    const found = details(lines, usual);
    const names = new Set(real.map((q) => q.name.toLowerCase()));
    found.materials = found.materials.filter((m) => !names.has(cleanName(m).toLowerCase()));
    return { parts: real, craft: knitted(all) > hooked(all) ? 'knit' : 'crochet', ...found };
  }

  // ---------- yarn, hook and materials ----------
  const WEIGHTS = [['Jumbo', /\bjumbo\b/i], ['Super bulky', /\bsuper (?:bulky|chunky)\b/i], ['Bulky', /\b(?:bulky|chunky|12[- ]?ply)\b/i], ['Aran', /\baran\b|\b10[- ]?ply\b/i],
    ['Worsted', /\bworsted\b|\bweight (?:4|four)\b|\b(?:4|four) medium\b|\bmedium weight\b|\b(?:size|#) ?4\b/i], ['DK', /\bdk\b|\bdouble knit(?:ting)?\b|\b8[- ]?ply\b/i], ['Sport', /\bsport\b|\b5[- ]?ply\b/i], ['Fingering', /\b(?:fingering|sock) (?:weight|yarn)\b|\b4[- ]?ply\b/i], ['Lace', /\blace(?:weight| weight)\b/i]];
  function details(lines, usual) {
    const tools = new Set();
    const materials = [];
    let weight = '';
    let inList = false;
    for (const l of lines) {
      const t = l.text;
      if (/\b(?:hooks?|needles?)\b/i.test(t)) {
        for (const m of t.matchAll(/(\d+(?:\.\d+)?) ?mm(?! ?(?:safety|plastic|black|eyes?|beads?|buttons?))/gi)) if (+m[1] >= 0.5 && +m[1] <= 40) tools.add(+m[1]);
      }
      if (!weight && t && !readLabel(t)) { const w = WEIGHTS.find(([, r]) => r.test(t)); if (w && /yarn|weight|ply|ball|skein|wool/i.test(t)) weight = w[0]; }
      const head = t.replace(/[:\s]+$/, '');
      if (/^(?:materials?(?: list| needed)?|supplies(?:\s*\/\s*materials)?|materials (?:and|&) (?:tools|supplies)|(?:what )?you(?:['’]ll| will)? need)$/i.test(head)) { inList = materials.length === 0; continue; }
      if (!inList || !t) continue;
      const h = heading(l, usual);
      if (readLabel(t) || FOOTER.test(t) || materials.length >= 25 || (NOTPART.test(t) && t.length < 25 && !/^(?:yarn|hook|needle|tool)/i.test(t)) || (h && h.score >= 5) || /\b(?:finished|measures|size is)\b/i.test(t)) { inList = false; continue; }
      if (/:$/.test(t)) continue;
      const bullet = /^[^\w\s("'¿¡]/.test(t);
      const text = t.replace(/^[^\w("'¿¡]+/, '');
      const prev = materials[materials.length - 1];
      if (prev && !bullet && !l.hard && !l.gap && (/^[a-z(]/.test(text) || prev.open) && (/[,;(&]$/.test(prev.text) || prev.bullet || (prev.text.match(/\(/g) || []).length > (prev.text.match(/\)/g) || []).length)) prev.text += ` ${text}`;
      else materials.push({ text, bullet });
    }
    return { tools: [...tools].sort((a, b) => a - b), weight, materials: materials.map((m) => m.text.trim().slice(0, 160)) };
  }

  root.Parser = { parse, suggest, countStitches, given, run, tidy, readLabel, heading, WEIGHTS: WEIGHTS.map((w) => w[0]).reverse() };
})(window);
