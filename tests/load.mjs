// Loads the game sources into a Node sandbox with a fake canvas, for tests that need no browser.
import { readFileSync } from 'node:fs'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url'; import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export function load(expose, files = ['edition', 'core', 'lang', 'pad', 'font', 'gfx', 'audio', 'data', 'homes', 'phase1', 'phase2', 'sim', 'sites', 'things', 'phase3']) {
  const noop = () => { }, g = () => new Proxy({ getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(255) }), createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), createRadialGradient: () => ({ addColorStop: noop }) }, { get: (t, k) => t[k] ?? noop, set: () => true });
  const ctx = { console, Math, performance, setTimeout: noop, localStorage: { getItem: () => null, setItem: noop }, document: { createElement: () => ({ getContext: g, toDataURL: () => '' }) }, window: {} }; vm.createContext(ctx);
  const ui = 'const UI = new Proxy({}, { get: () => () => {} });';
  vm.runInContext(files.map(f => readFileSync(join(root, 'src', f + '.js'), 'utf8').replace("'use strict';", '')).join('\n') + ui + ';Save.data = Save.fresh();globalThis.X = {' + expose + '};', ctx); return ctx.X;
}
