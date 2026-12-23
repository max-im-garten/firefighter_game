'use strict';
/* Phase 1 – the alarm goes off: get dressed, get to the truck, load it, go. */
/* getting out of bed or the bathtub: how much of the bar one tap fills, and how much drains per second */
const STUCK = { tap: .15, drain: .3 };
class Phase1 {
  constructor(mi) {
    this.mi = mi; this.ms = MISSIONS[mi]; this.map = HOMES[this.ms.home](); const m = this.map;
    this.par = parTime(m); this.t = 0; this.calm = 4.2; this.alarm = false; this.done = false;
    this.p = { x: m.start[0] * 16 + 8, y: m.start[1] * 16 + 12, vx: 0, vy: 0, dir: 0, walk: 0, gear: {}, stun: 0, bike: false };
    this.stuck = this.stuck0 = m.stuck ? (Save.perk('sleeper') ? .3 : 1) : 0; this.busy = null; this.lit = false; this.torch = false; this.say = null; this.parts = []; this.prints = [];
    this.chores = m.acts.filter(a => a.type === 'chore'); this.infoN = 0; this.load = []; this.held = []; this.cookies = 0; this.loadOpen = false; this.climbs = {};
    this.npcs = m.npcs.map(n => ({ ...n, x: n.x * 16 + 8, y: n.y * 16 + 12, hx: n.x * 16 + 8, hy: n.y * 16 + 12, t: Math.random() * 3, dir: 0, walk: 0, say: 0 }));
    this.traffic = [0, 1, 2].map(i => ({ lane: i % 2, y: i * 130, v: i % 2 ? 62 : -62, col: [C.sky, C.amber, C.white][i], honk: 0 }));
    this.cam = { x: 0, y: 0 }; this.capacity = 6 + Save.up('rack'); this.preload = Save.up('preload') ? ['hose', 'axe'] : []; this.arms = [2, 3, 4][Save.up('rollers')];
    const own = missionItems(mi); m.acts = m.acts.filter(a => a.type !== 'rack' || own.includes(a.id));
  }
  enter() {
    this.renderStatic(); Sound.music('calm'); UI.hud('p1'); UI.banner(this.ms.when, this.ms.calm, 3.6); UI.gear({}); UI.setTimer(null); this.camera(1);
  }
  exit() { UI.closeLoadout(); UI.prompt(null); Sound.stopLoops(); }

  /* ----- drawing the map once into a background canvas ----- */
  renderStatic() {
    const m = this.map, [cv, c] = mkCanvas(m.w * 16, m.h * 16), [ov, o] = mkCanvas(m.w * 16, m.h * 16); this.bg = cv; this.over = ov;
    const ground = (ch, x, y) => {
      const X = x * 16, Y = y * 16, h = hash2(x, y);
      switch (ch) {
        case 'g': case '*': case 'G': R(c, '#5cb548', X, Y, 16, 16); for (let i = 0; i < 5; i++) R(c, i % 2 ? '#4aa23d' : '#74c95a', X + hash2(x, y, i) * 15 | 0, Y + hash2(x, y, i + 9) * 15 | 0, 1, 2); if (ch === '*') for (let i = 0; i < 4; i++) { const fx = X + 2 + hash2(x, y, i + 20) * 11 | 0, fy = Y + 2 + hash2(x, y, i + 30) * 11 | 0; R(c, [C.pink, C.yellow, C.white, C.mauve][i], fx, fy, 2, 2); R(c, C.green, fx, fy + 2, 1, 2); } if (ch === 'G') R(c, C.sand, X, Y + 2, 16, 12); break;
        case '.': case 'm': case 's': R(c, ch === 's' ? '#5b2f3c' : '#c98f5e', X, Y, 16, 16); if (ch === 's') { R(c, '#6b3a47', X, Y + 8, 16, 1); break; } for (let i = 0; i < 4; i++) { R(c, '#b57c4e', X, Y + i * 4 + 3, 16, 1); R(c, '#b57c4e', X + ((x * 7 + i * 5 + y * 3) % 16), Y + i * 4, 1, 3); } if (ch === 'm') { R(c, C.sky, X + 3, Y + 4, 4, 4); R(c, C.red, X + 9, Y + 7, 3, 3); R(c, C.yellow, X + 5, Y + 11, 5, 2); R(c, C.lime, X + 11, Y + 2, 2, 4); } break;
        case ',': R(c, (x + y) % 2 ? '#dfe8ee' : '#c3d2de', X, Y, 16, 16); R(c, '#aebfce', X, Y + 15, 16, 1); break;
        case '~': { const u = this.nearFloor(x, y); ground(u, x, y); c.globalAlpha = .55; R(c, this.ms.home === 'renovate' ? C.mauve : '#8fd6ff', X + 1, Y + 2, 14, 12); R(c, this.ms.home === 'renovate' ? C.mauve : '#8fd6ff', X, Y + 4, 16, 8); c.globalAlpha = .9; R(c, C.white, X + 3, Y + 4, 4, 1); R(c, C.white, X + 3, Y + 5, 1, 1); c.globalAlpha = 1; break; }
        case ':': R(c, m.homey ? '#7a6bb0' : '#8c3a4d', X, Y, 16, 16); for (let i = 0; i < 4; i++) R(c, m.homey ? '#8b7cc4' : '#9c4a5b', X + (i * 8 + (i > 1 ? 4 : 0)) % 16 + 2, Y + (i > 1 ? 10 : 2), 2, 2); break;
        case '_': R(c, '#a9b3c2', X, Y, 16, 16); if (h < .3) R(c, '#98a3b4', X + 4, Y + 6, 5, 1); R(c, '#98a3b4', X, Y + 15, 16, 1); break;
        case 'p': R(c, C.sand, X, Y, 16, 16); R(c, '#d6b98c', X + 2, Y + 3, 5, 4); R(c, '#d6b98c', X + 9, Y + 9, 5, 4); break;
        case 'a': R(c, '#575f75', X, Y, 16, 16); if (h < .25) R(c, '#4d556b', X + 5, Y + 5, 3, 2); break;
        case '-': R(c, '#4a5268', X, Y, 16, 16); if (h < .2) R(c, '#424a5f', X + 4, Y + 8, 4, 1); if (x === m.street + 1 && y % 2) R(c, C.silver, X + 15, Y + 2, 2, 11); break;
        case '=': R(c, '#c9cfd8', X, Y, 16, 16); R(c, '#b3bbc7', X, Y + 15, 16, 1); R(c, '#b3bbc7', X + 15, Y, 1, 16); break;
        case 'z': R(c, (x + y) % 2 ? '#d9b991' : '#cda87d', X, Y, 16, 16); break;
      }
    };
    this.nearFloor = (x, y) => { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2], [3, 0], [0, 3]]) { const q = m.at(x + dx, y + dy); if ('.,:_gp=az-'.includes(q)) return q; } return '.'; };
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { let ch = m.at(x, y); if (SOLID1.has(ch) || ch === 'D') ch = m.under[x + ',' + y] || (ch === 'D' ? this.nearFloor(x, y) : 'HTF'.includes(ch) ? 'g' : this.nearFloor(x, y)); if (SOLID1.has(ch)) ch = '.'; ground(ch, x, y); }
    // parking bays
    for (let i = 0; i < 3; i++) R(c, C.white, (m.lotX + 2) * 16, (10 + i * 3) * 16 - 1, 5 * 16 - 16, 2);
    R(c, C.yellow, (m.truck.tx - .4) * 16, 11.4 * 16, 126, 1); R(c, C.yellow, (m.truck.tx - .4) * 16, 14.4 * 16, 126, 1);
    const shade = (x, y, w, h) => { c.globalAlpha = .22; R(c, C.black, x, y, w, h); c.globalAlpha = 1; };
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      const ch = m.at(x, y), X = x * 16, Y = y * 16, L = m.at(x - 1, y) === ch, U = m.at(x, y - 1) === ch, Rr = m.at(x + 1, y) === ch, Dn = m.at(x, y + 1) === ch;
      const below = m.at(x, y + 1), wallish = k => k === '#' || k === 'W' || k === 'J';
      if (ch === '#' || ch === 'W' || ch === 'J') {
        const st = x >= m.lotX, cap = st ? '#8f2f36' : '#6b4a52', face = st ? C.red : '#efe0c4';
        if (wallish(below) || below === 'D') { R(c, cap, X, Y, 16, 16); R(c, 'rgba(255,255,255,.12)', X, Y, 16, 1); }
        else { R(c, cap, X, Y, 16, 5); R(c, face, X, Y + 5, 16, 11); R(c, st ? C.wine : '#d3bf9c', X, Y + 13, 16, 3); shade(X, Y + 16, 16, 3); if (st && (x + y) % 2) R(c, C.wine, X, Y + 9, 16, 1); }
        if (ch === 'W') { if (wallish(below)) { R(c, C.silver, X + 4, Y, 8, 16); R(c, C.cyan, X + 6, Y + 1, 4, 14); R(c, C.white, X + 6, Y + 2, 1, 6); } else { R(c, C.white, X + 1, Y + 4, 14, 10); R(c, C.cyan, X + 2, Y + 5, 12, 8); R(c, C.white, X + 8, Y + 5, 1, 8); R(c, C.white, X + 3, Y + 6, 2, 3); } }
        if (ch === 'J') { R(c, C.dbrown, X + 2, Y, 12, 16); R(c, C.brown, X + 3, Y + 1, 10, 14); R(c, C.amber, X + 2, Y + 5, 12, 2); R(c, C.amber, X + 2, Y + 10, 12, 2); }
      }
      if (ch === 'D') { const vert = wallish(m.at(x, y - 1)) && wallish(m.at(x, y + 1)); R(c, C.dbrown, X, Y, 16, 16); if (vert) R(c, C.brown, X + 3, Y + 1, 10, 14); else R(c, C.brown, X + 1, Y + 3, 14, 13); R(c, C.amber, X + (vert ? 10 : 12), Y + 9, 2, 2); }
      if (ch === 'H') { R(c, C.dgreen, X, Y, 16, 16); R(c, C.green, X, Y, 16, 11); for (let i = 0; i < 6; i++) R(c, i % 2 ? C.lime : C.dgreen, X + hash2(x, y, i) * 14 | 0, Y + hash2(x, y, i + 5) * 10 | 0, 2, 1); }
      if (ch === 'F') { const v = m.at(x, y - 1) === 'F' || Dn; if (v) { R(c, C.white, X + 6, Y, 4, 16); R(c, C.silver, X + 9, Y, 1, 16); R(c, C.white, X + 4, Y + 3, 8, 3); R(c, C.white, X + 4, Y + 11, 8, 3); } else { R(c, C.white, X, Y + 5, 16, 2); R(c, C.white, X + 2, Y + 2, 3, 12); R(c, C.white, X + 10, Y + 2, 3, 12); } }
      if (ch === 'T') { shade(X - 2, Y + 10, 20, 7); R(c, C.dbrown, X + 6, Y + 6, 5, 9); R(c, C.bark, X + 9, Y + 6, 2, 9); const g = o; R(g, C.dgreen, X - 5, Y - 14, 26, 18); R(g, C.dgreen, X - 2, Y - 18, 20, 26); R(g, C.green, X - 4, Y - 14, 23, 15); R(g, C.green, X - 1, Y - 17, 17, 22); for (let i = 0; i < 12; i++) R(g, C.lime, X - 2 + hash2(x, y, i) * 16 | 0, Y - 15 + hash2(x, y, i + 40) * 14 | 0, 3, 2); }
      const box = (top, front, hgt = 5) => { R(c, front, X, Y, 16, 16); R(c, top, X, Y - 3, 16, Dn ? 19 : 16 - hgt + 3); if (!Dn) R(c, C.black, X, Y + 15, 16, 1); if (!L) R(c, 'rgba(0,0,0,.35)', X, Y - 3, 1, 19); if (!Rr) R(c, 'rgba(0,0,0,.35)', X + 15, Y - 3, 1, 19); if (!U) R(c, 'rgba(255,255,255,.35)', X, Y - 3, 16, 1); };
      switch (ch) {
        case 'b': box('#eef3fb', C.dbrown); if (!U) { R(c, C.white, X + 2, Y, 12, 7); R(c, C.silver, X + 2, Y + 6, 12, 1); } else { R(c, C.sky, X, Y - 4, 16, 16); R(c, C.cyan, X, Y - 4, 16, 2); R(c, C.blue, X + 4, Y + 3, 3, 3); R(c, C.blue, X + 11, Y + 7, 3, 3); } break;
        case 't': box(C.tan, C.brown); if (!U && !L && m.homey && y < 9) { R(c, C.white, X + 4, Y + 2, 8, 5); R(c, C.amber, X + 6, Y + 3, 4, 3); } else if (!m.homey && !U) { R(c, C.white, X, Y - 3, 16, 14); R(c, C.red, X + 7, Y + 1, 3, 5); R(c, C.amber, X + 8, Y - 1, 1, 2); } break;
        case 'k': box('#f3f6fa', '#7d93ad'); R(c, '#66809c', X + 7, Y + 12, 2, 2); if (hash2(x, y) < .5) { R(c, C.lime, X + 4, Y + 1, 5, 4); } break;
        case 'o': box('#3b4254', '#2a3040'); R(c, C.red, X + 2, Y, 5, 4); R(c, C.slate, X + 9, Y, 5, 4); R(c, C.slate, X + 2, Y + 6, 5, 3); R(c, C.amber, X + 4, Y + 1, 2, 2); break;
        case 'f': R(c, C.white, X + 1, Y - 12, 14, 27); R(c, C.silver, X + 1, Y - 2, 14, 1); R(c, C.slate, X + 11, Y - 8, 1, 5); R(c, C.slate, X + 11, Y + 1, 1, 6); R(c, C.silver, X + 1, Y + 14, 14, 1); break;
        case 'v': R(c, C.dbrown, X + 4, Y, 12, 16); R(c, C.black, X + 5, Y - 6, 4, Dn ? 22 : 18); R(c, C.cyan, X + 4, Y - 4, 2, Dn ? 20 : 14); break;
        case 'B': box(C.white, C.silver); R(c, '#8fd6ff', X + 3, U ? Y - 4 : Y, 10, Dn ? 20 : 11); if (!Dn) R(c, C.yellow, X + 6, Y + 2, 4, 3); break;
        case 'i': box(C.white, C.silver); R(c, C.grey, X + 5, Y, 6, 5); R(c, C.slate, X + 7, Y - 4, 2, 5); break;
        case 'q': R(c, C.white, X + 3, Y - 2, 10, 6); R(c, C.silver, X + 3, Y + 3, 10, 1); R(c, C.white, X + 4, Y + 4, 8, 9); R(c, '#8fd6ff', X + 6, Y + 6, 4, 4); break;
        case 'l': R(c, C.dbrown, X, Y - 10, 16, 26); R(c, C.brown, X + 1, Y - 9, 6, 23); R(c, C.brown, X + 9, Y - 9, 6, 23); R(c, C.amber, X + 6, Y + 2, 1, 2); R(c, C.amber, X + 9, Y + 2, 1, 2); break;
        case 'n': box(C.brown, C.dbrown); R(c, C.yellow, X + 5, Y - 6, 6, 5); R(c, C.slate, X + 7, Y - 1, 2, 3); break;
        case 'P': R(c, C.rust, X + 4, Y + 7, 8, 8); R(c, C.orange, X + 3, Y + 6, 10, 2); R(c, C.green, X + 2, Y - 5, 12, 11); R(c, C.lime, X + 4, Y - 4, 4, 5); R(c, C.lime, X + 9, Y - 1, 3, 4); break;
        case 'c': R(c, C.wine, X, Y - 2, 16, 18); R(c, C.red, X + 5, Y, 10, Dn ? 16 : 11); R(c, C.pink, X + 6, Y + 1, 8, 1); R(c, C.wine, X, Y - 2, 5, 18); break;
        case 'C': R(c, C.dbrown, X + 4, Y + 1, 8, 12); R(c, C.orange, X + 4, Y + 3, 8, 6); break;
        case 'R': R(c, '#3a4466', X, Y - 6, 16, 22); R(c, '#5a6988', X + 1, Y - 5, 14, 12); R(c, '#8b9bb4', X, Y - 6, 16, 1); R(c, '#262b44', X + 1, Y + 7, 14, 1); R(c, '#8b9bb4', X, Y + 11, 16, 2); R(c, C.black, X, Y + 15, 16, 1); if (!L) R(c, '#8b9bb4', X, Y - 6, 1, 22); if (!Rr) R(c, '#262b44', X + 15, Y - 6, 1, 22); break;
        case 'S': case 'K': R(c, C.dbrown, X, Y - 8, 16, 24); for (let j = 0; j < 3; j++) { R(c, C.bark, X + 1, Y - 7 + j * 7, 14, 6); for (let i = 0; i < 4; i++) R(c, [C.red, C.sky, C.amber, C.lime, C.white, C.mauve][hash2(x * 4 + i, y * 3 + j) * 6 | 0], X + 2 + i * 3, Y - 5 + j * 7, 2, 4); } break;
        case 'L': R(c, C.slate, X, Y - 10, 16, 26); R(c, C.red, X + 1, Y - 9, 14, 23); R(c, C.wine, X + 1, Y - 6, 14, 1); R(c, C.wine, X + 1, Y - 4, 14, 1); R(c, C.yellow, X + 11, Y + 3, 2, 3); break;
        case 'E': R(c, C.amber, X + 2, Y - 12, 3, 27); R(c, C.amber, X + 11, Y - 12, 3, 27); for (let j = 0; j < 5; j++) R(c, C.tan, X + 4, Y - 9 + j * 5, 8, 2); break;
        case 'O': R(c, C.silver, X + 3, Y + 2, 10, 12); R(c, C.mauve, X + 4, Y + 1, 8, 5); R(c, C.mauve, X + 5, Y + 6, 2, 5); R(c, C.grey, X + 3, Y + 13, 10, 1); break;
        case 'U': R(c, C.black, X + 2, Y - 1, 12, 8); R(c, C.flame, X + 3, Y, 10, 3); R(c, C.rust, X + 4, Y - 1, 3, 2); R(c, C.rust, X + 9, Y, 3, 2); R(c, C.slate, X + 3, Y + 7, 2, 8); R(c, C.slate, X + 11, Y + 7, 2, 8); break;
        case 'A': if (this.ms.home === 'cinema') { R(c, C.black, X, Y - 14, 16, 26); R(c, '#cfe8ff', X, Y - 12, 16, 20); R(c, '#7fb2e0', X, Y, 16, 8); if (x % 5 === 0) R(c, C.dark, X + 4, Y - 8, 6, 16); } else { box(C.orange, C.dbrown); if (x % 2) R(c, C.wine, X, Y - 3, 16, 12); } break;
        case 'Q': R(c, C.wine, X + 1, Y, 14, 14); R(c, C.red, X + 2, Y - 3, 12, 9); R(c, C.pink, X + 3, Y - 3, 10, 1); break;
        case 'N': box(C.slate, C.navy); R(c, C.dark, X + 3, Y - 2, 10, 12); break;
        case '$': { const cl = [C.red, C.sky, C.amber, C.mauve][(x + y) % 4]; R(c, C.dbrown, X, Y, 16, 15); R(c, C.tan, X, Y, 16, 5); for (let i = 0; i < 4; i++) R(c, i % 2 ? C.white : cl, X + i * 4, Y - 14, 4, 9); R(c, C.lime, X + 3, Y - 2, 4, 3); R(c, C.flame, X + 9, Y - 2, 4, 3); break; }
        case 'I': R(c, C.grey, X, Y, 16, 16); R(c, C.silver, X + 1, Y + 1, 14, 12); R(c, C.sky, X + 3, Y + 3, 10, 8); R(c, C.cyan, X + 6, Y + 5, 3, 2); break;
      }
    }
    for (const [x, y, col] of m.cars) blit(c, carSide(col), x * 16, y * 16 + 15);
    for (const [s, x, y] of m.labels) { const w = textW(s) + 8; R(c, C.black, x - w / 2 | 0, y - 3, w, 13); R(c, C.yellow, (x - w / 2 | 0) + 1, y - 2, w - 2, 11); txt(c, s, x, y, C.black, .5); }
    if (m.lanterns) for (let x = 20; x < 32 * 16; x += 22) { R(o, C.dark, x, 58 + Math.sin(x / 40) * 5 | 0, 22, 1); R(o, x % 4 ? C.flame : C.amber, x + 8, 59 + Math.sin(x / 40) * 5 | 0, 6, 7); R(o, C.yellow, x + 10, 61 + Math.sin(x / 40) * 5 | 0, 2, 3); }
  }

  startAlarm() {
    this.alarm = true; this.t = 0; Sound.play('pager'); Sound.music('rush'); Game.bump(6); UI.banner($t('ALARM!'), this.ms.code, 1.8, true); this.sayNow(this.map.quip, 2.4); UI.phoneShow(this.ms, 0, true); setTimeout(() => Sound.play('pager'), 900);
    if (this.mi < 3) UI.toast(this.map.tip, 6);
  }
  sayNow(s, t = 1.6) { this.say = { s, t }; }
  speed() {
    const m = this.map, p = this.p, ch = m.at(p.x >> 4, p.y >> 4); let v = this.alarm ? 92 : 48;
    if (Save.perk('sprint')) v *= 1.12; if (this.alarm && m.groggy && this.t < m.groggy && !Save.perk('sleeper')) v *= .55;
    if (ch === 's') v *= .5; if (ch === 'm') v *= .55; if (p.bike) v *= 1.75; if (this.held.length) v *= this.heldSize() > 1 ? .86 : .94; if (p.gear.T && !p.gear.O && OUTDOOR.has(ch)) v *= .92; return v;
  }
  hitSolid(x, y) { for (const [dx, dy] of [[-4, -4], [4, -4], [-4, 1], [4, 1]]) if (this.map.solid((x + dx) >> 4, (y + dy) >> 4)) return true; return false; }

  update(dt) {
    const p = this.p, m = this.map; if (this.done) return;
    if (!this.alarm) { this.calm -= dt; if (this.calm <= 0) this.startAlarm(); }
    else {
      this.t += dt; UI.setTimer(this.t, this.par);
      const n = this.ms.info.filter(i => i[0] <= this.t).length; if (n > this.infoN) { this.infoN = n; UI.phoneShow(this.ms, n, true); if (n > 1) Sound.play('msg'); }
    }
    if (this.say && (this.say.t -= dt) <= 0) this.say = null;
    this.updateNpcs(dt); this.updateTraffic(dt);
    for (const q of this.parts) { q.t -= dt; q.x += q.vx * dt; q.y += q.vy * dt; } this.parts = this.parts.filter(q => q.t > 0);
    // movement
    let ax = Input.axis(); if (p.stun > 0) { p.stun -= dt; ax = { x: 0, y: 0 }; } if (this.stuck > 0 || (m.stuck && !this.alarm)) ax = { x: 0, y: 0 };
    const mag = Math.hypot(ax.x, ax.y); if (mag > .3 && this.busy && !this.busy.climb) this.busy = null; if (this.loadOpen && mag > .4) this.closeLoad();
    const ch = m.at(p.x >> 4, p.y >> 4), slip = ch === '~', v = this.speed(), k = slip ? 1.6 : 14;
    if (!(this.busy && this.busy.climb)) {
      p.vx = lerp(p.vx, ax.x * v, Math.min(1, dt * k)); p.vy = lerp(p.vy, ax.y * v, Math.min(1, dt * k));
      const nx = p.x + p.vx * dt; if (!this.hitSolid(nx, p.y)) p.x = nx; else { if (slip && Math.abs(p.vx) > 70) this.tumble(); p.vx = 0; }
      const ny = p.y + p.vy * dt; if (!this.hitSolid(p.x, ny)) p.y = ny; else { if (slip && Math.abs(p.vy) > 70) this.tumble(); p.vy = 0; }
    }
    if (mag > .2) { p.dir = Math.abs(ax.x) > Math.abs(ax.y) ? (ax.x < 0 ? 1 : 2) : (ax.y < 0 ? 3 : 0); const o = p.walk | 0; p.walk += dt * v / 9; if ((p.walk | 0) !== o && (p.walk | 0) % 2 === 0) { Sound.play('step'); if (ch === '~' || this.wet > 0) { this.wet = ch === '~' ? 14 : this.wet - 1; this.prints.push([p.x | 0, p.y | 0]); if (this.prints.length > 80) this.prints.shift(); } } }
    if (p.bike && !OUTDOOR.has(ch)) { p.bike = false; this.bikeAt = [p.x, p.y + 6]; }
    if (ch === 's' && mag > .2 && !this.say) this.sayNow(rnd.pick([$t('Sorry!'), $t('Excuse me!'), $t('Emergency!'), $t('Pardon!')]), .8);
    this.interact(dt); this.camera(dt * 7);
  }
  tumble() { this.p.stun = .8; Sound.play('crash'); Game.bump(4); this.sayNow(rnd.pick([$t('Whoops!'), $t('Ow!'), $t('I meant to do that.')]), 1); }
  camera(k) {
    const p = this.p, m = this.map, tx = clamp(p.x + p.vx * .3 - VIEW.w / 2, this.alarm && !UI.phoneSmall() ? -VIEW.w * .27 : 0, Math.max(0, m.w * 16 - VIEW.w)), ty = clamp(p.y - VIEW.h / 2 - 6, p.x > m.lotX * 16 ? -46 : -10, Math.max(0, m.h * 16 - VIEW.h));
    this.cam.x = lerp(this.cam.x, tx, Math.min(1, k)); this.cam.y = lerp(this.cam.y, ty, Math.min(1, k));
  }

  /* ----- what can the player do right here? ----- */
  findAct() {
    const p = this.p, m = this.map; let best = null, bd = 24;
    for (const a of m.acts) {
      if (a.done || (a.type === 'gear' && p.gear[a.k])) continue; if (a.type === 'bike' && p.bike) continue; if (a.type === 'locker' && Object.keys(GEAR).every(k => p.gear[k])) continue; if (a.type === 'light' && m.noPower && !a.torch) continue;
      const ax = a.px ?? a.x * 16 + 8, ay = a.py ?? a.y * 16 + 10, D = [[0, 1], [-1, 0], [1, 0], [0, -1]][p.dir], d = dist(p.x, p.y, ax, ay) - (a.type === 'gear' ? 6 : a.type === 'rack' && (ax - p.x) * D[0] + (ay - p.y) * D[1] > 6 ? 6 : 0); if (d < bd) { bd = d; best = a; }
    }
    const t = m.truck, dx = Math.max(t.x - 62 - p.x, 0, p.x - t.x - 62), dy = Math.max(t.y - 34 - p.y, 0, p.y - t.y - 4);
    if (Math.hypot(dx, dy) < 14) return { type: 'truck' };
    if (best) return best;
    const D = [[0, 1], [-1, 0], [1, 0], [0, -1]][p.dir], tx = (p.x + D[0] * 11) >> 4, ty = (p.y - 2 + D[1] * 11) >> 4, ch = m.at(tx, ty);
    if ('FWJ'.includes(ch) && !p.bike) { const ox = tx + D[0], oy = ty + D[1]; if (!m.solid(ox, oy) && m.at(ox, oy) !== undefined) return { type: 'climb', ch, tx, ty, ox, oy }; }
    return null;
  }
  interact(dt) {
    const p = this.p, m = this.map; if (!this.alarm) { UI.prompt(null); return; }
    if (this.stuck > 0) { // only your taps fill the bar, and it drains between them
      const hit = Input.pressed('use') || Input.mouse.clicked; if (hit) { this.stuck -= STUCK.tap; Sound.play('step'); Game.bump(1); } else this.stuck = Math.min(this.stuck0, this.stuck + dt * STUCK.drain * (Save.data.opt.relaxed ? .3 : 1)); UI.mash($t('{what} Tap fast!', { what: m.stuck }), 1 - this.stuck, hit); if (this.stuck <= 0) { UI.prompt(null); Sound.play('ok'); } return; }
    if (this.busy) {
      const b = this.busy; b.t += dt; UI.prompt(b.label, b.t / b.time);
      if (b.climb) { const k = clamp(b.t / b.time, 0, 1); p.x = lerp(b.fx, b.ex, k); p.y = lerp(b.fy, b.ey, k) - Math.sin(k * Math.PI) * 9; p.vx = p.vy = 0; }
      if (b.t >= b.time) { this.busy = null; b.fn(); } return;
    }
    if (this.loadOpen) { UI.prompt(null); if (Input.pressed('use')) this.depart(); return; }
    const a = this.findAct(); this.lookAt(a, dt); if (!a) { UI.prompt(null); return; }
    const go = Input.pressed('use'); let label = '', act = null, info = false;
    const start = (time, fn, l) => { this.busy = { t: 0, time, fn, label: l || label }; Sound.play('click'); };
    if (a.type === 'gear') {
      const g = GEAR[a.k], late = a.k === 'T' && p.gear.O; label = $t(late ? 'Put on {gear:low} (boots off first!)' : 'Put on {gear:low}', { gear: g.name });
      act = () => start((g.time + (late ? 1.4 : 0)) * (Save.perk('quick') ? .65 : 1), () => this.wear(a.k));
    } else if (a.type === 'locker') {
      const k = ['T', 'O', 'J', 'M'].find(k => !p.gear[k]); label = $t(Save.up('spare') ? 'Spare {gear:low}' : 'Spare {gear:low} (slow, wrong size)', { gear: GEAR[k].name }); act = () => start(GEAR[k].time * (Save.up('spare') ? 1 : 2.3) * (Save.perk('quick') ? .65 : 1), () => this.wear(k));
    } else if (a.type === 'chore') { label = a.label; act = () => start(a.time, () => { a.done = true; this.cookies += a.cookies; Sound.play('coin'); UI.toast(a.doneText + '  ' + $t('+{n} cookie|+{n} cookies', { n: a.cookies }), 2.6); }); }
    else if (a.type === 'light') { label = a.label; act = () => start(a.time, () => { a.done = true; if (a.torch) this.torch = true; else this.lit = true; Sound.play('ok'); }); }
    else if (a.type === 'bike') { label = $t('Hop on the bike'); act = () => start(.45, () => { p.bike = true; a.done = false; a.px = -999; a.py = -999; Sound.play('ok'); this.sayNow($t('Ding ding!'), 1); }); }
    else if (a.type === 'climb') {
      const big = { F: [$t('Climb over the fence'), .75], W: [$t('Climb through the window'), 1.1], J: [$t('Force the door'), 1.8] }[a.ch]; label = big[0];
      act = () => { start(big[1] * (Save.perk('hurdle') ? .5 : 1), () => { if (a.ch === 'J') { Sound.play('chop'); } }); Object.assign(this.busy, { climb: 1, fx: p.x, fy: p.y, ex: a.ox * 16 + 8, ey: a.oy * 16 + 11 }); };
    } else if (a.type === 'rack') {
      const it = ITEMS[a.id], v = { item: it.name }; if (this.held.includes(a.id)) { label = $t('Put the {item:low} back', v); act = () => { this.held.splice(this.held.indexOf(a.id), 1); Sound.play('click'); }; }
      else if (this.load.includes(a.id) || this.preload.includes(a.id)) { label = $t('The {item:low} is on the truck', v); info = true; }
      else if (this.used() + it.size > this.capacity) { label = $t('No room left on the truck for the {item:low}', v); act = () => Sound.play('bad'); info = true; }
      else if (this.heldSize() + it.size > this.arms) { label = it.size > 1 && this.held.length ? $t('You need both arms for the {item:low}', v) : $t('Your arms are full. Bring that to the truck first'); act = () => Sound.play('bad'); info = true; }
      else { label = $t(it.size > 1 ? 'Take the {item:low} (2 slots)' : 'Take the {item:low}', v); act = () => { this.held.push(a.id); Sound.play('gear'); }; }
    } else if (a.type === 'truck') {
      if (this.held.length) { const [a, b] = this.held.map(i => ITEMS[i].name); label = $t(this.held.length > 2 ? 'Put everything on the truck' : b ? 'Put the {a:low} and the {b:low} on the truck' : 'Put the {a:low} on the truck', { a, b }); act = () => start(.4, () => { this.load.push(...this.held); this.held = []; Sound.play('load'); Game.bump(1); }); }
      else { label = this.load.length + this.preload.length ? $t('Check the load and drive off') : $t('The truck is empty. Drive off?'); act = () => this.openLoad(); }
    }
    UI.prompt(label, null, info); if (go && act) act();
  }
  wear(k) { this.p.gear[k] = 1; Sound.play('gear'); UI.gear(this.p.gear); for (let i = 0; i < 8; i++) this.parts.push({ x: this.p.x, y: this.p.y - 10, vx: rnd.range(-40, 40), vy: rnd.range(-50, 10), t: .4, c: C.yellow }); const left = Object.keys(GEAR).filter(g => !this.p.gear[g]); if (!left.length) { this.sayNow($t('Fully dressed. Go!'), 1.4); if (this.mi < 3) UI.toast($t('Now the equipment: red arrows in the station mark what the chief would take. You can carry {n} slot at once.|Now the equipment: red arrows in the station mark what the chief would take. You can carry {n} slots at once.', { n: this.arms }), 6); } }

  /* ----- loading the truck: carry things from the station rack ----- */
  openLoad() { this.loadOpen = true; Sound.play('door'); this.p.vx = this.p.vy = 0; UI.openLoadout(this); }
  closeLoad() { this.loadOpen = false; UI.closeLoadout(); }
  heldSize() { return this.held.reduce((s, i) => s + ITEMS[i].size, 0); }
  used() { return this.load.concat(this.held).reduce((s, i) => s + ITEMS[i].size, 0); }
  unload(id) { this.load.splice(this.load.indexOf(id), 1); Sound.play('click'); UI.openLoadout(this); }
  mark(id) { return this.ms.rec.includes(id) && (this.mi < 9 || Save.perk('hunch')) ? C.red : Save.perk('hunch') && this.ms.useful.includes(id) ? C.sky : null; }
  lookAt(a, dt) { const id = a && a.type === 'rack' ? a.id : null; if (id !== this.look) { this.look = id; this.lookT = 0; } else if (id && (this.lookT += dt) > .7 && this.lookT < 9) { this.lookT = 9; UI.toast(ITEMS[id].name + ': ' + ITEMS[id].desc, 3); } }
  drawSlots(c, x, y) { // what is on the truck, and how much room is left
    const n = this.capacity, w = n * 17 + 3, X = Math.round(x - w / 2); R(c, C.black, X, y, w, 20); for (let i = 0; i < n; i++) R(c, '#3a4466', X + 2 + i * 17, y + 2, 16, 16); let k = 0;
    for (const id of this.load.concat(this.held)) { const s = ITEMS[id].size, on = this.load.includes(id), q = X + 2 + k * 17; R(c, on ? C.green : '#8a6a2a', q, y + 2, s * 17 - 1, 16); blit(c, icon(id), q + (s * 17 - 1) / 2, y + 18, false, on ? 1 : .6); k += s; }
  }
  depart() {
    if (this.done) return; if (!this.load.length && !this.preload.length && !this.warnedEmpty) { this.warnedEmpty = true; Sound.play('bad'); UI.toast($t('There is nothing on the truck! Press again to leave anyway.'), 3.2); return; }
    const missing = Object.keys(GEAR).filter(k => !this.p.gear[k]);
    if (missing.length && !this.warned) { this.warned = true; Sound.play('bad'); UI.toast($t('You are missing: {list}. Press again to leave anyway.', { list: missing.map(k => Lang.form(GEAR[k].name, 'low')).join(', ') }), 3.2); return; }
    this.done = true; UI.closeLoadout(); Sound.play('ok'); const skipped = this.chores.filter(c => !c.done).map(c => c.skip);
    const run = { mi: this.mi, t1: this.t, par1: this.par, gear: { ...this.p.gear }, load: this.preload.concat(this.load), cookies: this.cookies, chores: this.chores.length, choresDone: this.chores.filter(c => c.done).length, skipped, missing, outfit: this.map.outfit };
    UI.wipe(() => Game.setScene(new Phase2(run)));
  }

  updateNpcs(dt) {
    const p = this.p, m = this.map;
    for (const n of this.npcs) {
      n.t -= dt; n.say -= dt;
      if (n.wander && !n.seat) { if (n.t <= 0) { n.t = rnd.range(1, 3.5); const a = rnd.range(0, TAU), r = n.wander * 16; n.gx = n.hx + Math.cos(a) * r; n.gy = n.hy + Math.sin(a) * r; } if (n.gx !== undefined) { const d = dist(n.x, n.y, n.gx, n.gy); if (d > 3) { const vx = (n.gx - n.x) / d * 26 * dt, vy = (n.gy - n.y) / d * 26 * dt; if (!this.hitSolid(n.x + vx, n.y + vy)) { n.x += vx; n.y += vy; n.walk += dt * 6; n.dir = Math.abs(vx) > Math.abs(vy) ? (vx < 0 ? 1 : 2) : (vy < 0 ? 3 : 0); } else n.gx = undefined; } } }
      const d = dist(p.x, p.y, n.x, n.y);
      if (d < 11 && !n.seat && !n.cat) { const k = (11 - d) / Math.max(d, .1), px = (n.x - p.x) * k * .8, py = (n.y - p.y) * k * .8; if (!this.hitSolid(n.x + px, n.y + py)) { n.x += px; n.y += py; } p.vx *= .8; p.vy *= .8; }
      if (d < (n.seat ? 15 : 24) && this.alarm && n.say < -3 && n.lines) { n.say = 1.5; n.line = rnd.pick(n.lines); }
    }
  }
  updateTraffic(dt) {
    const p = this.p, H = this.map.h * 16;
    for (const c of this.traffic) { const x = (this.map.street + (c.lane ? 3 : 1)) * 16, ahead = c.v > 0 ? p.y - c.y : c.y - p.y, block = Math.abs(p.x - x) < 17 && ahead > 0 && ahead < 48; c.honk -= dt; if (block) { if (c.honk <= 0) { c.honk = 1.4; Sound.play('beep'); } } else c.y += c.v * dt; if (c.y > H + 60) c.y = -60; if (c.y < -60) c.y = H + 60; c.stop = block; }
  }

  draw(c) {
    const m = this.map, sh = this.shakeOff(), cx = Math.round(this.cam.x + sh[0]), cy = Math.round(this.cam.y + sh[1]), p = this.p; this.cx = cx; this.cy = cy;
    R(c, '#2c5e3c', 0, 0, VIEW.w, VIEW.h); c.save(); c.translate(-cx, -cy); c.drawImage(this.bg, 0, 0);
    c.globalAlpha = .4; for (const [x, y] of this.prints) R(c, this.ms.home === 'renovate' ? C.mauve : '#8fd6ff', x - 2, y - 1, 3, 2); c.globalAlpha = 1;
    // truck
    const t = m.truck; blit(c, truckSide(this.loadOpen || this.load.length ? 1 : 0, this.alarm ? (Game.time * 4 | 0) % 2 + 1 : 0), t.x, t.y + 3);
    // gear lying around
    for (const a of m.acts) {
      if (a.done || a.px < 0) continue; const X = a.x * 16 + 8, Y = a.y * 16 + 12, bob = this.alarm ? Math.sin(Game.time * 5 + a.x) * 1.5 : 0;
      if (a.type === 'gear' && !p.gear[a.k]) { c.globalAlpha = .3; R(c, C.black, X - 6, Y, 12, 2); c.globalAlpha = 1; blit(c, icon(GEAR[a.k].icon), X, Y + bob); if (this.alarm) { R(c, C.yellow, X - 1, Y - 26 + bob, 3, 3); R(c, C.yellow, X, Y - 23 + bob, 1, 2); } }
      if (a.type === 'chore' && this.alarm) { R(c, C.dark, X - 5, Y - 23 + bob, 10, 11); blit(c, icon('cookie'), X, Y - 10 + bob); }
      if (a.type === 'bike') this.drawBike(c, X, Y);
      if (a.type === 'rack') { const here = !this.held.includes(a.id) && !this.load.includes(a.id) && !this.preload.includes(a.id); blit(c, icon(a.id), X, Y - 1, false, here ? 1 : .18); if (here && this.alarm) { const k = this.mark(a.id); if (k) { const by = Y - 27 + bob | 0; R(c, C.black, X - 4, by - 1, 9, 7); R(c, k, X - 3, by, 7, 2); R(c, k, X - 2, by + 2, 5, 1); R(c, k, X - 1, by + 3, 3, 1); R(c, k, X, by + 4, 1, 1); } } }
    }
    if (this.alarm) this.drawSlots(c, t.x, t.y - 62);
    if (this.bikeAt) this.drawBike(c, ...this.bikeAt);
    const list = this.npcs.map(n => ({ y: n.y, n })); list.push({ y: p.y, p: 1 }); list.sort((a, b) => a.y - b.y);
    for (const e of list) {
      if (e.n) { const n = e.n; if (n.cat) { blit(c, catSprite('sit'), n.x, n.y + 2); continue; } R(c, 'rgba(24,20,37,.25)', n.x - 5, n.y, 10, 2); blit(c, topDude(CAST[n.look], n.seat ? 3 : n.dir, n.walk & 3), n.x, n.y + (n.seat ? -2 : 1)); }
      else {
        const look = heroLook({ ...OUTFITS[m.outfit], gear: p.gear }); R(c, 'rgba(24,20,37,.3)', p.x - 5, p.y, 10, 2);
        if (this.stuck > 0 || (m.stuck && !this.alarm)) { blit(c, topDude(look, 0, 0), p.x, p.y + 1); if (!this.alarm && m.groggy) txt(c, 'z'.repeat(1 + (Game.time * 1.5 | 0) % 3), p.x + 8, p.y - 28, C.white); }
        else if (p.stun > 0) { c.save(); c.translate(p.x, p.y - 4); c.rotate(p.dir === 1 ? -1.5 : 1.5); blit(c, topDude(look, 0, 0), 0, 8); c.restore(); for (let i = 0; i < 3; i++) R(c, C.yellow, p.x + Math.cos(Game.time * 8 + i * 2) * 9, p.y - 14 + Math.sin(Game.time * 8 + i * 2) * 3, 2, 2); }
        else { if (p.bike) this.drawBike(c, p.x, p.y + 4); const moving = Math.hypot(p.vx, p.vy) > 12 && !p.bike; blit(c, topDude(look, p.dir, moving ? p.walk & 3 : 0), p.x, p.y + (p.bike ? -4 : 1)); this.held.forEach((id, i) => blit(c, icon(id), p.x + (i - (this.held.length - 1) / 2) * 13, p.y - 21 - (moving ? p.walk & 1 : 0))); }
      }
    }
    for (const q of this.traffic) { const x = (m.street + (q.lane ? 3 : 1)) * 16; drawStack(c, vehicleStack('car', q.col), x, q.y, q.v > 0 ? Math.PI : 0); if (q.stop) txt(c, $t('honk!'), x, q.y - 28, C.white, .5, C.black); }
    c.drawImage(this.over, 0, 0);
    for (const q of this.parts) R(c, q.c, q.x, q.y, 2, 2);
    c.restore();
    if (this.dimmed()) { const L = [], amb = this.lit ? .8 : m.dark, r = this.torch ? 96 : this.lit ? 170 : m.dark < .4 ? 52 : 70; L.push([p.x - cx, p.y - cy - 8, r, 255, 235, 200]); L.push([t.x - cx, t.y - cy - 20, 90, 200, 200, 235]); for (const q of [4.5, 9, 13]) L.push([(m.lotX + q) * 16 - cx, 4 * 16 - cy, 74, 235, 225, 200]); for (let y = 2; y < m.h; y += 5) L.push([(m.street - .5) * 16 - cx, y * 16 - cy, 46, 230, 190, 120]); if (this.ms.home === 'tv') L.push([20 * 16 - cx, 12 * 16 - cy, 60 + Math.sin(Game.time * 9) * 5, 120, 180, 255]); if (this.ms.home === 'cinema') L.push([12 * 16 - cx, 4 * 16 - cy, 130 + Math.sin(Game.time * 7) * 6, 150, 180, 230]); if (m.lanterns) for (let x = 20; x < 520; x += 66) L.push([x - cx, 64 - cy, 44, 255, 170, 70]); for (const a of m.acts) if (a.type === 'gear' && !p.gear[a.k] && this.alarm) L.push([a.x * 16 + 8 - cx, a.y * 16 + 6 - cy, 20, 200, 180, 90]); const v = Math.round(34 + amb * 175); drawLighting(c, `rgb(${v * .75 | 0},${v * .8 | 0},${Math.min(255, v + 40)})`, L); }
    if (m.rain) { c.globalAlpha = .4; for (let i = 0; i < 70; i++) { const x = (hash2(i, 1) * 700 - Game.time * 90) % VIEW.w, y = (hash2(i, 2) * 300 + Game.time * 420) % VIEW.h, wx = ((x + VIEW.w) % VIEW.w + cx) >> 4, wy = (y + cy) >> 4; if (OUTDOOR.has(m.at(wx, wy))) R(c, C.silver, (x + VIEW.w) % VIEW.w, y, 1, 5); } c.globalAlpha = 1; }
    // labels above everything
    for (const n of this.npcs) if (n.say > 0) bubble(c, n.line, n.x - cx, n.y - cy - 22, 100, 0);
    if (this.say) bubble(c, this.say.s, p.x - cx, p.y - cy - 24, 120, 0);
    if (this.alarm) this.pointers(c, cx, cy);
    if (this.alarm && this.t < 1.2 && (this.t * 6 | 0) % 2 === 0) { c.globalAlpha = .25; R(c, C.hot, 0, 0, VIEW.w, VIEW.h); c.globalAlpha = 1; }
  }
  dimmed() { return this.map.night; }
  shakeOff() { return Game.shake > 0 ? [rnd.range(-1, 1) * Game.shake * .5, rnd.range(-1, 1) * Game.shake * .5] : [0, 0]; }
  drawBike(c, x, y) { x = Math.round(x); y = Math.round(y); for (const d of [-6, 6]) { R(c, C.black, x + d - 3, y - 5, 6, 6); R(c, C.silver, x + d - 2, y - 4, 4, 4); } R(c, C.sky, x - 6, y - 6, 12, 2); R(c, C.sky, x + 4, y - 9, 2, 4); R(c, C.black, x + 3, y - 10, 5, 1); R(c, C.black, x - 6, y - 9, 5, 2); }
  /* arrows at the screen edge for things that are out of view */
  pointers(c, cx, cy) {
    const m = this.map, p = this.p, pts = m.acts.filter(a => a.type === 'gear' && !p.gear[a.k]).map(a => [a.x * 16 + 8, a.y * 16 + 6, GEAR[a.k].icon]); if (!pts.length) pts.push(this.held.length || this.load.length ? [m.truck.x, m.truck.y - 20, 'hydrant'] : [m.rackAt[0] * 16, m.rackAt[1] * 16, 'ladder']);
    for (const [x, y, ic] of pts) {
      const sx = x - cx, sy = y - cy; if (sx > 8 && sx < VIEW.w - 8 && sy > 8 && sy < VIEW.h - 8) continue;
      const ex = clamp(sx, 14, VIEW.w - 14), ey = clamp(sy, 34, VIEW.h - 40); R(c, C.black, ex - 10, ey - 10, 20, 20); R(c, C.yellow, ex - 9, ey - 9, 18, 18); blit(c, icon(ic), ex, ey + 9);
      const a = Math.atan2(sy - ey, sx - ex); R(c, C.yellow, ex + Math.cos(a) * 13 - 1, ey + Math.sin(a) * 13 - 1, 3, 3);
    }
  }
}
