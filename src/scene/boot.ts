// Starts the scene without getting in the way of the page: nothing here runs before
// the page has loaded and painted, and the three.js code and the data arrive as
// separate requests. If anything fails the page simply keeps its still image.

import { detectMode } from './mode';

export function bootScene(): void {
  const root = document.documentElement;
  const canvas = document.getElementById('scene');
  const mode = detectMode();
  if (!(canvas instanceof HTMLCanvasElement) || mode === 'off') {
    root.dataset.gl = 'off';
    return;
  }
  root.dataset.gl = 'loading';

  const start = () => {
    const bin = fetch('/data/nyaya-cloud.bin').then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('cloud'))));
    const meta = fetch('/data/nyaya-cloud.json').then((r) => (r.ok ? r.json() : Promise.reject(new Error('meta'))));
    Promise.all([import('./scene'), bin, meta])
      .then(([scene, binData, metaData]) => scene.startScene({ canvas, mode, bin: binData, meta: metaData }))
      .catch(() => {
        root.dataset.gl = 'off';
      });
  };

  const whenIdle = () => {
    if ('requestIdleCallback' in window) window.requestIdleCallback(start, { timeout: 1500 });
    else setTimeout(start, 200);
  };
  // After load, two frames later (the page has painted), in an idle moment.
  const afterPaint = () => requestAnimationFrame(() => requestAnimationFrame(whenIdle));
  if (document.readyState === 'complete') afterPaint();
  else window.addEventListener('load', afterPaint, { once: true });
}
