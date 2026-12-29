// Sorts the words on a yarn label into the boxes of the yarn form. Labels are often in several languages at once.
(function (root) {
  'use strict';
  // [English name, how it's written on labels]
  const FIBERS = [['Merino wool', /merino/], ['Alpaca', /alpa[ck]a|alpaga/], ['Mohair', /moh?air/], ['Cashmere', /cashmere|kaschmir|cachemire|cachemir/], ['Angora', /angora/], ['Silk', /\bsilk|seide|\bsoie|\bseda\b|\bseta\b|zijde/], ['Linen', /linen|leinen|\blin\b|\blino\b/], ['Hemp', /hemp|hanf|cáñamo|chanvre/], ['Bamboo', /bamb[ouú]/],
    ['Cotton', /cotton|baumwolle|\bcoton|cotone|algod[oóã]|katoen|bomull|bomuld|pamuk/], ['Acrylic', /a[ck]r[yií]l/], ['Nylon', /nylon|nailon|p[oó]l[iy]amid/], ['Polyester', /p[oó]l[iyií]e?ster|polyester/], ['Viscose', /vis[ck]os|rayon/], ['Lyocell', /lyocell|tencel/], ['Modal', /modal/], ['Elastane', /elast[ah]n?e?|spandex|lycra/], ['Metallic', /metall?i[cqsz]|lurex/],
    ['Wool', /\bwool|wolle|\blaine|\blana\b|\blã\b|\bwol\b|\bull\b|\buld\b|\byün\b/], ['Other fibers', /other fib|otras fibras|autres fibres|sonstige/]];
  // Tried with and without accents: "poliéster" and "poliester" are the same thing.
  const fiberOf = (s) => { const a = s.toLowerCase(); const b = a.normalize('NFD').replace(/\p{M}/gu, ''); return (FIBERS.find(([, re]) => re.test(a) || re.test(b)) || [''])[0]; };

  // How the yarn is made, which is not the same as what it's made of.
  const KINDS = [['Chenille', /chenill?e|chenilla|velvet|velluto|terciopelo|\bplush/], ['Fuzzy', /faux fur|\bfuzzy|\bfurry|eyelash|peluche|\bbrushed/], ['Bouclé', /boucl[eé]|bucl[eé]/], ['T-shirt', /t-?shirt yarn|trapillo/], ['Cord', /macram[eé]|\bcord(?:ed)?\b|cordón/], ['Roving', /\broving|single[- ]ply|\b1[- ]ply/], ['Tweed', /tweed/], ['Glitter', /glitter|sparkl|sequin|lurex|lentejuela/]];
  const kind = (s) => (KINDS.find(([, re]) => re.test(String(s).toLowerCase())) || [''])[0];
  // Hook or needle sizes in mm. Spanish labels often write just "Gancho #3"; in English a bare number could be a US size, so that is left alone.
  function tool(s) {
    // In "US 8 / 5 mm" the first number is a US size, not the start of a range.
    const pairs = (list) => [...new Set(list.map((m) => [m[1], m[2]].filter(Boolean).map((x) => amount(x))).map((x) => (x[0] > x[1] ? [x[1]] : x)).filter((x) => x.every((n) => n >= 1 && n <= 25)).map((x) => x.join('–')))].slice(0, 2).join(' or ');
    return pairs([...String(s).matchAll(/(?<![\d.,])(\d{1,2}(?:[.,]\d{1,2})?)(?:\s*mm)?(?:\s*[-–/]\s*(\d{1,2}(?:[.,]\d{1,2})?))?\s*mm\b/gi)])
      || pairs([...String(s).matchAll(/(?:ganchos?|agujas?|ganchillo)[^\n\d]{0,12}(\d{1,2}(?:[.,]\d{1,2})?)(?:\s*(?:[-–]|a)\s*#?(\d{1,2}(?:[.,]\d{1,2})?))?(?!\d|\s*(?:cm|g|m|%))/gi)]);
  }

  const BRANDS = ['Estambres Karina', 'Lion Brand', 'Red Heart', 'Loops & Threads', 'Big Twist', 'Lily Sugar’n Cream', 'Sugar’n Cream', 'Bernat', 'Caron', 'Patons', 'Premier', 'Knit Picks', 'WeCrochet', 'Berroco', 'Cascade Yarns', 'Cascade', 'Malabrigo', 'Madelinetosh', 'Noro', 'Drops', 'Garnstudio', 'Paintbox', 'Stylecraft', 'Scheepjes', 'Rico Design', 'Rico', 'Rowan', 'Sirdar', 'King Cole', 'James C Brett', 'Hayfield', 'West Yorkshire Spinners', 'Debbie Bliss', 'Katia', 'Phildar', 'Bergère de France', 'DMC', 'Anchor', 'Schachenmayr', 'Lana Grossa', 'Lang Yarns', 'Hobbii', 'Yarn and Colors', 'YarnArt', 'Alize', 'Himalaya', 'Gazzal', 'Nako', 'Kartopu', 'We Are Knitters', 'Wool and the Gang', 'Sandnes Garn', 'Omega', 'El Gato', 'Estambres El Gato', 'Hobby Lobby', 'I Love This Yarn', 'Yarn Bee', 'Universal Yarn', 'Plymouth', 'Brown Sheep', 'Manos del Uruguay', 'Aunt Lydia’s', 'Ice Yarns', 'Bendigo'];
  const plain = (s) => s.toLowerCase().replace(/[’'`´]/g, '').replace(/[®™©]/g, '').replace(/\s+/g, ' ').trim();

  // Checked in this order, so "light worsted" isn't taken for worsted.
  const WEIGHTS = [['Jumbo', /\bjumbo\b|\b7\s*[-–:]?\s*jumbo/], ['Super bulky', /\b(?:super|extra) ?(?:bulky|chunky)\b/], ['Bulky', /\b(?:bulky|chunky)\b|\b12[- ]?ply\b/], ['DK', /\bdk\b|\bdouble knit(?:ting)?\b|\blight worsted\b|\b8[- ]?ply\b/], ['Aran', /\baran\b|\bheavy worsted\b|\b10[- ]?ply\b/], ['Worsted', /\bworsted\b/], ['Fingering', /\bfingering\b|\bsock (?:yarn|weight)\b|\bsuper ?fine\b|\b4[- ]?ply\b/], ['Sport', /\bsport(?: ?weight)?\b|\b5[- ]?ply\b|\bbaby weight\b/], ['Lace', /\blace(?: ?weight)?\b|\b[23][- ]?ply\b/]];
  // The number inside the little skein symbol, next to its word.
  const SYMBOL = [['Lace', 0, 'lace'], ['Fingering', 1, 'super fine'], ['Sport', 2, 'fine'], ['DK', 3, 'light'], ['Worsted', 4, 'medium'], ['Bulky', 5, 'bulky'], ['Super bulky', 6, 'super bulky'], ['Jumbo', 7, 'jumbo']];

  // Color words, and the swatch that comes closest.
  const COLOURS = [['Cream', 'cream|ivory|ecru|natural|white|off[- ]white|vanilla|linen|oatmeal|beige|sand|blanco|crema|weiß|weiss|blanc|bianco'], ['Yellow', 'yellow|mustard|lemon|gold|golden|honey|sunshine|butter|amarillo|mostaza|gelb|jaune|giallo'], ['Orange', 'orange|apricot|peach|pumpkin|tangerine|coral|naranja|durazno|arancio'], ['Red', 'red|scarlet|crimson|cherry|burgundy|wine|ruby|poppy|cranberry|rojo|vino|rot|rouge|rosso|bordeaux'], ['Pink', 'pink|rose|fuchsia|magenta|blush|bubblegum|raspberry|rosa'],
    ['Purple', 'purple|lilac|lavender|violet|plum|mauve|aubergine|eggplant|grape|morado|lila|violett|viola'], ['Blue', 'blue|navy|denim|sky|cobalt|indigo|sapphire|azul|marino|blau|bleu|blu|azzurro'], ['Teal', 'teal|turquoise|aqua|petrol|mint|seafoam|turquesa|menta|türkis'], ['Green', 'green|olive|sage|moss|forest|lime|emerald|pistachio|verde|grün|vert'], ['Brown', 'brown|chocolate|coffee|caramel|camel|chestnut|tan|taupe|mocha|cinnamon|café|marrón|braun|brun|marron'], ['Gray', 'gr[ae]y|silver|charcoal|slate|ash|gris|plata|grau|grigio'], ['Black', 'black|negro|schwarz|noir|nero']]
    .map(([name, words]) => [name, new RegExp(`(?<![\\p{L}])(?:${words})(?![\\p{L}])`, 'iu')]);
  const swatch = (s) => { let best = null; for (const [name, re] of COLOURS) { const m = s.match(re); if (m && (!best || m.index >= best.at)) best = { name, at: m.index }; } return best ? best.name : ''; };

  const LOT = '(?:dye\\s*-?lot|colou?r\\s*lot|lot(?:\\s*(?:no|nr|number))?|lote|partida|tint(?:e|ada)|partie|farbpartie|batch(?:\\s*no)?|bain|bagno|verfbad|badnr|parti)';
  const COLOUR = '(?:colou?r(?:\\s*(?:name|no|nr|number|way|code))?|colorway|shade(?:\\s*(?:name|no|number))?|farbe|farb-?nr|couleur|coloris|colore|kleur|farve|renk|col)';
  const JUNK = /:\s*$|\bpeso\b|gramaje|metraje|textur|estambre (?:suave|para)|hecho en|importad|fabricad|lavar a|tejer|composici|contenido|longitud|^colou?rs?\W*$|\b(?:may|vary|between|lots)\b|made in|manufactur|distribut|imported|www\.|https?:|\.com\b|@|©|all rights|please|keep this|retain|enough|sufficient|same (?:dye )?lot|ensure|guarantee|free pattern|scan|gauge|tension|\bsts?\b|stitch|rows?\b|\b10 ?cm\b|4 ?(?:in|inch|")|needles?\b|\bhooks?\b|aiguilles|nadeln|agujas|ganchillo|crochet\b|wash|tumble|iron|bleach|dry clean|lavar|waschen|laver|recycl|oeko|standard|net ?w|weight|yards?|\byds?\b|category|composition|contents?$|fib(?:er|re) content|^contains|customer|address|\bltd\b|\binc\b|gmbh|s\.a\./i;
  const CARE = /\b(?:hand wash|machine wash|wash(?:able)?|tumble dry|do not (?:bleach|iron|tumble|wring)|dry flat|lay flat|dry clean|cool iron)\b/i;

  const amount = (s) => Number(/^\d{1,3}[.,]\d{3}$/.test(s) ? s.replace(/[.,]/, '') : s.replace(',', '.'));
  function measure(t, unit, low, high) {
    for (const m of t.matchAll(new RegExp(`(?<![\\d.,])(\\d+(?:[.,]\\d+)?)\\s*(?:${unit})(?![\\p{L}\\d²])`, 'giu'))) { const n = amount(m[1]); if (n >= low && n <= high) return n; }
    return 0;
  }
  // The value after a word like "Color:", on the same line or on the next.
  function after(lines, word, good) {
    const re = new RegExp(`(?<![\\p{L}])${word}(?![\\p{L}])[\\s:.#°º=–-]*(.*)$`, 'iu');
    // "Color / Couleur / Color": the same heading again in other languages.
    const again = new RegExp(`^(?:[\\s/|:.#°º=–-]*(?:${COLOUR}|${LOT}|(?:de|di|du|of) (?:teinture|te[ñn]ido|tintura|color))(?![\\p{L}]))+[\\s/|:.#°º=–-]*`, 'iu');
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(re);
      if (!m) continue;
      const rest = m[1].replace(word === COLOUR ? new RegExp(`(?<![\\p{L}])${LOT}(?![\\p{L}]).*$`, 'iu') : /$^/, '').replace(again, '');
      const v = good(rest);
      if (v) return { v, at: i };
      if (!rest.trim() && lines[i + 1]) { const next = good(lines[i + 1]); if (next) return { v: next, at: i, also: i + 1 }; }
    }
    return null;
  }

  function read(input) {
    const lines = String(input).replace(/\u00a0/g, ' ').replace(/\d[\doO]*(?=\s?%)/g, (x) => x.replace(/o/gi, '0')).replace(/(?<=\d)[oO](?=\d)/g, '0').split(/\r?\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const t = lines.join('\n');
    const out = { name: '', colour: '', swatch: '', lot: '', fiber: '', weight: '', kind: kind(t), tool: tool(t), grams: 0, metres: 0, notes: '' };
    const used = new Set();

    out.grams = measure(t, 'g|gr|grs|grams?|gramm|gramos|grammes?', 5, 2000) || Math.round(measure(t, 'oz|ounces?|onzas?', 0.2, 70) * 28.35);
    out.metres = measure(t, 'm|mt|mts|mtr|met(?:er|re)s?|metros|mètres|metri', 10, 5000) || Math.round(measure(t, 'yd|yds|yards?|yardas', 10, 5500) * 0.9144);

    // The same fibers come back in every language: stop once they add up to 100.
    const mix = (re, pct, word) => { const got = new Map(); let sum = 0; for (const m of t.matchAll(re)) { const f = fiberOf(m[word]); const n = Number(m[pct]); if (!f || got.has(f) || n < 1 || sum + n > 100) continue; got.set(f, n); sum += n; } return { got, sum }; };
    const a = mix(/(\d{1,3})\s?%\s*([^\d%\n,;/|]{3,40})/g, 1, 2);
    const b = mix(/([^\d%\n,;/|]{3,40}?)[\s:]*(\d{1,3})\s?%/g, 2, 1);
    const fibers = b.sum === 100 && a.sum !== 100 ? b : a;
    out.fiber = [...fibers.got].sort((x, y) => y[1] - x[1]).map(([f, n]) => `${n}% ${f.toLowerCase()}`).join(', ');

    if (!out.fiber) {
      // "75/25 Merino/Nylon", or no amounts at all.
      const m = t.match(/(?<!\d)(\d{2})\/(\d{1,2})(?:\/(\d{1,2}))?(?![\d%]) ?([^\n]{4,60})/);
      const parts = m ? m[4].split(/[/,&+]| and /).map(fiberOf).filter(Boolean) : [];
      const sums = m ? [m[1], m[2], m[3]].filter(Boolean).map(Number) : [];
      if (parts.length && parts.length === sums.length && sums.reduce((x, n) => x + n, 0) === 100) out.fiber = parts.map((f, i) => `${sums[i]}% ${f.toLowerCase()}`).join(', ');
      else out.fiber = fiberOf(t);
    }

    const low = t.toLowerCase();
    const named = WEIGHTS.find(([, re]) => re.test(low));
    const sign = SYMBOL.slice().reverse().find(([, n, w]) => new RegExp(`(?<![\\d.,])${n}\\s*[-–:(]?\\s*${w}\\b(?! ?(?:heat|iron))|\\b${w}\\s*[-–:(]?\\s*${n}(?![\\d.,%]| ?(?:mm|cm|g|m|oz))`).test(low));
    out.weight = sign ? sign[0] : named ? named[0] : '';

    // "COLOR   DYE LOT" with both values underneath.
    const both = lines.findIndex((l) => new RegExp(`^${COLOUR}[\\s/|:.]+${LOT}[\\s:.]*$`, 'iu').test(l));
    const pair = both >= 0 && lines[both + 1] && lines[both + 1].match(/^(.+?)[\s/|]+([A-Z]?\d[\w-]*)$/i);
    if (pair) { out.colour = pair[1].trim(); out.lot = pair[2]; used.add(both).add(both + 1); }

    const code = (s) => { const m = s.match(/^[A-Z]{0,3}[-/]?\d[\w-]{0,11}(?: \d{2,6}$)?/i); return m ? m[0].replace(/-$/, '') : ''; };
    if (!out.lot) { const r = after(lines, LOT, code); if (r) { out.lot = r.v; used.add(r.at); if (r.also) used.add(r.also); } }
    if (!out.colour) {
      const shade = (s) => {
        const v = s.replace(new RegExp(`(?<![\\p{L}])${LOT}(?![\\p{L}]).*$`, 'iu'), '').replace(new RegExp(`^(?:${COLOUR}[\\s/|:.]*)+`, 'iu'), '').replace(/[\s,;:/|–-]+$/, '').trim();
        return v && v.length <= 40 && /[\p{L}\d]/u.test(v) && !/^(?:s|fast|fastness|may|can|and|is|are|from|the)\b/i.test(v) && !JUNK.test(v) ? v : '';
      };
      const r = after(lines, COLOUR, shade);
      if (r) {
        out.colour = r.v; used.add(r.at); if (r.also) used.add(r.also);
        // A number on its own often has the name right below it.
        const next = (r.also || r.at) + 1;
        if (/^[\d\s-]+$/.test(r.v) && lines[next] && lines[next].length < 30 && swatch(lines[next]) && !/\d/.test(lines[next])) { out.colour = `${r.v} ${lines[next]}`; used.add(next); }
      }
    }

    // What's left over near the top is usually the brand and the name.
    const branded = (l) => BRANDS.some((x) => plain(l).startsWith(plain(x)));
    const free = (l, i) => (!used.has(i) || branded(l)) && l.length <= 40 && (l.match(/\p{L}/gu) || []).length >= 3 && !/\d\s?%|\d\/\d|\d\s*(?:g|gr|m|oz|yds?|mm)\b/i.test(l) && !JUNK.test(l) && !CARE.test(l) && !new RegExp(`(?<![\\p{L}])${LOT}(?![\\p{L}])`, 'iu').test(l) && !SYMBOL.some(([, , w]) => plain(l) === w) && !WEIGHTS.some(([, re]) => plain(l).replace(re, '').replace(/yarn|weight/g, '').trim() === '');
    // "Catona 50g" is still a name. When everything came out as one long line, its start is the name.
    const trim = (l) => { const s = l.replace(/[®™©]/g, '').replace(/^hand[- ]?dyed by /i, '').replace(/[\s,–-]+\d+(?:[.,]\d+)? ?(?:g|gr|oz|m|yds?)\.?$/i, '').trim(); return s.length > 40 && branded(s) ? s.split(' ').slice(0, 4).filter((x) => !/\d/.test(x)).join(' ') : s; };
    const spare = lines.map((l, i) => ({ l: trim(l), i })).filter(({ l, i }) => free(l, i));
    const brandAt = spare.findIndex(({ l }) => BRANDS.some((x) => new RegExp(`(?<![\\p{L}])${plain(x).replace(/[&]/g, '(?:&|and)')}(?![\\p{L}])`, 'u').test(plain(l))));
    if (!out.colour) {
      const c = spare.findIndex(({ l }, k) => k !== brandAt && k > 0 && l.split(' ').length <= 3 && swatch(l));
      if (c >= 0) { out.colour = spare[c].l; spare.splice(c, 1); }
    }
    const isBrand = (l) => BRANDS.some((x) => plain(x) === plain(l));
    const nice = (s) => (/\p{Ll}/u.test(s) ? s : s.toLowerCase().replace(/(?<![\p{L}’'])\p{L}/gu, (x) => x.toUpperCase()));
    const from = brandAt >= 0 ? spare.findIndex(({ l }) => BRANDS.some((x) => plain(l).includes(plain(x)))) : 0;
    const first = spare[Math.max(0, from)];
    if (first) {
      const whole = brandAt >= 0 && !isBrand(first.l);
      // Large print sometimes comes out in the other order, with the name above the brand.
      const other = whole ? null : spare.find(({ i }) => i > first.i && i <= first.i + 2) || (brandAt >= 0 ? spare.find(({ i }) => i === first.i - 1) : null);
      out.name = nice(first.l) + (other && plain(other.l) !== plain(first.l) ? ` ${nice(other.l)}` : '');
    }
    out.colour = nice(out.colour);
    out.swatch = swatch(out.colour);

    const care = [...new Set(lines.filter((l) => CARE.test(l) && l.length < 120))].slice(0, 4);
    out.notes = care.join('. ');
    return out;
  }
  root.Label = { read, kind, tool, KINDS: ['Regular', ...KINDS.map(([k]) => k), 'Other'] };
})(window);
