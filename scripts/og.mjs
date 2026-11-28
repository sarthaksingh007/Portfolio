// Makes public/og.png (1200 x 630), the image shown when the site is shared: the layout
// in scripts/og.html with a photograph of the real point cloud next to the name.
//
//   npm run build && npm run og
//
// The cloud is photographed from the built site (the hero of the wide layout, where
// nothing covers it), placed into og.html, and the whole card is photographed again.
// The PNG is then reduced to a colour palette to keep it small; that step uses sharp,
// which Astro installs. Without sharp the unreduced PNG is written.
//
// See browser.mjs for how Chrome is found and started.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { dist, openBrowser, openScene, requireBuild, root, serve, settle, sleep } from './browser.mjs';

const WIDTH = 1200;
const HEIGHT = 630;
const MAX_KB = 300;
const out = join(root, 'public', 'og.png');

// Only the canvas is left visible for the photograph of the cloud.
const CLOUD_ONLY_CSS = `
  body > :not(#scene), body > :not(#scene) * { visibility: hidden !important; }
  body::before { opacity: 0 !important; transition: none !important; }
`;

requireBuild();
const meta = JSON.parse(readFileSync(join(root, 'public', 'data', 'nyaya-cloud.json'), 'utf8'));
const count = `${meta.count.toLocaleString('en-US')} of ${meta.total_embedded.toLocaleString('en-US')}`;

const server = await serve(dist);
const url = `http://127.0.0.1:${server.address().port}/`;
let page = null;
let failed = false;
try {
  page = await openBrowser();

  // 1. The cloud alone, at twice the size it has on the card.
  await openScene(page, url, { width: 1440, height: 900, scale: 2, mobile: false });
  const clip = await page.evaluate(`(async () => {
    const style = document.createElement('style');
    style.textContent = ${JSON.stringify(CLOUD_ONLY_CSS)};
    document.head.append(style);
    scrollTo(0, 0);
    await new Promise((done) => setTimeout(done, 1200));
    const r = document.querySelector('[data-scene-anchor="hero"]').getBoundingClientRect();
    return { x: r.left, y: Math.max(0, r.top), width: r.width, height: r.bottom - Math.max(0, r.top), scale: 1 };
  })()`);
  await settle(page, 'hero', clip);
  const cloud = await page.send('Page.captureScreenshot', { format: 'png', clip });

  // 2. The card.
  await page.send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
  await page.send('Page.navigate', { url: pathToFileURL(join(root, 'scripts', 'og.html')).href });
  await sleep(600);
  await page.evaluate(`(async () => {
    document.getElementById('cloud-count').textContent = ${JSON.stringify(count)};
    const img = document.getElementById('cloud');
    img.src = 'data:image/png;base64,${cloud.data}';
    await img.decode();
    await document.fonts.ready;
    await new Promise((done) => setTimeout(done, 300));
  })()`);
  const card = await page.send('Page.captureScreenshot', {
    format: 'png',
    clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT, scale: 1 },
  });
  let png = Buffer.from(card.data, 'base64');

  // 3. Fewer colours, same picture: thousands of soft points do not compress well otherwise.
  try {
    const { default: sharp } = await import('sharp');
    for (const colours of [256, 160, 96, 64]) {
      const reduced = await sharp(png).png({ palette: true, colours, dither: 0.5, effort: 10 }).toBuffer();
      if (reduced.length < png.length) png = reduced;
      if (png.length <= MAX_KB * 1024) break;
    }
    const info = await sharp(png).metadata();
    if (info.width !== WIDTH || info.height !== HEIGHT) throw new Error(`the card came out ${info.width} x ${info.height}`);
  } catch (error) {
    if (String(error?.message).includes('came out')) throw error;
    console.warn('sharp is not available: writing the PNG as Chrome made it.');
  }

  writeFileSync(out, png);
  const note = png.length > MAX_KB * 1024 ? `  (over the ${MAX_KB} KB target)` : '';
  console.log(`og.png: ${WIDTH} x ${HEIGHT}, ${(png.length / 1024).toFixed(1)} KB${note}`);
} catch (error) {
  failed = true;
  console.error(String(error?.message ?? error));
} finally {
  await page?.close();
  server.close();
  await sleep(100);
}
process.exit(failed ? 1 : 0);
