// A small original pattern to try things with, and sample data for ?demo=1.
(function (root) {
  'use strict';
  const MUSHROOM = `Pip the Mushroom
Materials
- DK yarn in red and cream
- 3 mm crochet hook
- 6 mm safety eyes
- Stuffing
- Yarn needle

CAP
Rnd 1: 6 sc in MR (6)
Rnd 2: inc in each st around (12)
Rnd 3: (sc, inc) x 6 (18)
Rnd 4: (2 sc, inc) x 6 (24)
Rnd 5: (3 sc, inc) x 6 (30)
Rnds 6-9: sc in each st around (30)
Rnd 10: (3 sc, dec) x 6 (24)
Fasten off and leave a long tail for sewing.

STEM
Rnd 1: 6 sc in MR (6)
Rnd 2: inc in each st around (12)
Rnd 3: (sc, inc) x 6 (18)
Rnds 4-7: sc in each st around (18)
Put the eyes between rounds 5 and 6, about 4 stitches apart.
Rnd 8: (sc, dec) x 6 (12)
Rnds 9-10: sc in each st around (12)
Fasten off and stuff firmly.

SPOTS (make 3)
Rnd 1: 6 sc in MR (6)
Fasten off and leave a tail for sewing.

FINISHING
Stuff the cap and sew it onto the stem. Sew the spots around the cap and weave in the ends.`;
  const SCARF = `Rainy Day Scarf
Materials
- Worsted yarn in teal
- 5 mm needles
SCARF
Cast on 32 stitches.
Row 1 (RS): *k2, p2; rep from * to end
Row 2: *k2, p2; rep from * to end
Repeat rows 1-2 5 more times
Row 13: Knit
Row 14: Purl
Repeat rows 13-14 40 more times
Bind off loosely.`;
  const make = (text, title) => { const p = root.Parser.parse(text.split('\n')); return root.Store.cleanPattern({ ...p, title }); };
  root.Demo = {
    sample: () => make(MUSHROOM, 'Pip the Mushroom'),
    fill() {
      const S = root.Store;
      const d = S.data;
      const y = (name, colour, hex, weight, fiber, lot, skeins, grams, metres) => { const v = S.cleanYarn({ name, colour, hex, weight, fiber, lot, skeins, grams, metres }); d.yarns.push(v); return v; };
      const red = y('Corner Shop Cotton', 'Poppy', '#ea5548', 'DK', 'Cotton', '4471', 3, 50, 125);
      const cream = y('Corner Shop Cotton', 'Oat milk', '#f6ead6', 'DK', 'Cotton', '4402', 4, 50, 125);
      const teal = y('Harbour Wool', 'Rainy teal', '#2f8f93', 'Worsted', 'Merino', 'B12', 5, 100, 200);
      y('Cloud Chenille', 'Bubblegum', '#f79ac0', 'Bulky', 'Polyester', '', 2, 100, 120);
      const gold = y('Harbour Wool', 'Honey', '#f4b740', 'Worsted', 'Merino', 'B09', 2, 100, 200);
      y('Sock Drawer', 'Midnight', '#2d2f55', 'Fingering', 'Wool, nylon', '208', 1, 100, 420);
      const m = S.cleanPattern({ ...this.sample() });
      const s = make(SCARF, 'Rainy Day Scarf');
      d.patterns.push(m, s);
      const now = Date.now();
      d.projects.push(
        S.cleanProject({ name: 'Pip the Mushroom', theme: 'lilac', pattern: m.id, yarns: [{ id: red.id, use: 1 }, { id: cream.id, use: 1 }], tools: [3], materials: m.materials.map((text, i) => ({ text, done: i < 3 })), at: { [m.parts[0].id]: 6 }, part: m.parts[0].id, touched: now }),
        S.cleanProject({ name: 'Scarf for Grandma', craft: 'knit', theme: 'mint', pattern: s.id, yarns: [{ id: teal.id, use: 3 }], tools: [5], at: { [s.parts[0].id]: 41 }, part: s.parts[0].id, touched: now - 1e7 }),
        S.cleanProject({ name: 'Honey coasters', theme: 'butter', yarns: [{ id: gold.id, use: 1 }], tools: [4], free: { n: 4, goal: 8, st: 0 }, touched: now - 5e7 }),
        S.cleanProject({ name: 'Baby bunny', theme: 'pink', status: 'planned', touched: now - 9e7 }));
    },
  };
})(window);
