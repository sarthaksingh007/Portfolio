# src/scene

The one three.js scene of the page: a sample of the real paragraph embeddings of Nyaya
Search, drawn as a point cloud on the fixed canvas behind everything
(`<canvas id="scene">` in `src/layouts/Base.astro`). One `Points` object for every state of
the cloud and one `LineSegments` object for all lines: one to three draw calls a frame.

## Files

| File | What it does |
| --- | --- |
| `boot.ts` | Decides whether the scene runs, then loads `scene.ts` and the data after the page has loaded and painted. Called from `src/scripts/main.ts`. |
| `mode.ts` | `off` (no WebGL2, Save-Data, `prefers-reduced-data`), `still` (`prefers-reduced-motion`: no idle turn, no fly animations), `live`. Also the small-device test. |
| `cloud.ts` | Reads `public/data/nyaya-cloud.bin`, turns the cloud's widest face to the camera, picks the points to draw, lays out the stacks and the lattice. |
| `scene.ts` | Renderer, camera, docking, pipeline steps, question focus, tags, tooltip, pointer, render loop. |
| `shaders.ts` | GLSL for the points (all layouts and states) and the lines. |
| `palette.ts` | Topic colours, shared with the legend in `Instrument.astro`. |
| `anim.ts` | `Tween`: a number that moves to a target over a set time. |

## How it hooks into the page

- **Anchors.** The cloud docks into elements marked `data-scene-anchor`: `hero`
  (`Hero.astro`), `instrument` (`Instrument.astro`, with `data-scene-stage` inside it for
  the exact box) and `strip` (`Warehouse.astro`). Each frame the scene reads the anchor's
  rectangle and shifts the lens (`camera.setViewOffset`) so the cloud stays attached while
  the page scrolls. The anchor that fills most of the screen owns the cloud; with none in
  view it becomes a dim backdrop.
- **Hero anchor.** Three CSS variables on it steer the scene: `--cloud` (brightness), `--fit`
  (size against the smaller side of the box) and `--clip` (1: draw nothing outside the box).
  On wide screens the anchor is the free right side of the hero. On one-column screens it
  is a band of its own under the buttons, clipped, with the cloud at full strength.
- **Small map.** While a question is in focus (steps 04 and 05) the scene draws the whole
  cloud a second time, small and at its resting angle, into `[data-map]` in the window, and
  moves `[data-map-mark]` to where the question landed. That is the third draw call.
- **State.** `html[data-gl]` is `loading`, `live` or `off`. CSS shows the still image
  (`public/poster/`) and hides the live-only controls unless it is `live`.
- **Controls.** `src/scripts/instrument.ts` owns the buttons of the embedding window and
  exports `ui` (question, pipeline step, isolated topic). The scene only reads it. The Ask
  panel's radio group stays the single record of the chosen question; choosing one anywhere
  fires `nyaya:question` on `window` with `{ id, source }`.
- **Captions.** Elements with `data-drawn-count` get the number of points really drawn
  (phones draw about 12,000). The hero caption is shown by CSS: when the scene is live, and
  on one-column screens also next to the still image.

## Data

`public/data/nyaya-cloud.bin` + `nyaya-cloud.json` (25,498 points: position, topic cluster,
year, judgment; plus, per recorded question, its own position, its 40 nearest paragraphs and
its cited paragraphs) and `nyaya-titles.json` (judgment titles, fetched on the first hover
only). They are exports from the Nyaya Search index; replace all three together. The JSON
is also read at build time (`src/lib/cloud.ts`) for the captions and the legend.

## Still images and the share image

`npm run build && npm run poster && npm run og && npm run build` re-renders, from the
scene itself in headless Chrome:

- `public/poster/embedding-wide.webp`, `embedding-tall.webp`: the embedding window before
  the scene loads and when it cannot run;
- `public/poster/hero-band.webp`: the band of the first screen on one-column layouts, used
  only without scripts, without WebGL2 or with data saver;
- `public/og.png`: the share image (`scripts/og.html` is its layout).

Do this after changing the data, the colours or the resting view. `scripts/browser.mjs`
says how Chrome is found (`CHROME=...`) and how to use the real GPU (`CHROME_GPU=1`).

## Measuring

`window.__nyayaScene.stats()` returns the draw calls, points and lines of the last frame
(`renderer.info`, both passes together), the number of frames drawn and the current dock. `?full` in the address
draws every point on small devices too.
