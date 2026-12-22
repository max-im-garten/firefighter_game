'use strict';
/* Phase 2 – driving to the site. The town is a grid of 120px cells. */
const CS = 120, CW = 34, CH = 24, ROADW = 36, KERB = 47;
const CITY = (() => {
  const g = Array.from({ length: CH }, () => Array(CW).fill('h')), fill = (ch, x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (g[j] && i < CW && i >= 0) g[j][i] = ch; };
  fill('f', 0, 0, CW, 1); fill('f', 0, CH - 1, CW, 1); fill('f', 0, 0, 1, CH); fill('f', CW - 1, 0, 1, CH);
  fill('p', 2, 8, 4, 4); fill('p', 2, 5, 4, 2); fill('s', 7, 3, 4, 4); fill('s', 12, 8, 4, 4); fill('s', 22, 8, 5, 4); fill('t', 22, 3, 5, 4); fill('t', 28, 8, 4, 4);
  fill('a', 28, 13, 5, 4); fill('i', 20, 18, 13, 3); fill('i', 20, 22, 13, 1); fill('m', 28, 3, 4, 4); fill('m', 30, 0, 4, 2); fill('p', 12, 18, 4, 3); fill('p', 22, 13, 5, 1);
  fill('w', 18, 0, 2, CH);
  const H = (y, x0, x1) => { for (let x = x0; x <= x1; x++) g[y][x] = g[y][x] === 'w' ? 'B' : 'R'; }, V = (x, y0, y1) => { for (let y = y0; y <= y1; y++) g[y][x] = 'R'; };
  H(2, 1, 32); H(7, 1, 11); H(7, 15, 32); H(12, 1, 16); H(12, 21, 32); H(17, 1, 32); H(21, 1, 16); H(21, 21, 32);
  V(1, 2, 21); V(6, 2, 17); V(11, 2, 12); V(11, 17, 21); V(16, 2, 21); V(21, 2, 21); V(27, 2, 7); V(27, 12, 21); V(32, 2, 21);
  g[13][14] = 'S'; g[13][13] = 'S'; g[10][24] = 'q'; g[11][24] = 'q'; g[11][25] = 'q'; g[11][23] = 'q'; return g;
})();
const DESTS = { park: [3, 7], bakery: [8, 2], mill: [21, 19], maple: [1, 19], river: [21, 4], farm: [32, 14], tower: [30, 7], dock: [24, 21], orchard: [29, 2], hill: [32, 4], storage: [29, 21], square: [24, 12] };
const START_CELL = [14, 12];
const cityAt = (x, y) => x < 0 || y < 0 || x >= CW || y >= CH ? 'f' : CITY[y][x];
const isRoad = (x, y) => { const c = cityAt(x, y); return c === 'R' || c === 'B'; };
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
function cityPath(from, to, blocked = new Set()) {
  const key = (x, y) => x + ',' + y, prev = new Map([[key(...from), null]]), q = [from];
  while (q.length) { const [x, y] = q.shift(); if (x === to[0] && y === to[1]) { const path = []; let k = key(x, y); while (k) { path.unshift(k.split(',').map(Number)); k = prev.get(k); } return path; } for (const [dx, dy] of DIRS) { const k = key(x + dx, y + dy); if (isRoad(x + dx, y + dy) && !blocked.has(k) && !prev.has(k)) { prev.set(k, key(x, y)); q.push([x + dx, y + dy]); } } }
  return null;
}
/* roadworks: block up to n cells of the direct route, but always leave another way */
function pickClosures(seed, dest, n) {
  const r = new RNG(seed), blocked = new Set();
  for (let tries = 0; tries < 40 && blocked.size < n; tries++) {
    const path = cityPath(START_CELL, dest, blocked); if (!path || path.length < 8) break; const c = path[r.int(3, path.length - 4)], k = c[0] + ',' + c[1];
    const arms = DIRS.filter(d => isRoad(c[0] + d[0], c[1] + d[1])).length; if (arms !== 2 || cityAt(...c) === 'B') continue;
    blocked.add(k); const alt = cityPath(START_CELL, dest, blocked); if (!alt || alt.length > path.length + 14) blocked.delete(k);
  }
  return blocked;
}

const cellCache = new Map();
function cityCell(x, y) {
  const key = x + ',' + y; let s = cellCache.get(key); if (s) return s;
  const ch = cityAt(x, y), [cv, c] = mkCanvas(CS, CS), H = (i) => hash2(x, y, i);
  const grass = (a = '#5cb548', b = '#4aa23d', d = '#74c95a') => { R(c, a, 0, 0, CS, CS); for (let i = 0; i < 60; i++) R(c, i % 2 ? b : d, H(i) * 118 | 0, H(i + 99) * 118 | 0, 1, 2); };
  const tree = (tx, ty, col = C.green, hi = C.lime) => { c.globalAlpha = .25; R(c, C.black, tx - 9, ty + 4, 22, 9); c.globalAlpha = 1; R(c, C.dgreen, tx - 10, ty - 8, 20, 16); R(c, C.dgreen, tx - 7, ty - 11, 14, 22); R(c, col, tx - 9, ty - 9, 17, 13); R(c, col, tx - 6, ty - 11, 12, 18); for (let i = 0; i < 6; i++) R(c, hi, tx - 7 + hash2(tx, ty, i) * 11 | 0, ty - 9 + hash2(ty, tx, i) * 10 | 0, 3, 2); };
  const house = (hx, hy, w, h, col) => {
    c.globalAlpha = .25; R(c, C.black, hx + 4, hy + 6, w + 2, h + 2); c.globalAlpha = 1; const f = 11; R(c, C.black, hx - 1, hy - 1, w + 2, h + 2); R(c, C.sand, hx, hy + h - f, w, f); R(c, C.tan, hx, hy + h - 2, w, 2);
    R(c, col[0], hx, hy, w, h - f); R(c, col[1], hx, hy + (h - f) / 2 | 0, w, 2); for (let i = 3; i < h - f; i += 4) { c.globalAlpha = .18; R(c, C.black, hx, hy + i, w, 1); } c.globalAlpha = 1; R(c, 'rgba(255,255,255,.3)', hx, hy, w, 1);
    R(c, C.dbrown, hx + (w / 2 | 0) - 3, hy + h - 9, 6, 9); R(c, C.cyan, hx + 5, hy + h - 8, 6, 4); R(c, C.cyan, hx + w - 11, hy + h - 8, 6, 4); R(c, C.dbrown, hx + w - 12, hy + 3, 6, 5); R(c, C.black, hx + w - 11, hy + 4, 4, 2);
  };
  const flat = (hx, hy, w, h, col, face, winRows = 2) => {
    const f = winRows * 9 + 5; c.globalAlpha = .25; R(c, C.black, hx + 5, hy + 7, w + 2, h + 2); c.globalAlpha = 1; R(c, C.black, hx - 1, hy - 1, w + 2, h + 2); R(c, face, hx, hy, w, h); R(c, col, hx + 3, hy + 3, w - 6, h - f - 5); R(c, 'rgba(0,0,0,.18)', hx + 3, hy + 3, w - 6, 3);
    for (let r = 0; r < winRows; r++) for (let i = 5; i < w - 8; i += 10) R(c, hash2(hx + i, hy + r, x) < .3 ? C.yellow : C.cyan, hx + i, hy + h - f + 3 + r * 9, 6, 5); R(c, C.silver, hx + 8, hy + 8, 9, 7); R(c, C.slate, hx + 9, hy + 10, 7, 3);
  };
  const ROOFS = [[C.rust, C.wine], [C.brown, C.dbrown], [C.slate, C.navy], [C.orange, C.rust], [C.plum, C.dbrown]];
  if (ch === 'R' || ch === 'B') {
    if (ch === 'B') { R(c, C.sky, 0, 0, CS, CS); } else R(c, '#5cb548', 0, 0, CS, CS);
    const m = CS / 2, arms = DIRS.map(d => isRoad(x + d[0], y + d[1])), band = (r, col) => { R(c, col, m - r, m - r, r * 2, r * 2); if (arms[0]) R(c, col, m - r, 0, r * 2, m); if (arms[2]) R(c, col, m - r, m, r * 2, m); if (arms[3]) R(c, col, 0, m - r, m, r * 2); if (arms[1]) R(c, col, m, m - r, m, r * 2); };
    if (ch === 'B') { band(KERB + 3, C.black); band(KERB, C.silver); } else band(KERB, '#c9cfd8'); band(ROADW + 1, '#8b95a7'); band(ROADW, '#4a5268');
    for (let i = 0; i < 24; i++) { const px = H(i) * 118 | 0, py = H(i + 50) * 118 | 0; const d = c.getImageData(px, py, 1, 1).data; if (d[0] === 0x4a) R(c, '#424a5f', px, py, 3, 1); }
    const n = arms.filter(Boolean).length;
    const dash = (vert, a, b) => { for (let i = a; i < b; i += 14) vert ? R(c, C.white, m - 1, i, 2, 8) : R(c, C.white, i, m - 1, 8, 2); };
    if (n > 2) { if (arms[0]) dash(1, 2, 18); if (arms[2]) dash(1, 106, 118); if (arms[3]) dash(0, 2, 18); if (arms[1]) dash(0, 106, 118); const z = (vert, at) => { for (let i = m - ROADW + 4; i < m + ROADW - 4; i += 9) vert ? R(c, C.silver, at, i, 7, 5) : R(c, C.silver, i, at, 5, 7); }; if (arms[0]) z(0, 14); if (arms[2]) z(0, 99); if (arms[3]) z(1, 14); if (arms[1]) z(1, 99); }
    else { if (arms[0]) dash(1, 2, m); if (arms[2]) dash(1, m + 4, CS - 4); if (arms[3]) dash(0, 2, m); if (arms[1]) dash(0, m + 4, CS - 4); if (ch === 'R') for (const [bx, by, q] of [[2, 2, 3], [109, 108, 4], [109, 2, 5], [2, 108, 6]]) if (H(q) < .4 && !(arms[0] && by < 9 && n > 2)) { R(c, C.dgreen, bx, by + 1, 10, 9); R(c, C.green, bx, by, 9, 7); R(c, C.lime, bx + 2, by + 1, 3, 2); } }
  } else if (ch === 'w') { R(c, C.sky, 0, 0, CS, CS); for (let i = 0; i < 26; i++) R(c, i % 3 ? '#1aa7e4' : C.cyan, H(i) * 104 | 0, H(i + 30) * 118 | 0, 10 + H(i + 60) * 8 | 0, 1); if (cityAt(x - 1, y) !== 'w') { R(c, C.tan, 0, 0, 5, CS); R(c, C.brown, 5, 0, 2, CS); } if (cityAt(x + 1, y) !== 'w') { R(c, C.tan, CS - 5, 0, 5, CS); R(c, C.brown, CS - 7, 0, 2, CS); } }
  else if (ch === 'h') { grass(); const n = H(1) < .45 ? 1 : 2; if (n === 1) { house(26, 24, 66, 58, ROOFS[H(2) * 5 | 0]); R(c, C.sand, 56, 82, 7, 38); tree(16, 98); tree(102, 92); R(c, C.sky, 84, 94, 0, 0); } else { house(8, 14, 46, 46, ROOFS[H(2) * 5 | 0]); house(66, 52, 46, 46, ROOFS[H(3) * 5 | 0]); tree(90, 24); tree(26, 90); R(c, C.sand, 28, 60, 5, 12); } for (let i = 0; i < 6; i++) R(c, [C.pink, C.yellow, C.white][i % 3], 8 + H(i + 7) * 100 | 0, 104 + H(i + 8) * 10 | 0, 2, 2); }
  else if (ch === 's') { R(c, '#c9cfd8', 0, 0, CS, CS); for (let i = 0; i < CS; i += 12) { R(c, '#b9c0cc', i, 0, 1, CS); R(c, '#b9c0cc', 0, i, CS, 1); } flat(10, 8, 100, 94, ['#b0899a', '#8aa1b8', '#c7a57c'][H(2) * 3 | 0], [C.sand, C.pink, C.silver, C.amber][H(5) * 4 | 0]); const a = [C.red, C.sky, C.lime][H(6) * 3 | 0]; for (let i = 0; i < 10; i++) R(c, i % 2 ? C.white : a, 12 + i * 10, 98, 10, 7); }
  else if (ch === 't') { grass('#67b85a'); flat(14, 6, 42, 104, '#7d8ba3', '#dfe5ee', 5); flat(66, 6, 42, 104, '#8a7d93', '#e8d5c4', 5); }
  else if (ch === 'i') { R(c, '#8d96a6', 0, 0, CS, CS); for (let i = 0; i < 20; i++) R(c, '#7f899a', H(i) * 110 | 0, H(i + 9) * 116 | 0, 8, 2); flat(8, 6, 104, 70, '#6f7b90', H(3) < .5 ? C.orange : C.slate, 1); for (let i = 0; i < 4; i++) { const cl = [C.red, C.sky, C.green, C.amber][(H(i + 4) * 4) | 0]; R(c, C.black, 9 + i * 27, 88, 24, 16); R(c, cl, 10 + i * 27, 89, 22, 14); for (let k = 0; k < 5; k++) R(c, 'rgba(0,0,0,.2)', 12 + i * 27 + k * 4, 89, 1, 14); } }
  else if (ch === 'p') { grass('#63bd50'); for (const [tx, ty] of parkTrees(x, y)) tree(tx, ty); R(c, C.sand, 0, 56, CS, 8); R(c, C.dbrown, 40, 50, 16, 4); for (let i = 0; i < 8; i++) R(c, [C.pink, C.yellow][i % 2], H(i + 60) * 110 | 0, 70 + H(i + 70) * 10 | 0, 2, 2); }
  else if (ch === 'a') { const col = H(1) < .5 ? ['#d9b454', '#c79f3d'] : ['#8fc14f', '#77a93c']; R(c, col[0], 0, 0, CS, CS); for (let i = 0; i < CS; i += 8) R(c, col[1], 0, i, CS, 3); if (H(2) < .4) { flat(24, 20, 60, 56, C.wine, C.red, 1); R(c, C.white, 48, 64, 12, 12); } }
  else if (ch === 'm') { grass('#a3b94c', '#8fa63d', '#bccf63'); for (const [tx, ty] of parkTrees(x, y)) tree(tx, ty, '#6f9a35', '#a7c957'); }
  else if (ch === 'q') { R(c, '#d6cbb8', 0, 0, CS, CS); for (let j = 0; j < 10; j++) for (let i = 0; i < 10; i++) R(c, (i + j) % 2 ? '#c9bca5' : '#ded5c5', i * 12, j * 12, 11, 11); if (x === 24 && y === 11) { R(c, C.black, 40, 40, 40, 40); R(c, C.silver, 41, 41, 38, 38); R(c, C.sky, 46, 46, 28, 28); R(c, C.cyan, 56, 56, 8, 8); } else for (let i = 0; i < 4; i++) { R(c, i % 2 ? C.red : C.white, 20 + i * 8, 30, 8, 12); } }
  else if (ch === 'S') { R(c, '#8d96a6', 0, 0, CS, CS); if (x === 14) { flat(6, 6, 108, 92, C.wine, C.red, 2); for (let i = 0; i < 3; i++) { R(c, C.white, 14 + i * 34, 76, 26, 22); for (let k = 0; k < 5; k++) R(c, C.silver, 14 + i * 34, 78 + k * 4, 26, 1); } } }
  else { grass('#3f8f46', '#337a3c', '#4fa455'); for (let i = 0; i < 9; i++) tree(14 + (i % 3) * 42 + H(i) * 12 | 0, 16 + (i / 3 | 0) * 38 + H(i + 9) * 10 | 0, i % 2 ? C.green : '#2f7a3f'); }
  cellCache.set(key, cv); return cv;
}
const parkTrees = (x, y) => { const a = []; for (let i = 0; i < 4; i++) a.push([16 + (i % 2) * 70 + hash2(x, y, i + 200) * 20 | 0, 18 + (i >> 1) * 74 + hash2(x, y, i + 210) * 12 | 0]); return a; };

class Phase2 {
  constructor(run) {
    this.run = run; this.mi = run.mi; this.ms = MISSIONS[run.mi]; this.dest = DESTS[this.ms.dest]; this.t = 0; this.par = 0; this.done = false; this.bumps = 0; this.offRoad = 0;
    this.closed = pickClosures(77 + this.mi * 13, this.dest, this.mi === 0 ? 0 : this.mi < 4 ? 1 : this.mi < 8 ? 2 : 3);
    this.night = ['night', 'storm'].includes(this.ms.sky); this.route = cityPath(START_CELL, this.dest, this.closed); this.par = Math.round(this.route.length * CS / 128 * 1.35 + 7);
    const first = this.route[1], d = [first[0] - START_CELL[0], first[1] - START_CELL[1]];
    this.tr = { x: (START_CELL[0] + .5) * CS - d[1] * 18, y: (START_CELL[1] + .5) * CS + d[0] * 18, a: Math.atan2(d[0], -d[1]), v: 0, lights: false, siren: false, horn: 0 };
    this.vmax = 138 * (1 + .1 * Save.up('engine')); this.cam = { x: this.tr.x, y: this.tr.y }; this.cars = []; this.smoke = []; this.quiet = 0; this.msgT = 2.5; this.msgN = 0; this.toastedDuck = 0;
    const r = new RNG(500 + this.mi), n = this.night ? 26 : 46; let guard = 0;
    while (this.cars.length < n && guard++ < 900) { const x = r.int(1, 32), y = r.int(2, 21); if (!isRoad(x, y) || this.closed.has(x + ',' + y) || (Math.abs(x - 14) < 2 && Math.abs(y - 12) < 2)) continue; const ds = DIRS.map((_, i) => i).filter(i => isRoad(x + DIRS[i][0], y + DIRS[i][1])), dd = r.pick(ds); const k = { cx: x, cy: y, d: dd, nd: dd, s: r.range(-55, 55), v: 0, off: 18, col: r.pick([C.sky, C.amber, C.white, C.lime, C.mauve, C.silver, C.pink, C.teal]), kind: r.next() < .22 ? 'van' : 'car', max: r.range(44, 68), pull: 0, bump: 0 }; const p = this.carPos(k); k.x = p[0]; k.y = p[1]; k.a = this.dirAng(dd); this.cars.push(k); }
    // ducks cross near a park or the river on some routes
    this.ducks = []; if (this.mi % 2 === 0 || this.mi > 6) { const opts = this.route.filter((c, i) => i > 4 && i < this.route.length - 2 && DIRS.filter(q => isRoad(c[0] + q[0], c[1] + q[1])).length === 2 && !this.closed.has(c + '')); if (opts.length) { const c = opts[Math.floor(opts.length * .55)], horiz = isRoad(c[0] + 1, c[1]); for (let i = 0; i < 5; i++) this.ducks.push({ x: (c[0] + .5) * CS + (horiz ? i * 9 - 20 : -58 - i * 12), y: (c[1] + .5) * CS + (horiz ? -58 - i * 12 : i * 9 - 20), horiz, fly: 0, base: 1 }); } }
  }
  dirAng(d) { return d * Math.PI / 2; }
  carPos(k) { const D = DIRS[k.d]; return [(k.cx + .5) * CS + D[0] * k.s - D[1] * k.off, (k.cy + .5) * CS + D[1] * k.s + D[0] * k.off]; }
  enter() { Sound.music('drive'); UI.hud('p2'); UI.banner('To the site!', this.ms.addr, 2); UI.phoneShow(this.ms, this.ms.info.length, false); UI.setTimer(0, this.par); UI.minimap(this); if (this.mi === 0) UI.toast(Input.touch ? 'Drag the stick in the direction you want to drive. Turn on lights and siren!' : 'Drive with WASD or arrows. L = blue lights, K = siren, H = horn.', 6); }
  exit() { Sound.stopLoops(); UI.prompt(null); UI.minimap(null); }

  surface(x, y) { // 0 blocked, 1 road, 2 kerb, 3 grass
    const cx = Math.floor(x / CS), cy = Math.floor(y / CS), ch = cityAt(cx, cy);
    if (ch === 'R' || ch === 'B') { const lx = x - cx * CS - CS / 2, ly = y - cy * CS - CS / 2, ax = Math.abs(lx), ay = Math.abs(ly), armX = isRoad(cx + sign(lx), cy), armY = isRoad(cx, cy + sign(ly)); const inn = r => (ax <= r && ay <= r) || (armX && ay <= r) || (armY && ax <= r); if (inn(ROADW)) return 1; if (inn(KERB)) return 2; return ch === 'B' ? 0 : 2.5; }
    if ('pmq'.includes(ch)) { for (const [tx, ty] of ch === 'q' ? [] : parkTrees(cx, cy)) if (dist(x, y, cx * CS + tx, cy * CS + ty) < 9) return 0; if (cx === 24 && cy === 11 && dist(x, y, cx * CS + 60, cy * CS + 60) < 26) return 0; return 3; }
    if (ch === 'S') return cx === 13 ? 2 : 0; return 0;
  }
  noseTail(x, y, a) { const s = Math.sin(a), c = -Math.cos(a), pts = []; for (const [f, w] of [[21, 7], [21, -7], [0, 9], [0, -9], [-21, 7], [-21, -7]]) pts.push([x + s * f - c * w, y + c * f + s * w]); return pts; }
  blockedAt(x, y, a) {
    for (const [px, py] of this.noseTail(x, y, a)) { const sf = this.surface(px, py); if (sf === 0 || sf === 2.5) return true; const k = Math.floor(px / CS) + ',' + Math.floor(py / CS); if (this.closed.has(k)) { const lx = px - (Math.floor(px / CS) + .5) * CS, ly = py - (Math.floor(py / CS) + .5) * CS; if (Math.abs(lx) < 30 && Math.abs(ly) < 30 || (isRoad(Math.floor(px / CS) + 1, Math.floor(py / CS)) ? Math.abs(lx) < 30 : Math.abs(ly) < 30)) return true; } } return false;
  }
  update(dt) {
    if (this.done) return; this.t += dt; const t = this.tr; UI.setTimer(this.t, this.par);
    if (Input.pressed('lights')) { t.lights = !t.lights; Sound.play('click'); } if (Input.pressed('siren')) { t.siren = !t.siren; if (t.siren) t.lights = true; Sound.play('click'); } if (Input.pressed('horn') || Input.pressed('jump')) { t.horn = .7; Sound.play('horn'); } t.horn -= dt; UI.siren(t);
    // steering: point where you want to go
    const ax = Input.axis(), mag = Math.hypot(ax.x, ax.y), sf = this.surface(t.x, t.y); let vm = this.vmax; if (sf === 3) vm *= .5; else if (sf === 2) vm *= .75; if (sf === 3) this.offRoad += dt;
    if (mag > .25) {
      const want = Math.atan2(ax.x, -ax.y), df = angDiff(t.a, want), rate = clamp(1.3 + Math.abs(t.v) / 45, 1.3, 3.5), na = t.a + clamp(df, -rate * dt, rate * dt); if (!this.blockedAt(t.x, t.y, na)) t.a = na; else { const s2 = Math.sin(t.a), c2 = -Math.cos(t.a), side = sign(df) || 1; for (const [sx, sy] of [[-c2 * side, s2 * side], [c2 * side, -s2 * side], [-s2, -c2]]) if (!this.blockedAt(t.x + sx * 2, t.y + sy * 2, na)) { t.x += sx * 2; t.y += sy * 2; t.a = na; break; } }
      const f = Math.abs(df) > 1.9 ? .18 : Math.abs(df) > .9 ? .5 : 1, target = vm * f * Math.min(1, mag * 1.1); t.v += clamp(target - t.v, -190 * dt, 85 * dt);
    } else t.v += clamp(-t.v, -120 * dt, 120 * dt);
    const s = Math.sin(t.a), c = -Math.cos(t.a), nx = t.x + s * t.v * dt, ny = t.y + c * t.v * dt;
    if (!this.blockedAt(nx, ny, t.a)) { t.x = nx; t.y = ny; }
    else { // slide along walls
      let moved = false; for (const k of [1, -1]) { const ox = t.x - c * k * 1.2, oy = t.y + s * k * 1.2; if (!this.blockedAt(ox + s * t.v * dt * .6, oy + c * t.v * dt * .6, t.a)) { t.x = ox + s * t.v * dt * .6; t.y = oy + c * t.v * dt * .6; moved = true; break; } } if (!moved) { if (t.v > 60) this.hit(.7); t.v *= -.25; const bx = t.x - s * 2, by = t.y - c * 2; if (!this.blockedAt(bx, by, t.a)) { t.x = bx; t.y = by; } } else t.v *= .97;
    }
    this.updateCars(dt); this.updateDucks(dt);
    if (t.siren && this.night && cityAt(Math.floor(t.x / CS), Math.floor(t.y / CS) + 1) === 'h') { this.quiet += dt; if (this.quiet > 9 && !this.complained) { this.complained = true; UI.toast('A window opens: "It is the middle of the NIGHT!"  -2 cookies', 3); this.run.cookies -= 2; } }
    this.radio(dt); Sound.loop('siren', t.siren ? 1 : 0); Sound.loop('engine', 1, Math.abs(t.v) / this.vmax);
    // smoke column at the site
    const dx = (this.dest[0] + .5) * CS, dy = (this.dest[1] + .5) * CS; if (this.smoke.length < 40 && Math.random() < dt * 14) this.smoke.push({ x: dx + rnd.range(-8, 8), y: dy - 50, t: 0, r: rnd.range(3, 7) }); for (const q of this.smoke) { q.t += dt; q.y -= dt * 22; q.x += dt * 7; } this.smoke = this.smoke.filter(q => q.t < 3);
    const la = 62; this.cam.x = lerp(this.cam.x, t.x + s * t.v / this.vmax * la * 1.3, Math.min(1, dt * 3)); this.cam.y = lerp(this.cam.y, t.y + c * t.v / this.vmax * la * .8, Math.min(1, dt * 3));
    const dd = dist(t.x, t.y, dx, dy); if (dd < 58) { UI.prompt(t.v > 70 ? 'Slow down – you are here!' : 'Arriving...'); if (Math.abs(t.v) <= 70 || dd < 26) this.arrive(); } else UI.prompt(null);
    UI.minimap(this);
  }
  hit(k) { this.bumps++; Sound.play('crash'); Game.bump(5 * k); if (this.bumps === 3) UI.toast('Theo: "Easy! The coffee is everywhere!"', 2.6); }
  arrive() { this.done = true; Sound.play('ok'); this.run.t2 = this.t; this.run.par2 = this.par; this.run.bumps = this.bumps; UI.wipe(() => Game.setScene(new Phase3(this.run))); }
  radio(dt) {
    this.msgT -= dt; if (this.msgT > 0) return; const t = this.tr, dx = (this.dest[0] + .5) * CS - t.x, dy = (this.dest[1] + .5) * CS - t.y, ns = Math.abs(dy) < CS * 1.2 ? '' : dy < 0 ? 'north' : 'south', ew = Math.abs(dx) < CS * 1.2 ? '' : dx < 0 ? 'west' : 'east';
    this.msgT = 11; const near = Math.hypot(dx, dy) < CS * 5; let s = near ? 'You should see the smoke by now.' : `Keep heading ${ns}${ns && ew ? '-' : ''}${ew}.`; if (this.msgN === 1 && this.closed.size) s = 'Careful, roadworks reported on the direct route. Look for a way around.'; if (this.msgN === 0 && !Save.up('gps')) s = `Address is roughly ${ns}${ns && ew ? '-' : ''}${ew} of the station.`; this.msgN++; UI.radio('juno', s, 4.5);
  }
  updateCars(dt) {
    const t = this.tr, fs = Math.sin(t.a), fc = -Math.cos(t.a), R0 = 150 * (1 + .3 * Save.up('siren')), fast = 1 + .5 * (Save.up('siren') > 1);
    for (const k of this.cars) {
      const dx = k.x - t.x, dy = k.y - t.y, d = Math.hypot(dx, dy), ahead = (dx * fs + dy * fc) / (d || 1); if (d > 900) { k.v = k.max; } let pull = false;
      if (t.siren && d < R0 && ahead > -.2) pull = true; else if (t.lights && !t.siren && d < 85 && ahead > .3) pull = true; if (t.horn > 0 && d < 130 && ahead > .5) k.pull = 1.6; if (pull) k.pull = Math.max(k.pull, 1.1); k.pull -= dt;
      const goal = k.pull > 0 ? 29 : 18; k.off += clamp(goal - k.off, -26 * dt * fast, 40 * dt * fast); let want = k.pull > 0 ? (k.off > 27 ? 0 : 26) : k.max;
      const D = DIRS[k.d]; for (const o of this.cars) if (o !== k && d < 700) { const ox = o.x - k.x, oy = o.y - k.y, f = ox * D[0] + oy * D[1], sd = Math.abs(-ox * D[1] + oy * D[0]); if (f > 0 && f < 40 && sd < 11 && Math.abs(angDiff(o.a, k.a)) < 2) want = Math.min(want, f < 33 ? 0 : 20); }
      const tf = -dx * D[0] - dy * D[1], ts = Math.abs(dx * D[1] - dy * D[0]); if (tf > 0 && tf < 56 && ts < 18) want = 0;
      const nk = (k.cx + D[0]) + ',' + (k.cy + D[1]); if (this.closed.has(nk) && k.s > 20) { k.d = (k.d + 2) % 4; k.nd = k.d; k.s = -k.s; }
      k.v += clamp(want - k.v, -170 * dt, 60 * dt); if (k.bump > 0) { k.bump -= dt; k.v = 0; } const os = k.s; k.s += k.v * dt;
      if (os < 0 && k.s >= 0) { const back = (k.d + 2) % 4, ds = [0, 1, 2, 3].filter(i => i !== back && isRoad(k.cx + DIRS[i][0], k.cy + DIRS[i][1]) && !this.closed.has((k.cx + DIRS[i][0]) + ',' + (k.cy + DIRS[i][1]))); k.d = ds.length ? (ds.includes(k.d) && Math.random() < .55 ? k.d : rnd.pick(ds)) : back; }
      if (k.s > CS / 2) { k.s -= CS; k.cx += DIRS[k.d][0]; k.cy += DIRS[k.d][1]; }
      const p = this.carPos(k); const pdx = p[0] - k.x, pdy = p[1] - k.y, step = Math.min(1, dt * 7); k.x += pdx * step + (k.kx || 0) * dt; k.y += pdy * step + (k.ky || 0) * dt; k.kx = (k.kx || 0) * .9; k.ky = (k.ky || 0) * .9; k.a += clamp(angDiff(k.a, this.dirAng(k.d)), -5 * dt, 5 * dt);
      // collisions with the truck
      if (d < 42) for (const f of [18, 0, -18]) { const ex = k.x - (t.x + fs * f), ey = k.y - (t.y + fc * f), e = Math.hypot(ex, ey); if (e < 17) { const rel = Math.abs(t.v) + k.v; const push = (17 - e) / (e || 1); k.x += ex * push; k.y += ey * push; if (rel > 45 && k.bump <= 0) { this.hit(rel > 90 ? 1 : .5); k.kx = ex * 9; k.ky = ey * 9; k.bump = 1.2; k.say = 1.5; t.v *= .25; } else t.v *= .93; break; } } if (k.say > 0) k.say -= dt;
    }
  }
  updateDucks(dt) {
    const t = this.tr; for (const d of this.ducks) {
      const e = dist(d.x, d.y, t.x, t.y); if (d.fly > 0) { d.fly += dt; d.x += d.vx * dt; d.y += d.vy * dt; continue; }
      const scared = t.siren && e < 150; if (e < 320 && !scared) { if (d.horiz) { if (d.y < d.y0 + 150 || d.y0 === undefined) { d.y0 = d.y0 ?? d.y; d.y += 21 * dt; } } else { d.x0 = d.x0 ?? d.x; if (d.x < d.x0 + 150) d.x += 21 * dt; } d.walk = (d.walk || 0) + dt * 8; } else d.walk = 0;
      if (scared && !this.toastedDuck) { this.toastedDuck = 1; UI.toast('The ducks freeze when they hear the siren. Turn it off – or honk.', 3); }
      if (e < 24 || (t.horn > 0 && e < 90)) { d.fly = .01; const a = Math.atan2(d.y - t.y, d.x - t.x) + rnd.range(-.6, .6); d.vx = Math.cos(a) * 130; d.vy = Math.sin(a) * 90 - 60; Sound.play('quack'); if (e < 24) { t.v *= .5; if (!this.duckBad) { this.duckBad = 1; this.run.cookies -= 1; UI.toast('Quack! That was close.  -1 cookie', 2); } } }
    }
  }
  draw(c) {
    const sh = Game.shake > 0 ? [rnd.range(-1, 1) * Game.shake * .5, rnd.range(-1, 1) * Game.shake * .5] : [0, 0], cx = Math.round(clamp(this.cam.x, VIEW.w / 2, CW * CS - VIEW.w / 2) - VIEW.w / 2 + sh[0]), cy = Math.round(clamp(this.cam.y, VIEW.h / 2, CH * CS - VIEW.h / 2) - VIEW.h / 2 + sh[1]), t = this.tr;
    c.save(); c.translate(-cx, -cy); for (let y = Math.floor(cy / CS); y <= (cy + VIEW.h) / CS; y++) for (let x = Math.floor(cx / CS); x <= (cx + VIEW.w) / CS; x++) if (x >= 0 && y >= 0 && x < CW && y < CH) c.drawImage(cityCell(x, y), x * CS, y * CS);
    // roadworks
    for (const k of this.closed) { const [x, y] = k.split(',').map(Number), X = x * CS + 60, Y = y * CS + 60, hz = isRoad(x + 1, y); R(c, '#6b5140', X - 26, Y - 26, 52, 52); R(c, '#4d392e', X - 18, Y - 16, 34, 30); for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) { const bx = hz ? X + s * 30 : X + i * 14, by = hz ? Y + i * 14 : Y + s * 30; if (hz) { R(c, C.black, bx - 2, by - 7, 5, 14); R(c, (i + 2) % 2 ? C.red : C.white, bx - 1, by - 6, 3, 12); } else { R(c, C.black, bx - 7, by - 5, 14, 7); R(c, (i + 2) % 2 ? C.red : C.white, bx - 6, by - 4, 12, 5); } } blit(c, icon('cones'), X - 20, Y + 32); blit(c, icon('cones'), X + 22, Y - 14); }
    // target marker
    const dx = (this.dest[0] + .5) * CS, dy = (this.dest[1] + .5) * CS, b = (Game.time * 1.4) % 1; c.globalAlpha = .85; for (let i = 0; i < 28; i++) { const a = i / 28 * TAU + Game.time * .7; if (i % 2) R(c, C.hot, dx + Math.cos(a) * 42 - 2, dy + Math.sin(a) * 42 - 2, 4, 4); } c.globalAlpha = 1; R(c, C.hot, dx - 4, dy - 30 - Math.abs(Math.sin(b * Math.PI)) * 8, 9, 6); R(c, C.hot, dx - 2, dy - 24 - Math.abs(Math.sin(b * Math.PI)) * 8, 5, 4); R(c, C.hot, dx, dy - 20 - Math.abs(Math.sin(b * Math.PI)) * 8, 1, 3);
    const items = this.cars.filter(k => k.x > cx - 40 && k.x < cx + VIEW.w + 40 && k.y > cy - 40 && k.y < cy + VIEW.h + 40).map(k => ({ y: k.y, k })); items.push({ y: t.y, t: 1 }); items.sort((a, b) => a.y - b.y);
    for (const d of this.ducks) if (!(d.fly > 0)) blit(c, animal('duck', (d.walk | 0) % 2), d.x, d.y + 6);
    for (const e of items) { if (e.t) { drawStack(c, vehicleStack('truck', ''), t.x, t.y, t.a); if (t.lights) { const f = (Game.time * 7 | 0) % 2, s = Math.sin(t.a), k = -Math.cos(t.a); for (const w of [-6, 6]) { const lx = t.x + s * 16 - k * w, ly = t.y + k * 16 + s * w - 12; R(c, (w > 0) === !!f ? C.cyan : C.blue, lx - 2, ly - 2, 4, 3); } } } else { drawStack(c, vehicleStack(e.k.kind, e.k.col), e.k.x, e.k.y, e.k.a); } }
    for (const d of this.ducks) if (d.fly > 0 && d.fly < 3) blit(c, animal('duck', (d.fly * 12 | 0) % 2), d.x, d.y + 6 - Math.sin(Math.min(1, d.fly) * 1.5) * 18);
    for (const q of this.smoke) { c.globalAlpha = .55 * (1 - q.t / 3); const r = q.r + q.t * 5 | 0; R(c, this.ms.site === 'lab' ? '#7fae4a' : '#4a4658', q.x - r | 0, q.y - r | 0, r * 2, r * 2); } c.globalAlpha = 1; c.restore();
    for (const e of items) if (e.k && e.k.say > 0) bubble(c, 'Hey!', e.k.x - cx, e.k.y - cy - 14, 60, 0);
    if (this.night || ['dusk', 'heat'].includes(this.ms.sky)) {
      const L = [], s = Math.sin(t.a), k = -Math.cos(t.a), n = this.night; if (n) { L.push([t.x - cx + s * 62, t.y - cy + k * 62, 70, 255, 240, 200], [t.x - cx + s * 30, t.y - cy + k * 30, 40, 255, 240, 200], [t.x - cx, t.y - cy, 42, 160, 160, 190]); for (const e of items) if (e.k) { const D = [Math.sin(e.k.a), -Math.cos(e.k.a)]; L.push([e.k.x - cx + D[0] * 24, e.k.y - cy + D[1] * 24, 26, 230, 210, 150]); } for (let y = Math.floor(cy / CS); y <= (cy + VIEW.h) / CS; y++) for (let x = Math.floor(cx / CS); x <= (cx + VIEW.w) / CS; x++) if (isRoad(x, y)) L.push([x * CS + 14 - cx, y * CS + 14 - cy, 50, 220, 170, 90]); L.push([dx - cx, dy - cy - 30, 90, 255, 130, 60]); }
      if (t.lights) { const f = Game.time * 9; L.push([t.x - cx + Math.cos(f) * 34, t.y - cy + Math.sin(f) * 22, 74, 30, 90, 255]); } drawLighting(c, n ? '#525c98' : this.ms.sky === 'heat' ? '#ffd9b0' : '#d6aec0', L);
    }
    if (this.ms.sky === 'storm') { c.globalAlpha = .45; for (let i = 0; i < 90; i++) R(c, C.silver, ((hash2(i, 1) * 700 - Game.time * 200) % VIEW.w + VIEW.w) % VIEW.w, (hash2(i, 2) * 300 + Game.time * 420) % VIEW.h, 1, 5); c.globalAlpha = 1; }
  }
}
