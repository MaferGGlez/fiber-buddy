# Fiber Buddy

Keeps track of crochet and knitting projects, patterns and yarn. It's a web app for the phone's Home Screen.
Everything is stored only on the device; the app has no server and sends nothing anywhere.

- **Projects**: yarn, hook or needle sizes, things you need, notes, a photo, and a round counter. A project can combine several patterns, and you can skip the parts you don't need.
- **Round counter**: tap when a round is done. It shows the instructions, how many stitches you should have, and reminders at the right moment. The spider spins a web in the project's yarn color as you go: a finished part is a finished web.
- **Patterns**: reads a PDF, Word (.docx) or text file into parts, rounds and stitch counts. Every round can be edited.
- **Write your own**: log the stitches of each round as you make it. The app writes the instruction from the change in count, you can edit it, and at the end it makes a PDF (or plain text) to keep or share. A project that only counts rounds can switch to this at any time with **Log stitches**, and the rounds already counted can be filled in.
- **Yarn shelf**: brand, color, dye lot, type (chenille, bouclé…), weight, fiber, hook or needle size, skeins. Projects pick from the shelf, and it shows what's still free. When a project is finished it asks how much of each yarn is left, and yarn that is used up leaves the shelf. **Read a label** fills in the form from the words on a yarn label: the phone's camera reads them (Scan Text on an iPhone) and `app/label.js` sorts them, in several languages.

## Getting it on the phone

1. Open https://mafergglez.github.io/fiber-buddy/ in Safari, tap Share, then Add to Home Screen.
2. Always open it from the Home Screen icon. Safari and the icon keep separate data.

## Patterns never go in this repo

Bought patterns belong to their designers. `.gitignore` blocks PDF and Word files. Tests and samples only use patterns written for this app, so don't paste in text from a real one.

## How a pattern is read

`app/reader.js` turns the file into lines (it handles two columns and drops page headers and footers). `app/parser.js` turns lines into parts and rounds.

A stitch count comes from one of three places:

- **given**: the designer wrote it, such as `(18)`.
- **maths**: worked out from the instructions and the round before.
- **sum**: free-form rows, where the stitches that are spelled out are added up. Shown as "About".

When the instructions and the written count disagree, the app says so. Rows a pattern skips (by pointing at a stitch pattern to repeat) are filled in and marked.

It can't read charts, or files whose pages are only pictures. Those can be kept and looked at while counting by hand, or their text can be copied with the phone and pasted in (the original stays attached).

## How a pattern is written

`Parser.suggest` turns two counts into an instruction, such as 12 to 18 into `(1 sc, inc) x 6`. It spreads increases and decreases evenly, so change the wording if you placed them differently. `app/export.js` builds the PDF by hand, with no library. It uses the PDF's built-in fonts, which only have Western letters; the text version keeps everything. The tests read exported PDFs back in to check that nothing changed.

## Files

- `app/ui.js` screens, `app/spider.js` the spider, yarn and web, `app/store.js` saving, `app/demo.js` sample pattern and data
- `app/vendor/` pdf.js 4.10.38 (Apache 2.0) and the Grandstander font 5.2.5 (OFL), with their licenses
- `.github/workflows/pages.yml` publishes `app/` on every push to `main`
- `dev/serve.ps1` runs it on this PC at http://localhost:8127/app/ (add `?demo=1` for sample data)
- `dev/tests.html` runs the tests in the browser, `dev/mascot.html` shows the spider's poses, `dev/icon.html` is the app icon

When you change files in `app/`, raise every `?v=` number in `app/index.html` so phones never mix old and new files.
