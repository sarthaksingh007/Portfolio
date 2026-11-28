# Portfolio

Single-page portfolio. Static HTML built with [Astro](https://astro.build), plain CSS and a
few lines of TypeScript. No UI framework.

## Run it

Needs Node 24.

```bash
npm install
npm run dev        # http://localhost:4321, live reload
npm run build      # writes dist/
npm run preview    # serves dist/ on http://localhost:4321
npm run check      # type check
npm run poster     # re-render the still images of the point cloud (after a build; see src/scene/README.md)
npm run og         # re-render the share image public/og.png with the point cloud (after a build)
```

## Change the content

| What | Where |
| --- | --- |
| All text, numbers and links | `src/data/site.ts` |
| Recorded Nyaya Search answers | `src/data/nyaya-demo.json` |
| Point cloud of the embedding window | `public/data/nyaya-cloud.bin`, `nyaya-cloud.json`, `nyaya-titles.json` (exports from Nyaya Search) |
| Still images of the point cloud | `public/poster/*.webp`, made by `npm run poster` |
| Resume PDF | `public/Sarthak_Singh_Resume.pdf` |
| Share image | `scripts/og.html` (layout and text), then `npm run build && npm run og` writes `public/og.png` |

Every number on the page comes from the resume; keep `src/data/site.ts` in sync with it.
The only exception is the embedding window, whose counts are read from
`public/data/nyaya-cloud.json` at build time.

## Layout

```
src/
  data/        site.ts (content), nyaya-demo.json (recorded answers)
  components/  one .astro file per section
  layouts/     Base.astro: head, fonts, the background canvas
  lib/         build-time helpers (figure notation, answer markup, case titles)
  scripts/     main.ts: menu, counters, query race, question panel
               instrument.ts: controls of the embedding window
  styles/      global.css: tokens and shared pieces
  scene/       the three.js point cloud behind the page (see its README)
scripts/       poster.mjs (still images of the point cloud), og.mjs + og.html (share image),
               browser.mjs (headless Chrome, shared by both)
public/        favicon, share image, resume, data/ and poster/ for the scene
vercel.json    tells Vercel to build with Astro and serve dist/
```
