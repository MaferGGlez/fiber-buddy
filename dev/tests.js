'use strict';
// Every pattern in here was written for these tests. Never paste in one that somebody sells.
// Browsers stop animation frames in a hidden tab, and pdf.js waits for them to draw a page.
window.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 0);
const P = window.Parser;
const results = [];
function test(name, fn) { try { fn(); results.push([true, name]); } catch (e) { results.push([false, `${name}: ${e.message}`]); } }
function eq(got, want, what = '') { const g = JSON.stringify(got); const w = JSON.stringify(want); if (g !== w) throw new Error(`${what} got ${g}, wanted ${w}`); }
const read = (s) => P.parse(s.split('\n'));
const sum = (t, have = null) => { try { const r = P.run(P.tidy(t), have); return [r.c, r.p]; } catch { return null; } };
const counts = (p) => p.rows.map((r) => r.st);

test('crochet maths', () => {
  eq(sum('6 sc in magic ring'), [0, 6]);
  eq(sum('MR, 6 sc'), [0, 6]);
  eq(sum('Inc in each st around', 6), [6, 12]);
  eq(sum('2 sc in each st around', 6), [6, 12]);
  eq(sum('[Inc] x6'), [6, 12]);
  eq(sum('6 inc'), [6, 12]);
  eq(sum('inc x 6'), [6, 12]);
  eq(sum('(sc, inc) x 6'), [12, 18]);
  eq(sum('(1 sc, 1 inc)×6'), [12, 18]);
  eq(sum('*sc in next 2 st, inc; rep from * around', 18), [18, 24]);
  eq(sum('*3 sc, inc* repeat 6 times'), [24, 30]);
  eq(sum('(sc in next 4 sts, inv dec) 6 times'), [36, 30]);
  eq(sum('sc in each st around', 36), [36, 36]);
  eq(sum('sc around', 36), [36, 36]);
  eq(sum('sc2tog 6 times', 12), null, 'no brackets');
  eq(sum('dec around', 12), [12, 6]);
  eq(sum('2 dec, 5 sc, sl st to first st, ch 1'), [9, 7]);
  eq(sum('5 sc, (dc, tr, dc) in next st, 5 sc'), [11, 13]);
  eq(sum('5 sc, ch 4, skip 4 stitches, 5 sc'), [14, 14]);
  eq(sum('25 sc (in the chains)'), [25, 25]);
});
test('knitting maths', () => {
  eq(sum('Knit', 40), [40, 40]);
  eq(sum('Purl across', 40), [40, 40]);
  eq(sum('*K2, p2; rep from * to end', 40), [40, 40]);
  eq(sum('*K1, P1* to end', 41), null, 'does not divide');
  eq(sum('K1, ssk, k to last 3 sts, k2tog, k1', 40), [40, 38]);
  eq(sum('K2, *yo, k2tog; rep from * to last 2 sts, k2', 20), [20, 20]);
  eq(sum('K1, m1, k to last 1 st, m1, k1', 20), [20, 22]);
  eq(sum('Bind off 5 sts, knit to end', 20), [20, 15]);
});
test('things it cannot add up are left alone', () => eq([sum('crochet along the edge'), sum('sc in each st around'), sum('work as before')], [null, null, null]));
test('counts written many ways', () => {
  const st = (t) => P.given(t).st;
  eq(['(sc, inc) x 6 (18)', 'inc around [12]', '12 sc = 12', 'sc around (36 sts)', '14 sc. (14) [3 rounds total]', '[sc] x7 (7) 2 rounds', '9 sc, ch 3, sk 3 (9 sc + 3 chs)', '22 sc (22) fasten off', 'inc around. 12 sts'].map(st), [18, 12, 12, 36, 14, 7, 12, 22, 12]);
  eq(st('knit to end. 60 (66, 72) sts'), [60, 66, 72]);
  eq([st('(sc, inc) (6) times'), st('5 sc, 10 sc'), st('stop when you have 3 stitches left')], [null, null, null]);
});
test('labels', () => {
  const l = (t) => (P.readLabel(t) || { list: null }).list;
  eq(l('Rnd 1: 6 sc in MR'), [1]);
  eq(l('Row3. sc across'), [3]);
  eq(l('R4-6: sc around'), [4, 5, 6]);
  eq(l('Rnds 12&13: 21 sc'), [12, 13]);
  eq(l('Rounds 7 to 9 – sc'), [7, 8, 9]);
  eq(l('Row 1 - 6 sc in ring'), [1]);
  eq(l('2nd row: purl'), [2]);
  eq(l('Vuelta 2: 6 aum (12)'), [2]);
  eq([l('Rows 1-4 form the pattern.'), l('Row your boat'), l('R2 looks fiddly but is not')], [null, null, null]);
});
const BEAR = `Button the Bear
Materials
- DK weight yarn in honey
- 3 mm crochet hook
- 8mm safety eyes
Abbreviations
sc - single crochet
HEAD
Rnd 1: 6 sc in MR (6)
Rnd 2: inc in each st around (12)
Rnd 3: (sc, inc) x 6 (18)
Rnds 4-6: sc in each st around (18)
Place the eyes between rounds 3 and 4.
Rnd 7: (sc, dec) x 6 (12)

Stuff firmly.
Rnd 8: dec x 6 (6)
Fasten off and close.

ARMS (make 2)
Rnd 1: 5 sc in MR
Rnd 2: inc in each st around
Rnd 3-5: sc in each st
around
Leave a long tail.`;
test('a whole crochet pattern', () => {
  const p = read(BEAR);
  eq(p.parts.map((q) => [q.name, q.make, q.rows.length]), [['Head', 1, 8], ['Arms', 2, 5]]);
  eq(counts(p.parts[0]), [6, 12, 18, 18, 18, 18, 12, 6]);
  eq(counts(p.parts[1]), [5, 10, 10, 10, 10]);
  eq(p.parts[1].rows[4].text, 'sc in each st around');
  eq(p.parts[0].rows[6].before, 'Place the eyes between rounds 3 and 4.');
  eq(p.parts[0].rows[7].before, 'Stuff firmly.');
  eq([p.craft, p.tools, p.weight], ['crochet', [3], 'DK']);
  eq(p.materials, ['DK weight yarn in honey', '3 mm crochet hook', '8mm safety eyes']);
});
test('a wrong count is pointed out', () => {
  const p = read('Body\nRnd 1: 6 sc in MR (6)\nRnd 2: inc x 6 (12)\nRnd 3: (sc, inc) x 6 (19)');
  eq(p.parts[0].rows.map((r) => r.flag || 0), [0, 0, 18]);
});
test('knitting: cast on, repeats and every other row', () => {
  const p = read('Scarf\nCast on 30 sts.\nRow 1 (RS): Knit\nRow 2: Purl\nRepeat rows 1-2 3 more times\nRow 9: *k1, p1; rep from * to end\nRepeat row 9 until it measures 20 cm');
  eq(p.parts[0].rows.length, 10);
  eq(counts(p.parts[0]).slice(0, 9), Array(9).fill(30));
  eq([p.parts[0].rows[7].text, p.parts[0].rows[9].open], ['Purl', true]);
  const q = read('Shawl\nCO 5 sts\nRow 1: k1, yo, k to last 1 st, yo, k1\nRow 2 and all even rows: purl\nRow 3: knit\nRow 5: knit');
  eq(q.parts[0].rows.map((r) => [r.n, r.st]), [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]]);
});
test('rows that point at a stitch pattern', () => {
  const p = read('Stitch pattern\nRow 1: Knit\nRow 2: Purl\n\nSleeve (make 2)\nCast on 20 stitches\nWork 4 rows in garter stitch.\n\nNow work the stitch pattern 3 times.\n\nRow 11: Knit');
  const s = p.parts[1];
  eq([p.parts[0].ref, s.name, s.make, s.rows.length], [true, 'Sleeve', 2, 11]);
  eq(s.rows.slice(4, 7).map((r) => r.text), ['Knit', 'Purl', 'Knit']);
});
test('sections without rounds become steps', () => {
  const p = read('Leaf\nRow 1: 5 sc (5)\nRow 2: 5 sc (5)\n\nFinishing:\nSew the two leaves together and weave in the ends.');
  eq(p.parts.map((q) => [q.name, !!q.rows[0].step]), [['Leaf', false], ['Finishing', true]]);
});
test('suggested instructions always make the count asked for', () => {
  const s = (o) => P.suggest(o);
  eq([s({ now: 6, begin: 'ring' }), s({ prev: 6, now: 12 }), s({ prev: 12, now: 18 }), s({ prev: 18, now: 12 }), s({ prev: 20, now: 23 }), s({ prev: 18, now: 18 })], ['6 sc in MR', 'inc in each st around', '(1 sc, inc) x 6', '(1 sc, dec) x 6', '(5 sc, inc) x 3, 2 sc', 'sc in each st around']);
  eq([s({ prev: 20, now: 20, craft: 'knit', word: 'row' }), s({ prev: 20, now: 18, craft: 'knit' }), s({ now: 20, craft: 'knit' })], ['Knit across', '(k8, k2tog) x 2', '']);
  let tried = 0;
  for (const [craft, list] of [['crochet', ['sc', 'hdc', 'dc', 'tr']], ['knit', ['knit', 'purl', 'rib']]]) {
    for (const stitch of list) for (let prev = 1; prev <= 60; prev++) for (let now = 1; now <= 125; now++) {
      const t = s({ prev, now, craft, stitch });
      if (!t) continue;
      tried += 1;
      eq(sum(t, prev), [prev, now], `${craft} ${prev} to ${now}: ${t}`);
    }
  }
  if (tried < 10000) throw new Error(`only ${tried} tried`);
});
test('a print-friendly copy is not read twice', () => eq(read(`${BEAR}\nEasy Print Version\n${BEAR}`).parts.length, 2));
test('plain numbered rounds', () => eq(counts(read('Ball\n1. 6 sc in MR (6)\n2. inc around (12)\n3. sc around (12)').parts[0]), [6, 12, 12]));
test('bare numbers with ranges, and a part made of several pieces', () => {
  const p = read('Paws 4pcs\nStuff lightly.\n01: MR, 5sc. (5)\n02: 5inc. (10)\n03-05: 10sc. (3 rounds)\n06: 3sc, 2invdec, 3sc. (8)\nFO, hide the tail.\nTail + Back\n01: MR, 4sc. (4)\n02–03: 4sc. (2 rounds)\n04: 1sc on the tail,\n9sc on the back,\n(Pinch the edges so that\nthey meet)\n3sc on the tail. (13)\nKeep going.\n05: 13sc. (13)');
  eq(p.parts.map((q) => [q.name, q.make, counts(q)]), [['Paws', 4, [5, 10, 10, 10, 10, 8]], ['Tail + Back', 1, [4, 4, 4, 13, 13]]]);
  eq([p.parts[0].after, p.parts[1].rows[4].before], ['FO, hide the tail.', 'Keep going.']);
});
test('one unreadable bare round does not lose the rest', () => {
  const p = read('Ball\n01: MR, 6sc. (6)\n02: 6inc. (12)\nO3: l2sc\n04: 12sc. (12)\n05: 6invdec. (6)');
  eq([p.parts.length, counts(p.parts[0]).slice(-2), p.parts[0].rows.map((r) => r.n)], [1, [12, 6], [1, 2, 3, 4, 5]]);
});
test('numbered tips are not rounds', () => eq(read('Tips\n1. Read everything first.\n2. Count each stitch.\n\nBall\nRnd 1: 6 sc in MR (6)').parts.map((q) => [q.name, q.rows.length]), [['Ball', 1]]));
// ---------- yarn labels (made up, in the ways real ones are laid out) ----------
const label = (s, want) => { const got = window.Label.read(s); const part = Object.fromEntries(Object.keys(want).map((k) => [k, got[k]])); eq(part, want); };
test('label: plain American one', () => label('Red Heart\nSunny Days\nMedium 4\n100% Acrylic\nNET WT 7 OZ / 198 g\n364 YDS / 333 m\nCOLOR: 0252 Pumpkin\nDYE LOT: 118B\nMachine wash warm\nKnit 5 mm needles\nCrochet 5.5 mm hook', { name: 'Red Heart Sunny Days', colour: '0252 Pumpkin', swatch: 'Orange', lot: '118B', weight: 'Worsted', fiber: '100% acrylic', grams: 198, metres: 333, kind: '', tool: '5 or 5.5', notes: 'Machine wash warm' }));
test('label: many languages', () => label('DROPS\nPARIS\n100% Cotton\n100% Baumwolle\n100% Coton\n100% Algodón\n50 g = ca. 75 m\nColour/Farbe: 41\nDyelot/Partie: 77812\nNo 5 mm\n10 x 10 cm = 17 sts x 22 rows', { name: 'Drops Paris', colour: '41', lot: '77812', fiber: '100% cotton', grams: 50, metres: 75, tool: '5', notes: '' }));
test('label: Spanish', () => label('Estambres El Gato\nBebé Suave\n80% Acrílico 20% Algodón\nContenido neto 100 g\nLargo 260 metros\nColor: Rosa Pastel\nLote: 4471\nGancho 3.5 mm', { name: 'Estambres El Gato Bebé Suave', colour: 'Rosa Pastel', swatch: 'Pink', lot: '4471', tool: '3.5', fiber: '80% acrylic, 20% cotton', grams: 100, metres: 260 }));
test('label: headings with the values below', () => label('Moonfield Yarns\nCloud Merino\n75% Superwash Merino Wool, 25% Nylon\nCOLOR DYE LOT\nDeep Teal 90417\n3.5oz / 437 yards\nFingering', { name: 'Moonfield Yarns Cloud Merino', colour: 'Deep Teal', swatch: 'Teal', lot: '90417', weight: 'Fingering', fiber: '75% merino wool, 25% nylon', grams: 99, metres: 400 }));
test('label: values on their own lines', () => label('Caron\nBig Cakes\nColor\n26013\nMustard\nLot No.\nK2207\nWool 30%\nAcrylic 70%\n5 Bulky\n1,000 m\n300g', { name: 'Caron Big Cakes', colour: '26013 Mustard', swatch: 'Yellow', lot: 'K2207', weight: 'Bulky', fiber: '70% acrylic, 30% wool', grams: 300, metres: 1000 }));
test('label: light worsted is DK, and warnings are not values', () => label('Hollow Tree\nLight Worsted\nColors may vary between dye lots\nPlease buy enough of the same dye lot\nMedium heat iron\nOlive Green\n120 m\n50 g', { name: 'Hollow Tree', colour: 'Olive Green', swatch: 'Green', lot: '', weight: 'DK', grams: 50, metres: 120 }));
test('label: headings repeated in other languages', () => label('Bernat\nCozy Loop\n10.5 oz / 300 g\n220 yds / 201 m\n1OO% Polyester\nColor/Couleur/Color\nVintage White\nDye Lot/Bain de teinture\n203 118', { name: 'Bernat Cozy Loop', colour: 'Vintage White', swatch: 'Cream', lot: '203 118', fiber: '100% polyester', grams: 300, metres: 201 }));
test('label: color and lot on one line, weight after the name', () => { label('YarnArt\nVelvet\n100 gr 120 mt\nCol. 741   Lot 2213', { name: 'YarnArt Velvet', colour: '741', lot: '2213', grams: 100, metres: 120 }); label('Scheepjes Sunbeam 50g\n100% mercerised cotton\n125m - 50g\n208 Yellow Gold\nBatch 19311', { name: 'Scheepjes Sunbeam', colour: '208 Yellow Gold', swatch: 'Yellow', lot: '19311', fiber: '100% cotton' }); });
test('label: hand dyed with a 75/25 blend', () => label('Hand dyed by Mossy Creek Fibers\nSock Yarn\n75/25 SW Merino/Nylon\n463 yards\n100 grams\nColorway: Midnight Fern', { name: 'Mossy Creek Fibers', colour: 'Midnight Fern', fiber: '75% merino wool, 25% nylon', weight: 'Fingering', grams: 100, metres: 423 }));
test('label: all on one line', () => label('Paintbox Yarns Cotton DK Red 414 Lot 88 50g 125m 100% Cotton 4mm', { name: 'Paintbox Yarns Cotton DK', lot: '88', fiber: '100% cotton', weight: 'DK', grams: 50, metres: 125 }));
test('label: chenille with a bare Spanish hook number', () => label('Nube Chica\nEstambre suave con textura chenille / Soft yarn with chenille texture\nPeso por bola (Ball weight): 40 GR / 1.41 OZ\nLongitud (Yarn length): 48 M / 52.5 YD\nComposición (Composition): 100% Poliéster / 100% Polyester\nTejer con: Gancho #4, agujas #4 / Hook #4, Needles #4', { name: 'Nube Chica', kind: 'Chenille', tool: '4', fiber: '100% polyester', grams: 40, metres: 48 }));
test('label: only in Spanish', () => {
  label('Nube Chica\nTextura chenille\nPeso: 40 GR\nLongitud: 48 M\nComposición: 100% Poliéster\nGancho #4\nColor: Rosa\nLote: 221\nHecho en China', { name: 'Nube Chica', colour: 'Rosa', swatch: 'Pink', lot: '221', kind: 'Chenille', tool: '4', fiber: '100% polyester', grams: 40, metres: 48 });
  eq(['Poliéster', 'POLIESTER', 'Acrílico', 'ACRILICO', 'Algodón', 'Algodon', 'Lana', 'Poliamida', 'Nailon', 'Viscosa', 'Bambú', 'Lino', 'Seda', 'Alpaca', 'Elastano'].map((x) => window.Label.read(`100% ${x}`).fiber), ['polyester', 'polyester', 'acrylic', 'acrylic', 'cotton', 'cotton', 'wool', 'nylon', 'nylon', 'viscose', 'bamboo', 'linen', 'silk', 'alpaca', 'elastane'].map((x) => `100% ${x}`));
  eq(window.Label.read('60% Algodón 40% Poliéster').fiber, '60% cotton, 40% polyester');
});
test('label: hook sizes', () => eq(['Gancho 3 a 4', 'Agujas: 3,5 - 4', 'Hook #3', 'US 8 / 5 mm', 'Aguja 10 cm', 'Hook or needles: 3 mm', '10 x 10 cm'].map(window.Label.tool), ['3–4', '3.5–4', '', '5', '', '3', '']));
test('label: nothing useful', () => label('', { name: '', colour: '', lot: '', weight: '', fiber: '', grams: 0, metres: 0, notes: '' }));
test('nothing to find', () => eq(read('Hello\nThis is a chart-only pattern.').parts, []));

// Write a pattern, make the PDF, then read it back in the way an uploaded one is read.
const row = (n, st, text, before = '') => ({ n, st, text, before });
const flat = (p) => p.parts.map((q) => [q.name, q.make, q.rows.map((r) => [r.n, r.text.replace(/ \(\d+\)$/, ''), r.st, r.before || ''])]);
const FROG = { title: 'Test Frog', craft: 'crochet', materials: ['3.5 mm crochet hook', 'Stuffing'], parts: [
  { name: 'Head', make: 1, after: 'Fasten off.', rows: [row(1, 6, '6 sc in MR'), row(2, 12, 'inc in each st around'), row(3, 18, '(1 sc, inc) x 6'), row(4, 18, 'sc in each st around'), row(5, 18, 'sc in each st around'), row(6, 12, '(1 sc, dec) x 6', 'Add the eyes.')] },
  { name: 'Legs', make: 2, after: '', rows: [row(1, 5, '5 sc in MR'), row(2, 10, 'inc in each st around'), row(3, 10, 'sc in each st around')] }] };
const SCARF = { title: 'Test Scarf', craft: 'knit', materials: ['4 mm needles'], parts: [{ name: 'Scarf', make: 1, word: 'row', start: 20, after: 'Bind off.', rows: [row(1, 20, 'Knit across', 'Cast on 20 stitches.'), ...Array.from({ length: 119 }, (_, i) => row(i + 2, 20, i % 2 ? 'Knit across' : 'Purl across'))] }] };
async function later(name, fn) { try { await fn(); results.push([true, name]); } catch (e) { results.push([false, `${name}: ${e.message}`]); } }
async function back(t, extra) { const pdf = await window.Exporter.pdf(t, extra); const got = await window.Reader.read(new File([pdf.blob], 'x.pdf')); return { pdf, p: P.parse(got.lines), title: got.title }; }
(async () => {
  await later('an exported pattern reads back the same', async () => {
    const { p, title } = await back(FROG, { by: 'Tester', notes: 'Sew the legs on.' });
    eq(flat(p), flat(FROG)); eq([title, p.craft, p.tools], ['Test Frog', 'crochet', [3.5]]);
  });
  await later('a long knitted one runs over several pages', async () => {
    const { pdf, p } = await back(SCARF, {});
    if (pdf.pages < 3) throw new Error(`only ${pdf.pages} pages`);
    eq(flat(p), flat(SCARF));
  });
  await later('the words can be seen on the first page', async () => {
    const pdf = await window.Exporter.pdf(FROG, {});
    const doc = await window.Reader.openPdf(pdf.blob);
    const c = await window.Reader.drawPage(doc, 1, 600);
    const top = Math.ceil(c.height * 0.26); // below the coloured band
    const d = c.getContext('2d').getImageData(0, top, c.width, Math.floor(c.height * 0.9) - top).data;
    let dark = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 250) dark += 1;
    if (dark < 1000) throw new Error(`only ${dark} dark dots`);
  });
  await later('letters it cannot print are reported', async () => {
    eq([(await window.Exporter.pdf({ ...FROG, title: 'Niño’s café – “été” 🐸' }, {})).lost, (await window.Exporter.pdf(FROG, { notes: 'かえる' })).lost, (await window.Exporter.pdf(FROG, { notes: 'Fun 🐸 (a \\ b)' })).lost], [false, true, false]);
  });
  finish();
})();
function finish() {

const bad = results.filter((r) => !r[0]);
document.getElementById('summary').textContent = bad.length ? `${bad.length} of ${results.length} failed` : `All ${results.length} passed`;
for (const [ok, name] of results) { const li = document.createElement('li'); li.textContent = `${ok ? '✓' : '✗'} ${name}`; if (!ok) li.className = 'fail'; document.getElementById('results').append(li); }
}
