'use strict';
/* Core helpers: maths, random numbers, input, save data and the main loop.
   All source files are plain scripts that share one global scope, so the game
   runs by opening index.html directly – no server or build step needed. */

const VIEW = { w: 480, h: 270 };            // low-res canvas size; w adapts to the screen
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
const sign = v => v < 0 ? -1 : v > 0 ? 1 : 0;
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const fmtTime = s => { s = Math.max(0, s); const m = Math.floor(s / 60); return m + ':' + String(Math.floor(s % 60)).padStart(2, '0'); };

/* deterministic hash -> 0..1, used for texture detail */
const hash2 = (x, y, s = 0) => {
  let h = (x | 0) * 374761393 + (y | 0) * 668265263 + (s | 0) * 1274126177;
  h = (h ^ (h >>> 13)) * 1274126177; h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
class RNG {
  constructor(seed) { this.s = seed >>> 0 || 1; }
  next() { let t = this.s += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  range(a, b) { return a + (b - a) * this.next(); }
  int(a, b) { return Math.floor(this.range(a, b + 1)); }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
}
const rnd = new RNG(20240501);              // cosmetic randomness

/* ---------- input ---------- */
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  KeyE: 'use', Enter: 'use', Space: 'jump', KeyF: 'fire', KeyQ: 'swap', KeyR: 'flow', Digit1: 'slot1', Digit2: 'slot2', Digit3: 'slot3', Numpad1: 'slot1', Numpad2: 'slot2', Numpad3: 'slot3',
  KeyP: 'phone', Escape: 'pause',
};
const DRIVEMAP = { KeyF: 'lights', KeyE: 'siren', Space: 'horn', Enter: null, KeyQ: null, KeyR: null }; // the same keys at the wheel
const Input = {
  held: {}, hit: {}, stick: { x: 0, y: 0 }, mouse: { x: 0, y: 0, down: false, moved: false, live: false }, touch: false,
  aimTouch: false, wheel: 0,
  down(a) { return !!this.held[a]; },
  pressed(a) { return !!this.hit[a]; },
  press(a) { if (!this.held[a]) this.hit[a] = true; this.held[a] = true; },
  release(a) { this.held[a] = false; },
  tap(a) { this.hit[a] = true; },
  axis() {
    let x = (this.held.right ? 1 : 0) - (this.held.left ? 1 : 0) + this.stick.x + Pad.stick.x;
    let y = (this.held.down ? 1 : 0) - (this.held.up ? 1 : 0) + this.stick.y + Pad.stick.y;
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    return { x, y };
  },
  endFrame() { this.hit = {}; this.wheel = 0; this.mouse.clicked = false; },
  clear() { this.held = {}; this.hit = {}; this.stick.x = this.stick.y = 0; this.mouse.down = false; this.aimTouch = false; },
};

/* ---------- save data ---------- */
const SAVE_KEY = 'drop-everything-save-v1' + (EDITION ? '-test' : ''); // a test version keeps its own progress
const Save = {
  data: null,
  fresh() {
    return { v: 1, look: 0, cookies: 0, funds: 0, stars: {}, best: {}, up: {}, perks: {}, seen: {}, next: 0,
      opt: { sound: 0.7, music: 0.45, shake: true, relaxed: false } };
  },
  load() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { d = null; }
    const f = this.fresh();
    this.data = d && d.v === 1 ? Object.assign(f, d, { opt: Object.assign(f.opt, d.opt) }) : f;
  },
  store() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch (e) { /* private mode: progress lasts for this visit only */ } },
  reset() { const o = this.data.opt; this.data = this.fresh(); this.data.opt = o; this.store(); },
  up(id) { return EDITION && !EDITION.shop ? 0 : this.data.up[id] || 0; },
  perk(id) { return !(EDITION && !EDITION.shop) && !!this.data.perks[id]; },
  totalStars() { return Object.values(this.data.stars).reduce((a, b) => a + b, 0); },
};

/* ---------- main loop ---------- */
const Game = {
  scene: null, time: 0, shake: 0, paused: false, canvas: null, ctx: null, slow: 1,
  setScene(s) {
    if (this.scene && this.scene.exit) this.scene.exit();
    Input.clear(); this.shake = 0; this.scene = s;
    if (s.enter) s.enter();
  },
  bump(v) { if (Save.data.opt.shake) Pad.rumble(v); if (Save.data.opt.shake) this.shake = Math.min(10, Math.max(this.shake, v)); },
  tick(dt) {
    this.time += dt; this.shake = Math.max(0, this.shake - dt * 14);
    if (this.scene && this.scene.update) this.scene.update(dt);
    Input.endFrame();
  },
  render() {
    const c = this.ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = false; c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    if (this.scene && this.scene.draw) this.scene.draw(c);
  },
};
