// Shared by poster.mjs and og.mjs: serve dist/ on a free local port and drive a headless
// Chrome through the DevTools protocol. No dependencies.
//
// Chrome is found on PATH; set CHROME=/path/to/chrome if it is not. WebGL2 runs in
// software by default so the scripts work on any machine; CHROME_GPU=1 uses the real GPU.

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
export const dist = join(root, 'dist');
export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

function findChrome() {
  const candidates = [
    process.env.CHROME,
    'google-chrome',
    'google-chrome-stable',
    'chromium',
    'chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (candidate.includes('/') ? existsSync(candidate) : spawnSync('which', [candidate]).status === 0) return candidate;
  }
  throw new Error('Chrome not found. Set CHROME=/path/to/chrome.');
}

/** Static file server for `dir` on a free port. */
export function serve(dir) {
  const types = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.svg': 'image/svg+xml',
    '.woff2': 'font/woff2',
    '.png': 'image/png',
    '.webp': 'image/webp',
  };
  const server = createServer((request, response) => {
    let path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = join(dir, normalize(path));
    if (!file.startsWith(dir) || !existsSync(file) || !statSync(file).isFile()) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
    response.end(readFileSync(file));
  });
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done(server)));
}

/** Headless Chrome with one page. Returns the page's `send` and `evaluate`, and `close`. */
export async function openBrowser() {
  const port = 9300 + Math.floor(Math.random() * 500);
  const profile = mkdtempSync(join(tmpdir(), 'poster-chrome-'));
  const gl = process.env.CHROME_GPU
    ? ['--use-angle=gl', '--ignore-gpu-blocklist', '--enable-gpu']
    : ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
  const chrome = spawn(
    findChrome(),
    [
      '--headless=new',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--hide-scrollbars',
      '--mute-audio',
      '--allow-file-access-from-files',
      ...gl,
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  const close = async () => {
    chrome.kill('SIGTERM');
    await sleep(300);
    rmSync(profile, { recursive: true, force: true });
  };

  try {
    for (let i = 0; i < 80; i++) {
      try {
        await fetch(`http://127.0.0.1:${port}/json/version`);
        break;
      } catch {
        await sleep(250);
      }
    }
    const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
    const socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((open, fail) => {
      socket.onopen = open;
      socket.onerror = fail;
    });
    let id = 0;
    const pending = new Map();
    socket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      const waiting = pending.get(message.id);
      if (!waiting) return;
      pending.delete(message.id);
      if (message.error) waiting.fail(new Error(JSON.stringify(message.error)));
      else waiting.done(message.result);
    };
    const send = (method, params = {}) =>
      new Promise((done, fail) => {
        pending.set(++id, { done, fail });
        socket.send(JSON.stringify({ id, method, params }));
      });
    const evaluate = async (expression) => {
      const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails).slice(0, 400));
      return result.result.value;
    };
    await send('Page.enable');
    await send('Runtime.enable');
    return { send, evaluate, close };
  } catch (error) {
    await close();
    throw error;
  }
}

/**
 * Opens the built site at one viewport and waits until the scene is drawing. Reduced
 * motion is on, so the cloud holds still at its resting view and the picture is
 * repeatable; "?full" draws every point even at phone sizes.
 */
export async function openScene(page, url, { width, height, scale, mobile }) {
  await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile });
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await page.send('Page.navigate', { url: `${url}?full` });
  for (let i = 0; i < 120; i++) {
    await sleep(250);
    if (await page.evaluate(`document.documentElement.dataset.gl === 'live'`).catch(() => false)) return;
  }
  throw new Error('the scene did not start (is WebGL2 available in this Chrome?)');
}

/**
 * Waits until the cloud has docked into the named anchor and that frame is on screen,
 * so a photograph never catches the frame before.
 */
export async function settle(page, anchor, clip) {
  for (let i = 0; i < 40; i++) {
    const docked = await page.evaluate(`window.__nyayaScene?.stats().dock === '${anchor}'`).catch(() => false);
    if (docked) break;
    await sleep(150);
  }
  // One throw-away picture makes Chrome present the current frame.
  await page.send('Page.captureScreenshot', { format: 'png', clip });
  await sleep(300);
}

export function requireBuild() {
  if (existsSync(join(dist, 'index.html'))) return;
  console.error('dist/ is missing. Run `npm run build` first.');
  process.exit(1);
}
