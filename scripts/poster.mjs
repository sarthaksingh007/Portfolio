// Renders the still images of the point cloud that the page shows before the scene
// loads and whenever it cannot run. They are screenshots of the real scene, taken from
// the built site in headless Chrome.
//
//   npm run build && npm run poster && npm run build
//
// (the first build is what gets photographed, the second one ships the new images)
//
// Writes into public/poster/:
//   embedding-wide.webp  the embedding window on wide screens
//   embedding-tall.webp  the embedding window on phones
//   hero-band.webp       the band under the buttons of the first screen on phones and tablets
//
// See browser.mjs for how Chrome is found and started.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { dist, openBrowser, openScene, requireBuild, root, serve, settle, sleep } from './browser.mjs';

const outDir = join(root, 'public', 'poster');
const PHONE = { width: 412, height: 915, scale: 2, mobile: true };

const variants = [
  { file: 'embedding-wide.webp', anchor: 'instrument', maxKB: 60, width: 1440, height: 900, scale: 1, mobile: false },
  { file: 'embedding-tall.webp', anchor: 'instrument', maxKB: 60, ...PHONE },
  { file: 'hero-band.webp', anchor: 'hero', maxKB: 32, ...PHONE },
];

// Only the canvas behind the page is photographed: everything inside the window is hidden.
// The phone layout of the still image keeps the cloud in the upper part of the window, above
// the read-out (same numbers as in Instrument.astro).
const CAPTURE_CSS = `
  .inst__window > * { visibility: hidden !important; }
  .inst__window, .inst__window::before { border-color: transparent !important; background: none !important; }
  body::before { opacity: 0 !important; transition: none !important; }
  @media (max-width: 860px) { .inst__stage { top: 52px !important; bottom: 214px !important; } }
`;

requireBuild();
const server = await serve(dist);
const url = `http://127.0.0.1:${server.address().port}/`;
let page = null;
let failed = false;
try {
  mkdirSync(outDir, { recursive: true });
  page = await openBrowser();
  for (const v of variants) {
    await openScene(page, url, v);
    const clip = await page.evaluate(`(async () => {
      const style = document.createElement('style');
      style.textContent = ${JSON.stringify(CAPTURE_CSS)};
      document.head.append(style);
      const box = document.querySelector('[data-scene-anchor="${v.anchor}"]');
      const top = box.getBoundingClientRect().top + scrollY;
      scrollTo(0, Math.max(0, top - (innerHeight - box.offsetHeight) / 2));
      await new Promise((done) => setTimeout(done, 1200));
      const r = box.getBoundingClientRect();
      const edge = ${v.anchor === 'instrument' ? 1 : 0};
      // Clip rectangles are in page coordinates.
      return { x: r.left + scrollX + edge, y: r.top + scrollY + edge, width: r.width - 2 * edge, height: r.height - 2 * edge, scale: 1 };
    })()`);
    await settle(page, v.anchor, clip);
    let bytes = null;
    let quality = 72;
    for (; quality >= 24; quality -= 6) {
      const shot = await page.send('Page.captureScreenshot', { format: 'webp', quality, clip });
      bytes = Buffer.from(shot.data, 'base64');
      if (bytes.length <= v.maxKB * 1024) break;
    }
    const size = `${Math.round(clip.width * v.scale)} x ${Math.round(clip.height * v.scale)}`;
    const note = bytes.length > v.maxKB * 1024 ? `  (over the ${v.maxKB} KB target)` : '';
    console.log(`${v.file}: ${size}, quality ${Math.max(quality, 24)}, ${(bytes.length / 1024).toFixed(1)} KB${note}`);
    writeFileSync(join(outDir, v.file), bytes);
  }
} catch (error) {
  failed = true;
  console.error(String(error?.message ?? error));
} finally {
  await page?.close();
  server.close();
  await sleep(100);
}
process.exit(failed ? 1 : 0);
