'use strict';
/* Phase 3 – on site. Side view with the physics grid from sim.js. Levels live in sites.js. */
const DOOR_HITS = 5, DOOR_FORCE = 60, DOOR_BEAT = 1.3, DOOR_HURT = .8; // locked doors: swings with the axe, seconds without it, seconds per push, health per push
const forceTime = () => DOOR_FORCE; // the place for a skill that makes it faster
const WATER_T = 12; // seconds: water flies until it lands, this is only a safety net
const CANNON_V = 400; // speed of the cannon's jet: it reaches further than the hose at full power (370)
const TRUCK_X = 58, SHEET_X = 134, REACH = 36, WORN = ['scba', 'hazmat', 'thermal'], REFILL = ['foam', 'co2', 'absorb'], PLACE = ['ladder', 'blanket', 'cushion', 'fan', 'monitor', 'pump', 'cones'];

class Phase3 {
  constructor(run) {
    this.run = run; this.mi = run.mi; this.ms = run.train || MISSIONS[run.mi]; this.site = run.train ? run.train.site() : SITES[this.ms.site](); const S = this.site; this.sim = S.sim; this.t = 0; this.done = false; this.endT = 0; this.faints = 0; this.shocks = 0;
    const g = run.gear; this.coat = [1, .75, .55][Save.up('coat')] * (g.J ? 1 : 1.7) * (g.T ? 1 : 1.3); this.p = { x: 118, y: S.G * 4, vx: 0, vy: 0, face: 1, ground: true, mode: 'walk', crouch: false, hp: 100, lungs: 100, walk: 0, inv: 0, tilt: 0, fall: 0, recoil: 0 };
    this.stock = run.load.slice(); this.sheet = run.load.map(id => ({ id })); this.laid = 0; this.truckX = TRUCK_X; this.away = false; /* title screen: the truck is still on its way */ this.layoutSheet(); this.setTape(); this.hands = []; this.cur = 0; this.worn = {}; this.air = this.airMax = 100 * [1, 1.4, 1.9][Save.up('air')]; this.maxHands = Save.up('belt') ? 3 : 2;
    this.tank = this.tankMax = 100 * [1, 1.4, 1.9][Save.up('tank')]; this.always = false; this.hoseFrom = null; this.lines = []; this.hoses = 3; this.truckDev = { kind: 'truck' }; this.hydrantDev = { kind: 'hydrant' }; this.flow = 1; this.parts = 2; this.crew = [{ who: 'theo', x: 122 }]; if (this.mi > 1 || run.train) this.crew.push({ who: 'hilda', x: 0, flip: true }); for (const m of this.crew) Object.assign(m, { wet: 0, foam: 0, n: 0, sayT: 0, hit: 0, wait: 0 }); this.hoseLen = 660 * [1, 1.35, 1.8][Save.up('hoselen')];
    this.grit = new Map(); this.uses = { foam: 100, co2: 100, blanket: 2, medkit: 3, treats: 5, absorb: 100, cones: 1 }; this.drops = []; this.fx = []; this.busy = null; this.mini = null; this.placed = []; this.cloths = []; this.treats = []; this.backup = []; this.carry = null; this.cam = 0; this.fade = 1; this.says = [];
    this.vict = S.victims; this.objs = S.objectives; this.truckOpen = false; this.calls = 0; this.acc = 0; this.wind2 = Save.perk('wind'); this.rope = []; this.quietT = 0; this.tipT = 3; this.tipN = -1; this.lateBy = Math.max(0, (run.t1 + run.t2) - (run.par1 + run.par2));
    if (run.calm) { this.sim.burn.fill(0); this.sim.temp.fill(20); S.pre = 0; } /* the title screen lights its own fire */ this.buildLayers(); this.sim.start(); const pre = S.pre + clamp(this.lateBy * .4, 0, 14) - (Save.data.opt.relaxed ? S.pre * .5 : 0); this.t = -pre; for (let i = 0; i < pre * 30; i++) { S.tick(this, 1 / 30, true); this.sim.step(); this.t += 1 / 30; } this.t = 0; if (run.train) S.begin(this); this.handleEvents(true); this.preBurn();
  }
  enter() {
    Sound.music('site'); UI.hud('p3'); if (this.run.train) UI.hud('p3'); else UI.banner(this.ms.title, this.lateBy > 8 ? $t('You are {n} second late – the fire had time to grow.|You are {n} seconds late – the fire had time to grow.', { n: Math.round(this.lateBy) }) : $t('On site. The crew lays out your equipment.'), 2.6); UI.setTimer(null); UI.phoneShow(this.ms, this.ms.info.length, false); UI.objectives(this.objs); UI.tools(this); UI.bars(this); if (this.run.train) Training.intro(this);
    if (this.run.missing.length) this.speak('hilda', this.run.missing.length > 2 ? $t('Is that... your PYJAMAS?') : $t('No {gear:low}? Be careful in there!', { gear: GEAR[this.run.missing[0]].name }), 4);
  }
  exit() { Sound.stopLoops(); UI.closeTruck(); UI.prompt(null); }
  theo(text) { const m = this.crew[0]; m.say = text; m.sayT = 7; m.wait = 1; Sound.play('msg'); }
  /* Theo puts something new on the sheet and tells you why */
  bring(id, text) { if (!this.sheet.some(q => q.id === id)) { this.sheet.push({ id }); this.stock.push(id); this.layoutSheet(); } this.theo(text); }
  speak(who, text, t = 4) { UI.radio(who, text, t); }

  /* ---------- layers ---------- */
  buildLayers() {
    const S = this.site, W = S.w * 4, H = S.h * 4; [this.bgCv, this.bgC] = mkCanvas(W, H); [this.fgCv, this.fgC] = mkCanvas(W, H); [this.sootCv, this.sootC] = mkCanvas(S.w, S.h); S.paintBg.forEach(f => f(this.bgC));
    for (let i = 0; i < this.sim.mat.length; i++) this.paintCell(i); S.paintFg.forEach(f => f(this.fgC)); this.sim.dirty.clear();
    this.fw = S.w * 2; this.fh = S.h * 2; this.flame = new Uint8Array(this.fw * this.fh); this.ovW = 0; this.sootIm = this.sootC.createImageData(S.w, S.h);
  }
  paintCell(i) {
    const s = this.sim, w = s.w, x = i % w, y = i / w | 0, m = s.mat[i], c = this.fgC, X = x * 4, Y = y * 4, h = hash2(x, y), n = MATS[m].n, up = y > 0 ? s.mat[i - w] : 0, px = (col, a, b, d = 1, e = 1) => R(c, col, X + a, Y + b, d, e);
    if (m === M.air || m === M.ash) { c.clearRect(X, Y, 4, 4); return; }
    switch (n) {
      case 'brick': { const st = this.site.brick || ['#b5574a', '#8f3f38', '#c96b5b']; px(st[0], 0, 0, 4, 4); px(st[1], 0, 3, 4, 1); px(st[1], (y % 2 ? 1 : 3), 0, 1, 3); if (h < .25) px(st[2], 0, 0, 2, 1); break; }
      case 'stone': px('#8b95a7', 0, 0, 4, 4); px('#747f93', 0, 3, 4, 1); if (h < .3) px('#a3adbe', 1, 1, 2, 1); if (h > .8) px('#747f93', 2, 1, 1, 1); break;
      case 'earth': { const top = !BLOCK[up] && up !== M.char; const grassy = this.site.turf !== 'road'; px('#7a4b35', 0, 0, 4, 4); if (h < .2) px('#5f3a2c', 1, 1, 2, 2); if (h > .85) px('#916045', 2, 2, 1, 1); if (top) { if (grassy) { px('#63c74d', 0, 0, 4, 2); px('#3e8948', 0, 2, 4, 1); if (h < .5) px('#8fe07a', 1, 0, 1, 1); } else { px('#8b95a7', 0, 0, 4, 1); px('#5a6276', 0, 1, 4, 3); } } else if (!grassy && y < this.site.G + 4) { px('#4d5569', 0, 0, 4, 4); if (h < .2) px('#5a6276', 1, 1, 2, 1); } break; }
      case 'floor': px('#a9714b', 0, 0, 4, 4); px('#c98f5e', 0, 0, 4, 1); px('#8a5a3c', 0, 3, 4, 1); if (x % 5 === 0) px('#8a5a3c', 0, 0, 1, 4); break;
      case 'beam': px('#8d5a3b', 0, 0, 4, 4); px('#a86f4a', 0, 0, 1, 4); px('#6e4330', 3, 0, 1, 4); if (h < .2) px('#6e4330', 1, 1, 1, 2); break;
      case 'roof': case 'fill': { const rc = this.site.roof || [C.rust, C.wine, C.orange]; px(rc[0], 0, 0, 4, 4); px(rc[1], 0, 3, 4, 1); px(rc[1], (y % 2 ? 0 : 2), 1, 1, 3); if (h < .3) px(rc[2], 1, 0, 2, 1); break; }
      case 'glass': px('#9fe3f5', 1, 0, 2, 4); px('#ffffff', 1, y % 3, 1, 1); px('#5a6988', 0, 0, 1, 4); px('#5a6988', 3, 0, 1, 4); break;
      case 'door': px('#9c4b36', 0, 0, 4, 4); px('#733e39', 0, 0, 1, 4); px('#733e39', 3, 0, 1, 4); if (y % 4 === 0) px('#be6a4a', 1, 0, 2, 1); break;
      case 'metal': px('#8b9bb4', 0, 0, 4, 4); px('#c0cbdc', 0, 0, 4, 1); px('#5a6988', 0, 3, 4, 1); break;
      case 'char': px('#2a2230', 0, 0, 4, 4); px('#181425', h * 3 | 0, 1, 1, 2); if (h < .3) px('#4b4150', 1, 0, 2, 1); break;
      case 'plat': px('#a9714b', 0, 0, 4, 2); px('#d09a6a', 0, 0, 4, 1); px('#733e39', 0, 2, 4, 1); break;
      case 'branch': px('#733e39', 0, 0, 4, 3); px('#b86f50', 0, 0, 4, 1); break;
      case 'trunk': case 'log': { const B = this.site.bark; if (B && B.has(i)) { // round trunk: light above, dark below, pale wood where it was cut
        const v = B.get(i), q = v < .2 ? ['#a0664a', '#b97a56'] : v < .75 ? ['#7d4a37', '#a0664a'] : ['#5c332b', '#7d4a37']; px(q[0], 0, 0, 4, 4); if (h < .5) px(q[1], h * 5 | 0, h * 7 | 0, 2, 1); if (h > .6) px('#5c332b', 1, 2, 2, 1); const gone = k => B.has(k) && s.mat[k] !== M.log;
        const edge = '#3d2630', L = gone(i - 1), Rr = gone(i + 1), U = gone(i - w), D = gone(i + w), open = k => !B.has(k); if (open(i - w)) px(edge, 0, 0, 4, 1); if (open(i + w)) px(edge, 0, 3, 4, 1); if (open(i - 1)) px(edge, 0, 0, 1, 4); if (open(i + 1)) px(edge, 3, 0, 1, 4); if (L) px(C.sand, 0, 0, 2, 4); if (Rr) px(C.sand, 2, 0, 2, 4); if (U) px(C.sand, 0, 0, 4, 2); if (D) px(C.sand, 0, 2, 4, 2); if (x === this.site.butt && v > .1 && v < .9) px(C.sand, 1, 1, 2, 2); break; }
        px('#7d4a37', 0, 0, 4, 4); px('#5c332b', 0, 3, 4, 1); if (h < .4) px('#5c332b', h * 9 | 0, 1, 1, 1); if (h > .7) px('#a0664a', 1, 0, 2, 1); break; }
      case 'rubble': px('#7b8396', 0, 0, 4, 4); px('#5a6276', h * 3 | 0, 2, 2, 2); px('#a3adbe', 1, 0, 2, 1); break;
      case 'hay': px('#e2b03f', 0, 0, 4, 4); px('#c08a2a', h * 4 | 0, 1, 1, 2); px('#ffd977', h * 7 % 4 | 0, 0, 1, 1); if (y % 4 === 3) px('#a8741f', 0, 3, 4, 1); break;
      case 'leaf': { const auto = this.site.autumn && this.site.autumn(x, y); const a = auto ? ['#d77643', '#be4a2f', '#feae34'] : ['#3e8948', '#265c42', '#63c74d']; px(a[0], 0, 0, 4, 4); px(a[1], h * 4 | 0, 2, 2, 2); if (h < .55) px(a[2], h * 5 | 0, 0, 2, 1); break; }
      case 'grass': c.clearRect(X, Y, 4, 4); for (let k = 0; k < 4; k++) { const q = hash2(x, y, k), hh = 1 + (q * 4 | 0); px(k % 2 ? '#c9a23c' : '#a8b545', k, 4 - hh, 1, hh); } break;
      case 'grease': px('#f2c14e', 0, 0, 4, 4); px('#fff0b0', 1, 0, 2, 1); break;
      case 'oil': c.clearRect(X, Y, 4, 4); px('#231c3a', 0, 2, 4, 2); px('#6b4a8f', h * 3 | 0, 2, 2, 1); break;
      case 'chem': c.clearRect(X, Y, 4, 4); px('#7fd13b', 0, 1, 4, 3); px('#d8ff8a', h * 3 | 0, 1, 1, 1); break;
      case 'plastic': px(C.flame, 0, 0, 4, 4); px(C.amber, 1, 0, 2, 3); px(C.yellow, 1, 1, 1, 1); break;
      default: px('#b86f50', 0, 0, 4, 4);
    }
  }
  preBurn() { const s = this.sim; for (let i = 0; i < s.mat.length; i++) if (s.burn[i] > 0) this.charDots(i, 4); for (const i of s.dirty) this.paintCell(i); s.dirty.clear(); }
  charDots(i, n) { const x = (i % this.sim.w) * 4, y = (i / this.sim.w | 0) * 4; this.fgC.globalCompositeOperation = 'source-atop'; for (let k = 0; k < n; k++) R(this.fgC, k % 3 ? '#2a2230' : '#3e2731', x + (Math.random() * 4 | 0), y + (Math.random() * 4 | 0)); this.fgC.globalCompositeOperation = 'source-over'; }

  /* ---------- collision ---------- */
  free(x, y, h) { const s = this.sim, x0 = Math.floor((x - 4) / 4), x1 = Math.floor((x + 3.9) / 4), y0 = Math.floor((y - h) / 4), y1 = Math.floor((y - .1) / 4); for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) if (s.blockAt(i, j)) return false; return true; }
  floorAt(x, y, drop) { const s = this.sim, j = Math.floor(y / 4), top = Math.abs(y - j * 4) < .6; for (let i = Math.floor((x - 4) / 4); i <= Math.floor((x + 3.9) / 4); i++) { if (s.blockAt(i, j)) return 1; if (top && !drop && s.platAt(i, j)) return 2; } return 0; }
  bodyMove(b, h, dt, drop) { // moves b.x/b.y by its velocity; 1px steps
    let nx = b.vx * dt + (b.rx || 0); const sx = Math.trunc(nx); b.rx = nx - sx; for (let k = 0; k < Math.abs(sx); k++) { const d = sign(sx); if (this.free(b.x + d, b.y, h)) { b.x += d; if (b.ground && !this.floorAt(b.x, b.y, false)) for (const q of [4, 8]) if (this.floorAt(b.x, b.y + q, false) && this.free(b.x, b.y + q, h)) { b.y += q; break; } } else { let ok = false; if (b.ground) for (const q of [4, 8]) if (this.free(b.x + d, b.y - q, h)) { b.x += d; b.y -= q; ok = true; break; } if (!ok) { b.vx = 0; break; } } }
    let ny = b.vy * dt + (b.ry || 0); const sy = Math.trunc(ny); b.ry = ny - sy; b.ground = false; if (sy >= 0) { for (let k = 0; k <= sy; k++) { if (this.floorAt(b.x, b.y, drop)) { b.ground = true; b.y = Math.round(b.y); b.vy = 0; b.ry = 0; break; } if (k < sy) b.y += 1; } } else for (let k = 0; k < -sy; k++) { if (this.free(b.x, b.y - 1, h)) b.y -= 1; else { b.vy = 0; break; } }
    b.x = clamp(b.x, 5, this.site.w * 4 - 6);
  }

  /* ---------- update ---------- */
  toolsOff() { this.hoseOn = this.sprayOn = this.sawOn = false; Sound.loop('spray', 0); Sound.loop('saw', 0); }
  update(dt) {
    if (this.fade > 0 && !this.fainting) this.fade = Math.max(0, this.fade - dt * 2); if (this.truckOpen) dt *= .3; const S = this.site, sim = this.sim; this.t += dt;
    this.acc += dt; let n = 0; while (this.acc >= 1 / 30 && n < 3) { this.acc -= 1 / 30; n++; S.tick(this, 1 / 30, false); this.stepPlaced(1 / 30); sim.step(); this.stepGrit(1 / 30); this.stepFlame(); this.stepEmbers(1 / 30); this.handleEvents(); } if (n === 3) this.acc = 0;
    if (this.done) { this.endT += dt; if (this.endT > 2.6 && !this.left) { this.left = true; this.finish(); if (Game.paused) return; } } else this.t3 = this.t;
    if (this.laid < this.sheet.length && this.t > .3 + this.laid * .16) { this.laid++; Sound.play('load'); }
    this.updatePlayer(dt); this.updateDrops(dt); this.updateVictims(dt); this.updateFx(dt); this.updateCrew(dt); this.updateBackup(dt); this.updateRope(dt); this.stepEvent(dt);
    if (!this.touchPlan) this.cam = lerp(this.cam, clamp(this.p.x + this.p.face * 34 - VIEW.w / 2, 0, S.w * 4 - VIEW.w), Math.min(1, dt * 4));
    if (!this.done) this.checkGoals(dt); if (this.run.train) Training.tick(this); else this.tips(dt); UI.bars(this); UI.toolState(this);
    Sound.loop('fire', clamp(sim.burning / 160, 0, 1)); Sound.loop('pump', this.placed.some(q => q.kind === 'pump' || q.kind === 'fan') ? .7 : 0);
  }
  handleEvents(silent) {
    const e = this.sim.events; let steam = 0; for (let k = 0; k < e.length; k += 3) { const x = e[k + 1] * 4 + 2, y = e[k + 2] * 4 + 2; if (silent) continue; if (e[k] === 1 && steam++ < 8) { this.fx.push({ k: 'steam', x, y, vx: rnd.range(-8, 8), vy: -26, t: .9 }); } else if (e[k] === 2 && Math.random() < .3) this.fx.push({ k: 'ember', x, y, vx: rnd.range(-20, 20), vy: rnd.range(-40, -10), t: 1.2 }); else if (e[k] === 3) { this.glassFx(x, y); } else if (e[k] === 4) this.greaseBoom(x, y); else if (e[k] === 5) this.chemBoom(x, y); } if (steam && Math.random() < .3) Sound.play('steam'); e.length = 0;
    for (const i of this.sim.dirty) this.paintCell(i); this.sim.dirty.clear();
  }
  glassFx(x, y) { if (this.gT !== undefined && this.t - this.gT < .1) return; this.gT = this.t; Sound.play('glass'); for (let i = 0; i < 9; i++) this.fx.push({ k: 'bit', c: C.cyan, x, y: y + rnd.range(-8, 8), vx: rnd.range(-50, 50), vy: rnd.range(-60, 10), t: .8 }); }
  greaseBoom(x, y) {
    if (this.boomT && this.t - this.boomT < 1.2) return; this.boomT = this.t; Sound.play('boom'); Game.bump(9); const cx = x / 4 | 0, cy = y / 4 | 0, s = this.sim; for (let j = -7; j <= 2; j++) for (let i = -6; i <= 6; i++) if (Math.hypot(i, j) < 7 && s.ok(cx + i, cy + j)) { const k = s.i(cx + i, cy + j); s.temp[k] += 260; if (Math.random() < .35) s.ignite(cx + i, cy + j); }
    for (let i = 0; i < 40; i++) this.fx.push({ k: 'ember', x, y, vx: rnd.range(-110, 110), vy: rnd.range(-140, -10), t: rnd.range(.5, 1.3) }); if (dist(this.p.x, this.p.y - 10, x, y) < 70) this.hurt(26, 'burn'); UI.toast($t('WATER ON GREASE! Never do that. Use the blanket or foam.'), 4);
  }
  chemBoom(x, y) { if (this.boomT && this.t - this.boomT < .8) return; this.boomT = this.t; Sound.play('boom'); Game.bump(5); const s = this.sim, cx = x / 4 | 0, cy = y / 4 | 0; for (let j = -5; j <= 0; j++) for (let i = -5; i <= 5; i++) if (!s.blockAt(cx + i, cy + j)) { const k = s.i(cx + i, cy + j); s.smoke[k] = 1.1; s.tox[k] = 1; } UI.toast($t('It reacts with water! Use foam or oil binder.'), 3.5); }

  hurt(n, kind) {
    const p = this.p; if (p.inv > 0 && kind !== 'smoke' && kind !== 'heat') return; p.hp -= n * (Save.data.opt.relaxed ? .6 : 1); if (kind !== 'heat' && kind !== 'smoke') { p.inv = .8; Sound.play('hurt'); Game.bump(4); if (this.busy) { UI.toast($t('Ouch! Interrupted. Try again.'), 1.6); this.busy = null; } } if (p.hp <= 0) this.faint();
  }
  faint() {
    if (this.fainting || this.done) return; if (this.wind2) { this.wind2 = false; this.p.hp = 45; this.p.lungs = 60; UI.toast($t('Second wind! Back on your feet.'), 3); Sound.play('ok'); return; }
    this.busy = null; this.toolsOff(); this.fainting = 1.6; this.faints++; Sound.play('bad'); this.dropVictim();
  }
  updateFaint(dt) { this.fainting -= dt; this.fade = clamp(1.6 - this.fainting, 0, 1); if (this.fainting <= 0) { const p = this.p; this.fainting = 0; p.x = 118; p.y = this.site.G * 4; p.vx = p.vy = 0; p.mode = 'walk'; p.hp = 70; p.lungs = 100; this.air = Math.max(this.air, 40); this.speak('theo', { smoke: $t('Got you! It was the smoke that knocked you out. Wear breathing gear, or stay down low.'), fumes: $t('Got you! Those fumes knocked you out. You need the hazmat suit in there.'), heat: $t('Got you! You got too close to the fire. Keep your distance and cool it down first.'), water: $t('Got you! Keep your head above water next time.') }[this.lastHarm] || $t('Got you! Breathe. You were out cold. Slower next time, okay?'), 6); this.tipT = 6; this.run.t3x = (this.run.t3x || 0) + 15; } }

  head() { const p = this.p; return [p.x + p.face * 2, p.y - (p.crouch ? 8 : 18)]; }
  updatePlayer(dt) {
    const p = this.p, S = this.site, sim = this.sim; if (this.fainting > 0) { this.updateFaint(dt); return; } p.inv -= dt; p.recoil = Math.max(0, p.recoil - dt * 5);
    let ax = this.done || this.truckOpen ? { x: 0, y: 0 } : Input.axis(); const tool = this.hands[this.cur], free = !this.done && !this.truckOpen && !this.aimAt && !(this.t - this.aimEnd < .35), click = Input.pressed('fire') || (Input.mouse.down && !this.wasDown); this.wasDown = Input.mouse.down;
    if (tool !== 'hose' || !free || Input.touch || this.waterOff || !(this.always || this.supply(this.hoseFrom))) this.hoseOn = false; else if (click && !this.busy && !this.mini) { this.hoseOn = !this.hoseOn; Sound.play('click'); } // the hose: one press on, one press off. By touch it runs while your finger is on the picture
    const using = free && (tool === 'hose' && !Input.touch ? this.hoseOn || (click && (this.waterOff || (!this.supply(this.hoseFrom) && !this.always))) : Input.down('fire') || Input.pressed('fire') || Input.mouse.down);
    if (this.mini) { this.updateMini(dt); Input.hit = {}; ax = { x: 0, y: 0 }; } if (this.aimAt) { this.updateAim(dt); Input.hit = {}; ax = { x: 0, y: 0 }; }
    for (const d of this.site.doors) if (d.shake > 0) d.shake -= dt;
    if (this.busy) { const b = this.busy; if (Math.abs(ax.x) > .4 || (Input.pressed('jump'))) this.busy = null; else { b.t += dt * (Save.perk('steady') && !b.ram ? 1.6 : 1); if (b.ram) b.ram.force = b.t; UI.prompt(b.label, b.t / b.time); if (b.every && b.t < b.time && Math.floor(b.t / b.every) > (b.n || 0)) { b.n = Math.floor(b.t / b.every); b.each(); } if (b.t >= b.time) { this.busy = null; b.fn(); } ax = { x: 0, y: 0 }; } }
    const kbAim = using && !Pad.on && (this.hoseOn ? !Input.mouse.live : Input.down('fire')) && !Input.mouse.down && ['hose', 'foam', 'co2'].includes(tool); if (kbAim) { p.tilt = clamp(p.tilt + ax.y * dt * 2.4, -1.45, .9); if (p.mode === 'walk') ax = { x: ax.x * .5, y: 0 }; } else if (!using && !Pad.on) p.tilt = lerp(p.tilt, -.12, dt * 3);
    const wantCrouch = ax.y > .55 && p.mode === 'walk'; if (wantCrouch && p.ground) p.crouch = true; else if (p.crouch && !wantCrouch && this.free(p.x, p.y, 20)) p.crouch = false; const h = p.crouch ? 11 : 20, wd = sim.waterAt(p.x, p.y - 6), deep = sim.waterAt(p.x, p.y - 14) > .4;
    let v = 76 * (Save.perk('sprint') ? 1.12 : 1) * (p.crouch ? .52 : 1) * (this.carry ? (Save.perk('strong') ? .95 : this.carry.animal ? .9 : .7) : 1) * (this.worn.hazmat ? .85 : 1) * (this.run.gear.O ? 1 : .88) * (wd > .4 ? (deep ? .5 : .7) : 1); if (using && tool === 'hose') v *= FLOW[this.flow].walk; else if (using && tool === 'saw') v *= .65;
    if (p.mode === 'climb') this.climb(ax, dt, v);
    else {
      p.vx = lerp(p.vx, ax.x * v, Math.min(1, dt * (p.ground ? 16 : 6))); p.vy = Math.min(p.vy + (deep ? 180 : 520) * dt, deep ? 60 : 330);
      if (p.crouch && Input.pressed('jump') && this.onPlat()) p.dropT = .12; // crouch + jump drops through thin platforms
      else if (Input.pressed('jump') && (p.ground || deep) && !this.done && !this.truckOpen && !this.mini) { p.vy = this.carry && !this.carry.animal ? -128 : -158; p.ground = false; Sound.play('jump'); }
      const wasAir = !p.ground, y0 = p.y, drop = p.dropT > 0; p.dropT = (p.dropT || 0) - dt; this.bodyMove(p, h, dt, drop);
      if (p.ground) { if (wasAir && p.fall > 58) this.land(p.fall); p.fall = 0; } else if (p.y > y0) p.fall += p.y - y0; else p.fall = 0;
      if (Math.abs(ax.x) > .2) { p.face = sign(ax.x); const o = p.walk | 0; p.walk += dt * Math.abs(p.vx) / 9; if (p.ground && (p.walk | 0) !== o && (p.walk | 0) % 2 === 0) Sound.play(wd > .2 ? 'splash' : 'step'); }
      if (!p.ground && p.vy > 20 && p.fall < 26 && !Input.down('jump')) for (const q of this.climbables()) if (!q.stairs && Math.abs(q.x0 - p.x) < 8 && p.y > q.y1 && p.y < q.y0 - 6) { p.mode = 'climb'; p.seg = q; p.ct = (q.y0 - p.y) / (q.y0 - q.y1); p.vx = p.vy = 0; p.fall = 0; break; } // step off a ledge onto a ladder
      if (ax.y < -.5 || (ax.y > .5)) { const sg = this.findClimb(ax.y < 0); if (sg && !kbAim) { p.mode = 'climb'; p.seg = sg.s; p.ct = sg.t; p.vx = p.vy = 0; p.crouch = false; p.fall = 0; } }
    }
    if (p.y > S.h * 4 + 20) { p.y = S.G * 4; }
    // hose reach
    if (this.hands.includes('hose') && this.hoseFrom) { const d = dist(p.x, p.y, this.anchor.x, this.anchor.y); if (d > this.hoseLen) { const k = this.hoseLen / d, nx = this.anchor.x + (p.x - this.anchor.x) * k; if (this.free(nx, p.y, h)) p.x = nx; else p.vx = 0; if (!this.hoseMsg || this.t - this.hoseMsg > 4) { this.hoseMsg = this.t; UI.toast($t('The hose does not reach further.'), 1.6); } } }
    this.exposure(dt); if (this.done) { UI.prompt(null); this.toolsOff(); return; }
    const turn = (Input.pressed('swap') ? 1 : 0) - (Input.pressed('swapBack') ? 1 : 0); if (turn && this.hands.length) { this.cur = (this.cur + turn + this.hands.length) % this.hands.length; Pad.off = null; Sound.play('click'); UI.tools(this); } for (let n = 0; n < 3; n++) if (Input.pressed('slot' + (n + 1)) && this.hands[n] && n !== this.cur) { this.cur = n; Sound.play('click'); UI.tools(this); } if (tool === 'hose') { if (Input.pressed('flow')) this.setFlow((this.flow + 1) % FLOW.length); else if (Input.wheel) this.setFlow(clamp(this.flow + Input.wheel, 0, FLOW.length - 1)); } else if (tool === 'ladder' && !this.busy) { if (Input.pressed('flow')) this.setParts(this.parts % LADDER.length + 1); else if (Input.wheel) this.setParts(clamp(this.parts + Input.wheel, 1, LADDER.length)); }
    this.aim(using, kbAim); this.sprayOn = false; const drag = Input.touch && Input.mouse.down && PLACE.includes(tool); // on a touch screen: drag the preview, let go to place
    if (this.touchPlan && !Input.mouse.down) { if (!this.busy && !this.mini && PLACE.includes(tool)) this.deploy(tool); this.touchPlan = false; } else if (drag && !this.busy && !this.mini) this.touchPlan = true;
    if (using && !drag && !this.busy && !this.mini) this.useTool(tool, dt); else { this.useT = 0; this.usedOnce = false; } Sound.loop('spray', this.sprayOn ? (tool !== 'hose' ? 1 : !this.endless && this.tank <= 0 ? .2 : [.5, 1, 1.7][this.flow]) : this.gush || 0); Sound.loop('saw', this.sawOn ? 1 : 0); this.sawOn = false;
    if (!this.busy && !this.mini && !this.aimAt) this.interact(dt);
  }
  onPlat() { return this.floorAt(this.p.x, this.p.y, false) === 2; }
  land(f) { const c = this.placed.find(q => q.kind === 'cushion' && Math.abs(q.x - this.p.x) < 30 && Math.abs(this.p.y - q.y) < 30); if (c) { this.p.vy = -120; this.p.ground = false; Sound.play('jump'); c.sq = 1; return; } const n = (f - 58) * .7 * (this.run.gear.M ? 1 : 1.5); if (n > 4) { this.hurt(n, 'fall'); UI.toast($t('Ouch! That was high.'), 1.6); } }
  climbables() { return this.site.climbs.concat(this.placed.filter(q => q.kind === 'ladder').map(q => q.seg)); }
  findClimb(up) {
    const p = this.p; let best = null, bd = 9; for (const s of this.climbables()) { const len = s.y0 - s.y1; if (len < 6) continue; const t = clamp((s.y0 - p.y) / len, 0, 1); if (p.y > s.y0 + 5 || p.y < s.y1 - 5) continue; if (up && t > .97) continue; if (!up && t < .05) continue; const x = lerp(s.x0, s.x1, t), d = Math.abs(x - p.x); if (!up && s.y1 < p.y - 5 && !(t > .9) && d > 4) continue; if (s.stairs && up && t > .15) continue; if (d < bd) { bd = d; best = { s, t: s.stairs ? t : t }; } } return best;
  }
  climb(ax, dt, v) {
    const p = this.p, s = p.seg, len = Math.hypot(s.x1 - s.x0, s.y1 - s.y0); let u = -ax.y; if (s.stairs) { const d = sign(s.x1 - s.x0); if (Math.abs(ax.x) > Math.abs(ax.y)) u = ax.x * d; } const spd = (s.stairs ? .8 : .74) * v; p.ct += u * spd * dt / len; p.walk += Math.abs(u) * dt * 7; if (Math.abs(ax.x) > .3) p.face = sign(ax.x);
    const t = clamp(p.ct, 0, 1); p.x = lerp(s.x0, s.x1, t); p.y = lerp(s.y0, s.y1, t); p.vx = p.vy = 0; const off = () => { p.mode = 'walk'; p.ground = false; p.vy = 0; p.fall = 0; p.y = Math.round(p.y); };
    if (p.ct >= 1.01) { off(); p.x = s.x1; p.y = s.y1; if (s.exit) p.x += s.exit * 9; } else if (p.ct <= -.01) { off(); p.x = s.x0; p.y = s.y0; }
    else if (!s.stairs && Math.abs(ax.x) > .55 && Math.abs(ax.y) < .5) { const d = sign(ax.x); for (const o of [9, 13]) for (let y = Math.floor((p.y + 5) / 4) * 4; y > p.y - 10; y -= 4) if (this.floorAt(p.x + d * o, y, false) && this.free(p.x + d * o, y, 20)) { p.x += d * o; p.y = y; off(); return; } // a floor right here
      for (const q of [0, -2, -4, -6, -8, 2, 4]) for (const o of [9, 13]) if (this.free(p.x + d * o, p.y + q, 20)) { const y = p.y + q; let ok = false; for (let k = 0; k <= 60; k++) if (this.floorAt(p.x + d * o, Math.round(y + k), false)) { ok = true; break; } if (!ok && Math.abs(q) > 0) continue; p.x += d * o; p.y = y; off(); return; } }
    if (Input.pressed('jump')) { off(); p.vx = p.face * 60; }
  }
  exposure(dt) {
    const p = this.p, sim = this.sim, [hx, hy] = this.head(), sm = sim.smokeAt(hx, hy), ix = Math.floor(hx / 4), iy = Math.floor(hy / 4), tox = sim.ok(ix, iy) ? sim.tox[sim.i(ix, iy)] : 0, under = sim.waterAt(hx, hy) > .5, scba = this.worn.scba && this.air > 0, hz = this.worn.hazmat;
    this.inSmoke = sm > .12; this.choke = null; this.coughT = (this.coughT || 0) - dt; if (this.sayT > 0) this.sayT -= dt;
    if (sm > .1 || under) {
      if (scba) { this.air -= dt * 1.7; if (this.air <= 25 && !this.airWarn) { this.airWarn = 1; UI.toast($t('Air is running low! Get out.'), 2.4); Sound.play('bad'); } }
      else if (!(hz && tox > .5)) {
        p.lungs -= dt * (under ? 10 : sm * (tox > .5 ? 26 : 17)) * (Save.perk('lungs') ? .65 : 1) * (Save.data.opt.relaxed ? .6 : 1); this.choke = under ? 'water' : tox > .5 ? 'fumes' : 'smoke'; this.lastHarm = this.choke; this.cough = (this.cough || 0) - dt;
        if (this.cough <= 0) { this.cough = 1.5; this.coughN = (this.coughN || 0) + 1; this.coughT = .35; if (!under) Sound.play('cough'); for (let i = 0; i < 4; i++) this.fx.push({ k: 'steam', x: hx + p.face * 5, y: hy, vx: p.face * rnd.range(8, 30), vy: rnd.range(-16, 2), t: .5 }); if (this.coughN % 3 === 1) this.speakUp(this.chokeLine()); else this.fx.push({ k: 'txt', s: under ? 'blub' : '*cough*', x: hx, y: hy - 14, vx: 0, vy: -12, t: .9 }); }
      }
    } else { p.lungs = Math.min(100, p.lungs + dt * 14); this.cough = Math.min(this.cough || 0, .25); }
    if (p.lungs <= 0) { p.lungs = 0; this.faint(); } if (sm < .05 && Math.abs(p.x - TRUCK_X) < 80 && this.air < this.airMax) this.air = Math.min(this.airMax, this.air + dt * 9);
    let hot = 0; for (const dy of [2, 8, 15]) if (dy < (p.crouch ? 10 : 20)) for (const dx of [-3, 3]) { const q = Math.floor((p.x + dx) / 4), r = Math.floor((p.y - dy) / 4); if (!sim.ok(q, r)) continue; const k = sim.i(q, r); hot = Math.max(hot, sim.temp[k] + (sim.burn[k] > 0 ? 60 : 0)); } this.heat = hot; this.hurtBy = hot > 105 ? 'heat' : null; if (hot > 105) { this.lastHarm = 'heat'; if (!this.hotSaid || this.t - this.hotSaid > 7) { this.hotSaid = this.t; this.speakUp(rnd.pick([$t('Ouch, hot! Too close!'), $t('I am getting burned!')])); } this.hurt(Math.min(30, (hot - 105) * .055) * this.coat * dt, 'heat'); if (Math.random() < dt * 8) this.fx.push({ k: 'ember', x: p.x, y: p.y - 10, vx: rnd.range(-30, 30), vy: -40, t: .5 }); if (!this.hotSnd || this.t - this.hotSnd > .7) { this.hotSnd = this.t; Sound.play('hurt'); } } else if (hot < 60 && !(this.busy && this.busy.ram)) p.hp = Math.min(100, p.hp + dt * 1.4);
  }

  speakUp(s) { this.say = s; this.sayT = 2.8; }
  /* why it hurts, and what would help right now */
  chokeLine() {
    const p = this.p, s = this.sim; if (this.choke === 'water') return $t('I cannot breathe under water!'); if (this.choke === 'fumes') return this.stock.includes('hazmat') ? $t('*cough* These fumes! My hazmat suit is on the sheet.') : $t('*cough* Poisonous fumes! Get out!');
    if (this.worn.scba) return $t('My air tank is empty! Back to the truck.'); const low = !p.crouch && p.mode === 'walk' && s.smokeAt(p.x + p.face * 2, p.y - 8) < .1; if (low) return $t('*cough* This smoke! Duck, the air is clear down low.');
    return this.stock.includes('scba') ? $t('*cough* The smoke! My breathing gear is on the sheet.') : missionItems(this.mi).includes('scba') ? $t('*cough* The smoke! I need breathing gear.') : $t('*cough* So much smoke! I have to get out.');
  }

  /* ---------- tools ---------- */
  /* the hand that holds the nozzle. Aiming, drawing and the water itself all use this one place */
  hand() { const p = this.p; return p.crouch ? [p.x + p.face * 11, p.y - 5] : [p.x + p.face * 8, p.y - 11]; }
  /* the tip of the nozzle, but never inside or behind a wall */
  nozzle() { const p = this.p, s = this.sim, [hx, hy] = this.hand(), c = Math.cos(this.ang), n = Math.sin(this.ang); let bx = p.x, by = hy; const ok = (x, y) => { const i = Math.floor(x / 4), j = Math.floor(y / 4); return j < 0 || !s.ok(i, j) || !BLOCK[s.mat[s.i(i, j)]]; }; for (let k = 0; k <= 6; k++) { const x = lerp(p.x, hx, k / 6); if (!ok(x, hy)) return [bx, by]; bx = x; } for (let k = 1; k <= 10; k++) { const x = hx + c * k, y = hy + n * k; if (!ok(x, y)) break; bx = x; by = y; } return [bx, by]; }
  /* the nozzle follows the cursor all the time, also without water. The keyboard (F) and touch use the tilt */
  aim(using, kb) {
    const p = this.p, m = Input.mouse, tool = this.hands[this.cur], jet = ['hose', 'foam', 'co2'].includes(tool) && !this.carry;
    if (Pad.on) { const a = Pad.aim; if (a && !this.busy) { if (Math.abs(a.x) > .25) p.face = sign(a.x); if (jet) p.tilt = clamp(Math.atan2(a.y, Math.abs(a.x)), -1.5, 1.4); Pad.off = a; } else if (Math.abs(Pad.stick.x) > .3) Pad.off = null; } // right stick: the nozzle keeps its direction, a preview stays until you walk
    if (m.down || (m.live && !kb && !Input.touch)) { const mx = m.x + this.cam; if ((jet || (using && m.down)) && Math.abs(mx - p.x) > 6) p.face = mx > p.x ? 1 : -1; const [hx, hy] = this.hand(); this.ang = Math.atan2(m.y - hy, mx - hx); if (Math.cos(this.ang) * p.face < 0) this.ang = m.y < hy ? -Math.PI / 2 : Math.PI / 2; /* never through your own body */ }
    else this.ang = p.face > 0 ? p.tilt : Math.PI - p.tilt;
  }
  setParts(k) { if (k === this.parts) return; this.parts = k; Sound.play('gear'); this.fx = this.fx.filter(f => !f.flow); this.fx.push({ k: 'txt', flow: 1, s: $t('Ladder: {n} part|Ladder: {n} parts', { n: k }), x: this.p.x, y: this.p.y - 34, vx: 0, vy: -8, t: 1 }); UI.tools(this); }
  setFlow(k) { if (k === this.flow) return; this.flow = k; Sound.play('click'); this.fx = this.fx.filter(f => !f.flow); this.fx.push({ k: 'txt', flow: 1, s: $t('Water: {strength}', { strength: FLOW[k].name }), x: this.p.x, y: this.p.y - 34, vx: 0, vy: -8, t: 1 }); UI.tools(this); }
  useTool(id, dt) {
    const p = this.p, s = this.sim; this.useT = (this.useT || 0) + dt; const once = !this.usedOnce;
    if (!id) { if (once) { this.usedOnce = true; if (this.p.x < this.sheetEnd() + 14) return; UI.toast($t('Your hands are empty. Your equipment is on the sheet next to the truck.'), 2); } return; }
    if (id === 'hose' && this.waterOff) { if (once) { this.usedOnce = true; Sound.play('bad'); this.theo(this.waterOff); UI.toast(this.waterOff, 3); } return; } // Theo closed the valve at the truck: a text says why
    if (id === 'hose' && !this.always && !this.supply(this.hoseFrom)) { if (once) { this.usedOnce = true; Sound.play('bad'); UI.toast(this.hoseFrom && this.hoseFrom.kind === 'pump' ? $t('The pump has no water left here.') : this.hoseFrom ? $t('This hose only leads to the water cannon. Connect this end to the truck, a hydrant or a pump.') : $t('No water yet! Connect the hose first: at the truck, a hydrant or a pump.'), 3); } return; }
    if (id === 'hose') { const dry = !this.endless && this.tank <= 0, F = dry ? DRY : FLOW[this.flow]; if (dry && this.t - (this.dryT ?? -9) > 5) { this.dryT = this.t; Sound.play('bad'); UI.toast($t('The tank is empty! It fills up while the water is off. Or connect a hydrant, or a pump at open water.'), 3); } if (dry && this.hoseOn) { this.hoseOn = false; return; }
      if (!this.endless) this.tank = Math.max(0, this.tank - dt * F.use); this.sprayOn = true; const pw = this.run.train ? 1 : [1, 1.3, 1.65][Save.up('press')], n = Math.floor(F.n + Math.random()); for (let i = 0; i < n; i++) { const [nx, ny] = this.nozzle(), a = this.ang + rnd.range(-F.spread, F.spread), v = 285 * F.v * Math.sqrt(pw) * rnd.range(.92, 1.06); this.drops.push({ k: 'water', x: nx, y: ny, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: WATER_T, pw: pw * (F.pw || 1), own: 1 }); } const kx = Math.cos(this.ang); if (p.ground && this.floorAt(p.x - sign(kx) * 9, p.y, false)) p.vx -= kx * F.kick * (p.crouch ? .2 : 1) * dt; /* full power pushes you back, crouching holds you; never over an edge */
    } else if (id === 'foam' || id === 'co2') {
      if (this.uses[id] <= 0) { if (once) { this.usedOnce = true; UI.toast($t('Empty. Put it back on the sheet to refill it.'), 2); } return; } this.uses[id] -= dt * (id === 'foam' ? 5.5 : 6.5); this.sprayOn = true; for (let i = 0; i < 2; i++) { const [nx, ny] = this.nozzle(), a = this.ang + rnd.range(-.16, .16), v = rnd.range(130, 185); this.drops.push({ k: id, x: nx, y: ny, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: id === 'co2' ? .5 : 1.2, pw: 1 }); }
    } else if (id === 'saw') { this.sawOn = true; if (this.useT > .09) { this.useT = 0; this.cut(p.face, [M.log, M.leaf, M.branch, M.door, M.beam, M.furn, M.grass, M.trunk], 2); } }
    else if (id === 'axe') { if (once && !Input.mouse.down) { const a = this.toolSpot('axe'); if (a && Math.abs(a.x - p.x) > 3) p.face = sign(a.x - p.x); } if (once || this.useT > .42) { this.usedOnce = true; this.useT = 0; this.swing = .2; Sound.play('chop'); const n = this.cut(p.face, [M.door, M.glass, M.rubble, M.furn, M.leaf, M.grass, M.beam], 9); if (n) Game.bump(2); } }
    else if (id === 'absorb') { if (this.useT > .06) { this.useT = 0; this.sprinkle(); } }
    else if (once) { this.usedOnce = true; const a = this.toolSpot(id); if (a) a.fn(); else this.deploy(id); }
  }
  cut(face, mats, n) { const p = this.p, s = this.sim, cx = Math.floor(p.x / 4), y1 = Math.floor((p.y - 1) / 4), y0 = Math.floor((p.y - (p.crouch ? 12 : 23)) / 4); let done = 0; for (let d = 1; d <= 5 && done < n; d++) for (let y = y1; y >= y0 && done < n; y--) { const x = cx + face * d; if (!s.ok(x, y)) continue; const m = s.mat[s.i(x, y)]; if (m === M.rubble) n = Math.min(n, 3); /* rubble needs some swings */ if (mats.includes(m) || (m === M.char && d < 5)) { const door = this.site.doors.find(q => q.x === x && y <= q.y && y > q.y - q.h && !q.window && !q.open); if (door) { this.hitDoor(door); return 1; } if (this.site.keep2 && this.site.keep2(x, y)) continue; if (m === M.glass) this.glassFx(x * 4, y * 4); s.set(x, y, M.air); if (m === M.log && this.site.bark) for (const q of [-1, 1, -s.w, s.w]) s.dirty.add(s.i(x, y) + q); done++; const dr = this.site.doors.find(q => q.x === x && y <= q.y && y > q.y - q.h); if (dr) { for (let k = 0; k < dr.h; k++) s.set(dr.x, dr.y - k, M.air); dr.broken = true; dr.open = true; } this.fx.push({ k: 'bit', c: m === M.glass ? C.cyan : m === M.leaf ? C.lime : C.tan, x: x * 4, y: y * 4, vx: rnd.range(-50, 50), vy: rnd.range(-70, 0), t: .7 }); } } return done; }
  /* oil binder: grains fall on the spill, soak it up (pale -> dark) and stay as a crumbly heap that new oil cannot cross */
  sprinkle() {
    const p = this.p, s = this.sim; if (this.uses.absorb <= 0) { if (!this.usedOnce) { this.usedOnce = true; UI.toast($t('The bag is empty. Put it back on the sheet to refill it.'), 2); } return; }
    const cx = Math.floor((p.x + p.face * 8) / 4), cy = Math.floor(p.y / 4); let best = -1, bd = 99, soaking = false; for (let j = -3; j <= 2; j++) for (let i = -4; i <= 4; i++) if (s.ok(cx + i, cy + j)) { const k = s.i(cx + i, cy + j); if (s.mat[k] !== M.oil && s.mat[k] !== M.chem) continue; if (this.grit.has(k)) { soaking = true; continue; } const d = Math.abs(i) + Math.abs(j) * .1; if (d < bd) { bd = d; best = k; } }
    if (best < 0 && !soaking) { if (!this.usedOnce) { this.usedOnce = true; UI.toast(this.spillLeft() ? $t('No spill here. Stand at the puddle, the arrows show where.') : $t('Nothing left to soak up.'), 2); } return; }
    if (best >= 0) { this.grit.set(best, { t: 0, chem: s.mat[best] === M.chem }); this.uses.absorb -= .7; Sound.play('step'); }
    const gx = best >= 0 ? (best % s.w) * 4 + 2 : p.x + p.face * 12, hx = p.x + p.face * 9, hy = p.y - 13; for (let i = 0; i < 4; i++) this.fx.push({ k: 'bit', c: i % 2 ? '#fff0c4' : C.sand, x: hx, y: hy, vx: (gx - hx) / .33 + rnd.range(-14, 14), vy: rnd.range(-10, 6), t: .33 }); this.pourT = .15;
  }
  spillLeft() { const s = this.sim; let n = 0; for (let k = 0; k < s.mat.length; k++) if ((s.mat[k] === M.oil || s.mat[k] === M.chem) && s.foam[k] < .25) n++; return n; }
  stepGrit(dt) { const s = this.sim; for (const [k, q] of this.grit) { if (q.done) continue; q.t += dt; if (q.t < .8 && !(s.burn[k] > 0 && q.t > .25)) continue; q.done = true; if (s.mat[k] === M.oil || s.mat[k] === M.chem) s.set(k % s.w, k / s.w | 0, M.air); const x = (k % s.w) * 4 + 2, y = (k / s.w | 0) * 4; if (k % 3 === 0) { this.fx.push({ k: 'pop', x, y: y - 4, vx: 0, vy: -22, t: .7 }); Sound.play('coin'); } } if (this.pourT > 0) this.pourT -= dt; }
  drawSpill(c, cx) {
    const s = this.sim, tool = this.hands[this.cur], show = tool === 'absorb' || tool === 'foam', x0 = Math.max(0, cx >> 2), x1 = Math.min(s.w - 1, x0 + (VIEW.w >> 2) + 1); let n = 0;
    for (let y = this.site.G - 8; y < s.h; y++) for (let x = x0; x <= x1; x++) {
      const k = y * s.w + x, m = s.mat[k], X = x * 4, Y = y * 4; if (m === M.oil || m === M.chem) { n++; const w = (x * 3 + (this.t * 5 | 0)) % 14; if (m === M.oil) { R(c, '#4a2f7a', X, Y + 1, 4, 3); R(c, w < 3 ? '#f08ad0' : w < 6 ? '#6ad0f0' : w < 8 ? '#f0e08a' : '#7a55b5', X, Y + 1, 4, 1); } if (show && s.foam[k] < .25 && !this.grit.has(k) && this.t % .7 < .45) { R(c, C.yellow, X, Y - 1, 4, 1); if (x % 5 === 0) { R(c, C.black, X - 1, Y - 12, 7, 6); R(c, C.yellow, X, Y - 11, 5, 2); R(c, C.yellow, X + 1, Y - 9, 3, 1); R(c, C.yellow, X + 2, Y - 8, 1, 1); } } }
      const q = this.grit.get(k); if (q) { const a = q.done ? 2 : q.t / .8 * 2 | 0, P = (q.chem ? [['#fff0c4', '#e4d6a0'], ['#d9e08a', '#b5c060'], ['#8f9a4a', '#6f7a38']] : [['#fff0c4', '#e4d6a0'], ['#c9a585', '#a5836a'], ['#7d6272', '#5f4a5c']])[a]; R(c, P[0], X, Y + 2, 4, 2); R(c, P[1], X + (hash2(x, y) * 3 | 0), Y + 1, 2, 2); R(c, P[0], X + (hash2(x, y, 3) * 4 | 0), Y, 1, 1); R(c, P[1], X + (hash2(x, y, 5) * 4 | 0), Y + 3, 1, 1); }
    }
    if (this.pourT > 0) { const left = this.spillLeft(), done = [...this.grit.values()].filter(q => q.done).length, X = Math.round(this.p.x), Y = Math.round(this.p.y) - 38; R(c, C.black, X - 21, Y, 42, 6); R(c, C.slate, X - 20, Y + 1, 40, 4); R(c, C.lime, X - 20, Y + 1, Math.round(40 * done / Math.max(1, done + left)), 4); txt(c, left ? $t('{n} left', { n: left }) : $t('All soaked up'), X, Y - 11, C.white, .5, C.black); }
  }
  hold(label, time, fn) { this.busy = { label, time, t: 0, fn }; Sound.play('click'); }
  removeTool(id) { const i = this.hands.indexOf(id); if (i >= 0) this.hands.splice(i, 1); this.cur = clamp(this.cur, 0, Math.max(0, this.hands.length - 1)); UI.tools(this); }
  /* ---------- placing equipment: plan() finds the spot, the preview shows it, deploy() uses it ---------- */
  pointer() { if (Pad.on) return Pad.off ? [this.p.x + Pad.off.x * REACH, this.p.y - 12 + Pad.off.y * REACH] : null; return Input.mouse.down || this.touchPlan || (Input.mouse.moved && !Input.touch) ? [Input.mouse.x + this.cam, Input.mouse.y] : null; }
  stand(x, y) { for (const q of [0, 4, -4, 8, -8]) if (this.floorAt(x, y + q, false) && this.free(x, y + q, 8)) return y + q; return null; }
  reachTo(x) { let gx = this.p.x, gy = this.p.y; const d = sign(x - gx), n = Math.abs(x - gx); for (let k = 1; k <= n; k++) { const y = this.stand(this.p.x + d * k, gy); if (y === null) break; gx = this.p.x + d * k; gy = y; } return [gx, gy]; } // as far as the floor goes, never through a wall
  plan(id) {
    const p = this.p, s = this.sim, S = this.site, m = this.pointer(), q = { id, ok: true, x: p.x, y: p.y, face: m && Math.abs(m[0] - p.x) > 4 ? sign(m[0] - p.x) : p.face }, no = why => { q.ok = false; q.why = why; return q; }, want = d => m ? clamp(m[0], p.x - REACH, p.x + REACH) : p.x + q.face * d;
    if (id === 'blanket') {
      const count = (x, y) => { const cx = Math.floor(x / 4), cy = Math.floor(y / 4); let n = 0; for (let j = -5; j <= 4; j++) for (let i = -6; i <= 6; i++) if (s.ok(cx + i, cy + j)) { const k = s.i(cx + i, cy + j); if (s.burn[k] > 0 && FLAM[s.mat[k]]) n += s.mat[k] === M.grease ? 5 : 1; } return n; }, hy = p.y - 12;
      if (m) { const dx = m[0] - p.x, dy = m[1] - hy, l = Math.hypot(dx, dy) || 1, k = Math.min(l, REACH); q.x = p.x + dx / l * k; q.y = hy + dy / l * k; } // it may overlap with anything, that makes aiming easy
      else { let best = 0; q.x = p.x + p.face * 10; q.y = hy; for (let dx = 4; dx <= 32; dx += 4) for (const d of [p.face, -p.face]) for (const dy of [0, -8, 8, -16]) { const n = count(p.x + d * dx, hy + dy); if (n > best) { best = n; q.x = p.x + d * dx; q.y = hy + dy; q.face = d; } } } // no mouse: it finds the fire next to you
      if (S.tooBig(q.x, q.y)) return no($t('Too big for the blanket. Use the extinguisher.'));
      return count(q.x, q.y) ? q : no(m ? $t('The blanket must cover a small fire. It is out of reach or there is none.') : $t('Get close to a small fire first.'));
    }
    if (p.mode === 'climb' || !p.ground) return no($t('Stand on firm ground first.'));
    if (id === 'ladder') {
      [q.x, q.y] = this.reachTo(want(7)); const cx = Math.floor(q.x / 4); const len = LADDER[this.parts - 1]; let up = 0; q.parts = this.parts; q.crumbs = []; for (let k = 1; k <= len; k++) { const y = Math.floor(q.y / 4) - k; if (s.blockAt(cx, y)) { if (s.mat[s.i(cx, y)] === M.char && !s.blockAt(cx, y - 1)) q.crumbs.push(y); /* a loose burnt crumb: push it aside */ else break; } up = k; }
      q.top = (Math.floor(q.y / 4) - len) * 4; return up < LADDER[0] ? no($t('No space for a ladder here.')) : up < len ? no($t('The ladder is too long for this spot. Take a part off.')) : q; // every part has a fixed length
    }
    if (id === 'cushion') { const w = want(22); for (let k = 0; k <= 64; k += 2) { const x = w - q.face * k; if (q.face * (p.x - x) > 28) break; if (this.free(x + 26, p.y, 8) && this.free(x - 26, p.y, 8) && this.floorAt(x, p.y, false)) { q.x = x; return q; } } q.x = w; return no($t('Not enough room here.')); }
    if (id === 'pump') { q.drain = !S.waters.some(z => p.x > z.x0 * 4 - 14 && p.x < z.x1 * 4 + 14); return q.drain && !(s.waterAt(p.x, p.y - 2) > .3) ? no($t('Place the pump at open water or in the flooded area.')) : q; }
    if (id === 'cones') { const z = S.road && S.road.zone(); return !z || p.x < z[0] * 4 || p.x > z[1] * 4 ? no(z ? $t('Place the cones on the open road, where the traffic comes from.') : $t('No traffic to stop here.')) : q; }
    [q.x, q.y] = this.reachTo(want(10)); return q; // fan and water cannon
  }
  deploy(id) {
    const p = this.p, s = this.sim, S = this.site, gx = p.x + p.face * 10;
    if (PLACE.includes(id)) {
      const q = this.plan(id); if (!q.ok) { UI.toast(q.why, 1.9); Sound.play('bad'); return; } p.face = q.face; const put = o => { this.removeTool(id); this.placed.push({ kind: id, x: q.x, y: q.y, ...o }); };
      const [label, time, fn] = {
        ladder: [$t('Setting up the ladder'), .6 + q.parts * .3, () => { for (const y of q.crumbs) s.set(Math.floor(q.x / 4), y, M.air); put({ seg: { x0: q.x, y0: q.y, x1: q.x, y1: q.top, parts: q.parts } }); Sound.play('load'); if (this.mi < 2) UI.toast(byDevice($t('W / Up to climb. Left or right to step off.'), $t('Push the stick up to climb, sideways to step off.'), $t('Push the stick up to climb, sideways to step off.')), 3); }],
        fan: [$t('Starting the fan'), 1.2, () => { const f = { x: Math.floor(q.x / 4), y: Math.floor(q.y / 4) - 1, dir: q.face }; s.fans.push(f); put({ f, face: q.face }); }],
        cushion: [$t('Inflating the cushion'), 2.2, () => { put({ sq: 0 }); Sound.play('ok'); }],
        monitor: [$t('Setting up the water cannon'), 1.5, () => { put({ a: q.face < 0 ? .55 - Math.PI : -.55 }); this.startAim(this.placed[this.placed.length - 1]); }],
        pump: [$t('Starting the pump'), 1.8, () => { put({ drain: q.drain, wet: true }); UI.toast($t('The pump is running. Without a hose the water just shoots up. Connect one!'), 3.5); Sound.play('ok'); }],
        cones: [$t('Setting up cones'), 1.2, () => { put({}); S.flags.cones = this.t; Sound.play('ok'); }],
        blanket: [$t('Covering the fire'), .6, () => { const cx = Math.floor(q.x / 4), cy = Math.floor(q.y / 4); let fx = 0, fn = 0; for (let j = -5; j <= 4; j++) for (let i = -6; i <= 6; i++) if (s.ok(cx + i, cy + j)) { const k = s.i(cx + i, cy + j); if (s.burn[k] > 0) { fx += cx + i + .5; fn++; } s.burn[k] = 0; s.glow[k] = 0; s.temp[k] = 40; if (FLAM[s.mat[k]]) s.foam[k] = Math.max(s.foam[k], .5); } this.uses.blanket--; this.cloths.push(this.makeCloth(fn ? fx / fn * 4 : q.x, q.y)); Sound.play('ok'); if (this.uses.blanket <= 0) this.removeTool('blanket'); UI.tools(this); }],
      }[id]; this.hold(label, time, fn); this.busy.plan = q;
    }
    else if (id === 'medkit') { if (p.hp > 90 && p.lungs > 90) { UI.toast($t('You are fine. Use it next to an injured person.'), 1.8); return; } this.kneel(null, $t('Patching yourself up'), 1.8, () => { p.hp = 100; p.lungs = 100; this.useMed(); }); }
    else if (id === 'treats') { if (this.uses.treats <= 0) return; this.uses.treats--; Sound.play('jump'); this.treats.push({ x: p.x + p.face * 6, y: p.y - 12, vx: p.face * 75, vy: -60, food: 8 }); }
    else if (id === 'hydrant') { if (S.hydrant === undefined) UI.toast($t('There is no hydrant here.'), 1.6); else UI.toast($t('Stand at the outline of the hydrant.'), 1.6); } else if (id === 'spreader') UI.toast($t('Stand next to a wreck or a jammed shutter.'), 1.8);
  }
  useMed() { this.uses.medkit--; Sound.play('ok'); if (this.uses.medkit <= 0) this.removeTool('medkit'); UI.tools(this); }
  nearTruck() { return this.p.x < 116 && Math.abs(this.p.y - this.site.G * 4) < 14; }

  /* ---------- context actions: E is for normal things, tools are always used with F ----------
     toolSpot: what can this tool do right here? */
  toolSpot(id) {
    const p = this.p, S = this.site; let best = null, bd = 99; const put = (d, x, label, fn) => { if (d < bd) { bd = d; best = { x, label, fn }; } }; if (this.carry) return null;
    if (id === 'medkit' || id === 'spreader') for (const v of this.vict) if (!v.safe && !v.falling && !v.hidden) {
      const d = Math.hypot((v.x - p.x) * .9, v.y - p.y); if (d > 17) continue; if (v.trapped) { if (v.jam && id === 'spreader') put(d, v.x, $t('Open the wreck'), () => this.startMini(v)); continue; }
      if (id === 'medkit' && (v.ko || v.injured)) put(d, v.x, $t('Give first aid to {who}', { who: v.name }), () => this.kneel(v, $t('Giving first aid'), 2.4, () => { v.ko = false; v.injured = false; v.air = 100; v.treated = true; this.useMed(); v.say = $t('Thank you!'); v.sayT = 2; }));
    }
    if (id === 'hydrant' && S.hydrant !== undefined && !this.hydrantOn && Math.abs(p.x - S.hydrant * 4) < 16) put(4, S.hydrant * 4, $t('Set up the hydrant'), () => this.hold($t('Connecting'), 2, () => { this.hydrantOn = true; this.removeTool('hydrant'); Sound.play('ok'); UI.toast($t('The hydrant is ready. Connect a hose to it, and the water never runs out.'), 2.6); }));
    if (id === 'axe' || id === 'spreader') for (const d of S.doors) if (!d.broken && !d.open) { const x = d.x * 4 + 2, dd = Math.hypot(x - p.x, (d.y + 1) * 4 - p.y); if (dd >= 15) continue; if (d.shutter) { if (id === 'spreader') put(dd, x, $t('Open the shutter'), () => this.startMini(d)); } else if (id === 'axe' && d.locked) put(dd, x, $t('Hold: chop the door open')); else if (id === 'axe' && d.window) put(dd, x, $t('Smash the window')); }
    return best;
  }
  toolHint() { if (this.hoseOn) return { act: 'fire', label: $t('Turn the water off') }; const id = this.hands[this.cur], a = id && this.toolSpot(id); if (a) return { act: 'fire', label: a.label }; const o = this.hands.find(q => this.toolSpot(q)); return o ? { act: 'swap', label: $t('Take in hand: {item}', { item: ITEMS[o].name }) } : null; }
  interact(dt = 1 / 60) {
    const p = this.p, S = this.site, s = this.sim, go = Input.pressed('use'), list = [], two = this.toolHint(); const add = (d, label, fn, prio = 0, no = false, hold = false) => list.push({ d: d - prio * 6, label, fn, no, hold }); // no: something is missing, the key does nothing
    if (this.carry) { // most go behind the safety tape; v.to is somebody waiting at the site
      const v = this.carry, dx = v.to ? Math.abs(p.x - v.to.x) : 0, level = Math.abs(p.y - S.G * 4) < 14 && p.mode === 'walk', safe = v.to ? level && dx < 26 : p.x < this.tapeX + 8, sure = v.to ? level && dx < 14 : p.x < this.tapeX; UI.prompt(safe ? $t(v.to ? 'Hand {who} to {to}' : 'Hand over {who}', { who: v.name, to: v.to && v.to.name }) : $t('Put down {who}', { who: v.name })); if (go) { if (safe) this.deliver(v); else this.dropVictim(); } else if (sure) this.deliver(v); return; }
    this.hoseActs(add);
    if (this.nearTruck() && !this.carry && !this.run.train) add(16, $t('Radio for more equipment'), () => this.openTruck());
    if (this.tip && p.ground && Math.abs(p.x - this.crew[0].x) < 13) add(15, $t('Ask Theo for a tip'), () => { const m = this.crew[0]; m.say = this.tip.text; m.sayT = 7; m.wait = 1; this.tip.fresh = false; Sound.play('msg'); });
    const q = this.nearSheet(); if (q) { const n = { item: ITEMS[q.id].name }, wear = WORN.includes(q.id), cur = this.hands[this.cur]; if (this.stock.includes(q.id) && !(q.id === 'hose' && this.hands.includes('hose'))) add(9, wear ? $t('Put on the {item:low}', n) : this.hands.length >= this.maxHands ? $t('Swap the {old:low} for the {item:low}', { old: ITEMS[cur].name, ...n }) : $t('Pick up the {item:low}', n), () => this.takeItem(q.id)); else if (this.worn[q.id] || this.hands.includes(q.id)) add(13, $t(wear ? 'Take off the {item:low}' : 'Put back the {item:low}', n), () => this.takeItem(q.id)); }
    for (const v of this.vict) if (!v.safe && !v.falling) { const d = Math.hypot((v.x - p.x) * .9, (v.y - p.y)); if (d > (v.hidden ? 60 : 17)) continue; if (v.hidden) { add(40 + d / 9, $t('Somebody is here! But you cannot see a thing'), () => { Sound.play('bad'); this.speakUp(this.stock.includes('thermal') ? $t('Somebody is here. With the thermal camera I could see them!') : $t('I need the smoke fan to clear this room!')); }); continue; } if (v.trapped) { if (v.jam) !this.hands.includes('spreader') && add(d, $t('Trapped! You need the spreader'), () => Sound.play('bad'), 2, true); continue; } if (v.flee) continue; /* too fast to grab */ if (v.shy && !v.eat && !v.ko) { Math.abs(v.y - p.y) < 10 && add(d, $t('{who} is too jumpy. Give him a treat first', { who: v.name }), () => Sound.play('bad'), 2, true); continue; } if (this.canLeash(v)) { if (v.trail) Math.abs(p.vx) < 5 && add(d + 14, $t('Let go of the leash'), () => { v.trail = null; }); else add(d, $t('Put {who} on a leash', { who: v.name }), () => { v.trail = []; v.eat = null; v.why = null; v.whyT = 0; v.leash = true; Sound.play('click'); }, 2); } else if (this.canFollow(v)) { if (v.trail) Math.abs(p.vx) < 5 && add(d + 14, $t('Ask {who} to wait here', { who: v.name }), () => { v.trail = null; v.say = $t('Okay, I will wait.'); v.sayT = 2; }); else add(d, $t('Talk to {who}', { who: v.name }), () => this.startFollow(v), 2); } else add(d, $t(v.animal ? 'Pick up {who}' : 'Carry {who}', { who: v.name }), () => { this.carry = v; v.held = true; if (v.kind === 'cat') Sound.play('meow'); else Sound.play('ok'); }, 2); }
    for (const a of S.acts) if (!a.done && (!a.when || a.when(this))) { const d = Math.hypot(a.x * 4 - p.x, (a.y * 4 - p.y) * .8); if (d < (a.r || 15)) { const need = a.need && !this.hands.includes(a.need); add(d, need ? $t('{task} – needs: {item}', { task: a.label, item: ITEMS[a.need].name }) : a.label, () => { if (need) { Sound.play('bad'); return; } if (a.mini) this.startMini(a); else this.hold(a.doing || a.label, a.time || .8, () => { if (!a.repeat) a.done = true; a.run(this); }); }, 1, need); } }
    for (const d of S.doors) if (!d.broken) { const dd = Math.hypot(d.x * 4 + 2 - p.x, (d.y + 1) * 4 - p.y); if (dd < 15) { const axe = this.hands.includes('axe'); if (d.locked && !d.open) { if (d.shutter) { if (!this.hands.includes('spreader')) add(dd, $t('Jammed shutter – needs the spreader'), () => Sound.play('bad'), 0, true); } else if (!axe) add(dd, $t('Force the door by hand (slow, and it hurts)'), () => this.openLocked(d)); } else if (d.window) { if (!axe) add(dd + 3, $t('Break the window'), () => this.hold($t('Breaking the window'), 1.2, () => { d.broken = true; this.setDoor(d, true); this.glassFx(d.x * 4, (d.y - 2) * 4); })); } else add(dd, d.open ? $t('Close the door') : $t('Open the door'), () => { this.setDoor(d, !d.open); Sound.play('door'); }); } }
    for (const q of this.placed) if (['ladder', 'fan', 'cushion', 'pump', 'monitor', 'cones'].includes(q.kind) && Math.abs(q.x - p.x) < 12 && Math.abs(q.y - p.y) < 8 && p.mode === 'walk') { if (['pump', 'monitor'].includes(q.kind) && (this.linesAt(this.devOf(q)).length || this.hoseFrom === this.devOf(q))) continue; /* first take the hose off */ if (this.hands.length < this.maxHands) add(16, $t('Hold: pick up the {item:low}', { item: ITEMS[q.kind].name }), () => { if (q.kind === 'cones') delete S.flags.cones; this.placed.splice(this.placed.indexOf(q), 1); if (q.f) s.fans.splice(s.fans.indexOf(q.f), 1); this.hands.push(q.kind); this.cur = this.hands.length - 1; UI.tools(this); Sound.play('click'); }, 0, false, true); }
    if (!list.length) { const sg = p.mode === 'walk' && this.findClimb(true); UI.prompt(sg ? byDevice($t('W / Up: climb'), $t('Stick up: climb'), $t('Stick up: climb')) : two ? null : this.placeHint(), null, true, false, two); return; } list.sort((a, b) => a.d - b.d); const act = list.find(q => !q.hold), hold = list.find(q => q.hold), down = Input.down('use');
    // taking something apart needs a longer press; a short press next to it does the normal thing
    if (!hold) this.holdL = null; else if (go && down) { this.holdL = hold.label; this.holdT = 0; } const on = hold && this.holdL === hold.label; if (on && down) this.holdT += dt;
    const show = on && this.holdT > .15 || !act ? hold : act; if (!act && !on && hold.d > 50) UI.prompt(null, null, true, false, two || { act: 'use', label: hold.label }); /* laying a hose down is always possible: only a small hint */ else UI.prompt(show.label, null, false, show.no, two || (hold && show !== hold ? { act: 'use', label: hold.label } : null), 'use', on ? this.holdT / .55 : 0);
    if (on && this.holdT >= .55) { this.holdL = null; hold.fn(); } else if (on && !down) { this.holdL = null; if (act) act.fn(); } else if (go && act && !(hold && down)) act.fn();
  }
  /* a door takes DOOR_HITS swings of the axe */
  hitDoor(d) {
    d.hits = (d.hits || 0) + 1; this.swing = .2; this.useT = 0; Sound.play('chop'); Game.bump(2); const x = d.x * 4 + 2, y = (d.y - d.h / 2) * 4; for (let i = 0; i < 7; i++) this.fx.push({ k: 'bit', c: i % 2 ? C.tan : C.brown, x, y: y + rnd.range(-8, 8), vx: rnd.range(-60, 60), vy: rnd.range(-70, 0), t: .7 });
    if (d.hits >= DOOR_HITS) { d.locked = false; d.broken = true; this.setDoor(d, true); }
  }
  ramHit(d, n) { const x = d.x * 4 + 2 - this.p.face * 3; d.shake = .22; Sound.play('thud'); Game.bump(2); for (let i = 0; i < n; i++) this.fx.push({ k: 'bit', c: i % 2 ? C.tan : C.sand, x, y: (d.y - rnd.range(1, d.h - 1)) * 4, vx: -this.p.face * rnd.range(10, 50), vy: rnd.range(-40, 10), t: .6 }); }
  /* forcing a door by hand: twice the shoulder, then a kick. Every beat ends with the hit. Returns the pose and where you stand */
  ramPose() {
    const b = this.busy, p = this.p, u = b.t / DOOR_BEAT % 1, n = Math.floor(b.t / DOOR_BEAT), after = u < .16, kick = (after ? n - 1 : n) % 3 === 2, at = b.ram.x * 4 + 2 - p.face * (kick ? 11 : 10);
    if (after && n > 0) return [kick ? 'kick' : 'ram', at]; if (kick) return u > .84 ? ['kick', at] : ['idle', at - p.face * 2];
    const back = u < .5 ? clamp((u - .16) / .3, 0, 1) : u < .8 ? 1 : 1 - (u - .8) / .2; return [u > .8 ? 'ram' : back < 1 ? 'run' + (this.t * 8 & 3) : 'idle', at - p.face * 9 * back];
  }
  /* first aid: down on one knee, the open kit next to you, both hands busy */
  kneel(v, label, time, fn) {
    const p = this.p; if (v) p.face = Math.abs(v.x - p.x) > 2 ? sign(v.x - p.x) : p.face; this.hold(label, time, fn); const b = this.busy; b.kneel = { x: v && this.free(v.x - p.face * 11, p.y, 11) ? v.x - p.face * 11 : p.x }; b.every = .4;
    b.each = () => { Sound.play('step'); for (let i = 0; i < 2; i++) this.fx.push({ k: 'bit', c: i ? C.white : C.lime, x: b.kneel.x + p.face * 11, y: p.y - 8, vx: rnd.range(-18, 18), vy: rnd.range(-50, -25), t: .45 }); };
  }
  openLocked(d) {
    const p = this.p; if (Math.abs(d.x * 4 + 2 - p.x) > 3) p.face = sign(d.x * 4 + 2 - p.x);
    const sore = () => { this.busy = null; Sound.play('bad'); this.speakUp($t('My shoulder! I cannot go on like this. I need the axe.')); }; if (p.hp <= 20) { sore(); return; }
    if (!d.force) this.speakUp($t('Phew, that is solid. With an axe this would take seconds!')); this.hold($t('Forcing the door by hand'), forceTime(), () => { d.locked = false; d.force = 0; this.setDoor(d, true); this.ramHit(d, 10); Sound.play('chop'); });
    const b = this.busy; b.ram = d; b.t = Math.floor((d.force || 0) / DOOR_BEAT) * DOOR_BEAT; b.n = Math.round(b.t / DOOR_BEAT); b.every = DOOR_BEAT; b.each = () => { this.ramHit(d, 4); p.hp -= DOOR_HURT * (Save.data.opt.relaxed ? .6 : 1); if (p.hp <= 20) sore(); else if (b.n % 10 === 0) this.speakUp(rnd.pick([$t('Ouch, my shoulder!'), $t('Ow! This door is winning.')])); }; // it stays loosened when you stop
  }
  setDoor(d, open) { d.open = open; for (let k = 0; k < d.h; k++) { const i = this.sim.i(d.x, d.y - k); if (this.sim.mat[i] === M.char) { this.sim.set(d.x, d.y - k, M.air); continue; } this.sim.set(d.x, d.y - k, open ? M.air : d.mat || M.door); } }
  /* a car hits you and everybody on the road with you: a third of the health is gone. Whoever ducks or lies on the ground is spared */
  carHit(a, from = 0) {
    const p = this.p, hurt = v => { v.air = Math.max(1, v.air - 33); v.injured = true; v.trail = null; v.vx = -110; v.vy = -120; if (v.animal) return; v.ground = false; v.say = $t('Ouch! My leg!'); v.sayT = 2.5; };
    for (const v of this.vict) if (v.trail && !v.held && !v.safe && v.x > from && Math.abs(a.x - v.x) < 16) hurt(v); if (Math.abs(a.x - p.x) >= 16 || p.x <= from || p.crouch || p.inv > 0) return;
    const v = this.carry; if (v) { this.dropVictim(); hurt(v); } this.hurt(33, 'hit'); p.vx = -150; p.vy = -110; Game.bump(7); UI.toast($t('Hit by a car! Wait for a gap, duck, or stop the traffic with cones.'), 3);
  }
  dropVictim() { const v = this.carry; if (!v) return; v.x = this.p.x; v.y = this.p.y; v.vx = v.vy = 0; v.held = false; this.carry = null; }
  deliver(v) { if (this.carry === v) this.carry = null; v.held = false; v.safe = true; v.flip = !!v.to; v.y = this.site.G * 4; if (v.to) v.x = v.to.x + 13; else { const all = this.spots().filter(q => !this.vict.some(o => o.spot && o.spot.x === q.x)), lies = v.ko || v.injured, row = all.filter(q => q.y === (all[0] || q).y), q = all.length ? row[lies ? 0 : row.length - 1] : { x: this.tapeX - 12, y: 0 }; v.spot = q; v.moving = false; if (lies || v.fly) { v.x = q.x; v.y -= q.y; } } /* who can walk goes to a free place, the injured lie right behind the tape */ v.say = v.thanks || $t('Thank you!'); v.sayT = 3; if (v.ko) v.hurtOut = true; Sound.play(v.ko ? 'ok' : 'coin'); if (!v.ko) this.run.cookies += v.animal ? 2 : 3; for (let i = 0; i < 12; i++) this.fx.push({ k: 'bit', c: [C.yellow, C.pink, C.lime][i % 3], x: v.x, y: v.y - 16, vx: rnd.range(-60, 60), vy: rnd.range(-90, -20), t: 1 }); }
  /* spreader mini-game: press when the needle is in the green zone */
  startMini(target) { const tx = target.x ?? null; if (tx !== null) { const x = target.shutter ? tx * 4 + 2 : tx; if (Math.abs(x - this.p.x) > 2) this.p.face = sign(x - this.p.x); } this.mini = { target, n: 0, need: 3, pos: 0, dir: 1, zone: .5, w: Save.data.opt.relaxed ? .34 : .22, shake: 0 }; this.newZone(); }
  newZone() { this.mini.zone = rnd.range(.2, .8); }
  updateMini(dt) {
    const m = this.mini, click = Input.mouse.down && m.up; m.up = !Input.mouse.down; m.pos += m.dir * dt * (.85 + m.n * .22); if (m.pos > 1) { m.pos = 1; m.dir = -1; } if (m.pos < 0) { m.pos = 0; m.dir = 1; } UI.mini(m); if (Input.pressed('jump')) { this.mini = null; UI.mini(null); return; }
    if (Input.pressed('fire') || click) { if (Math.abs(m.pos - m.zone) < m.w / 2) { m.n++; Sound.play('load'); Game.bump(3); for (let i = 0; i < 6; i++) this.fx.push({ k: 'ember', x: this.p.x + this.p.face * 12, y: this.p.y - 12, vx: rnd.range(-60, 60), vy: rnd.range(-60, 0), t: .6 }); this.newZone(); if (m.n >= m.need) { const t = m.target; this.mini = null; UI.mini(null); Sound.play('ok'); if (t.trapped !== undefined) { Object.assign(t, { trapped: false, fixed: false, injured: true, y: this.site.G * 4 }); if (t.freed) { t.say = t.freed; t.sayT = 2; } } else if (t.shutter) { t.locked = false; this.setDoor(t, true); t.broken = true; } else { t.done = true; t.run(this); } } } else { Sound.play('bad'); m.shake = .3; m.n = Math.max(0, m.n - 1); } }
  }
  openTruck() { this.truckOpen = true; this.p.vx = 0; Sound.play('door'); UI.openTruck(this); }
  closeTruck() { this.truckOpen = false; UI.closeTruck(); UI.tools(this); }
  putAway(id) { if (id === 'hose') { this.hoseFrom = null; this.rope = []; this.hoses++; if (this.stock.includes('hose')) return; } this.stock.push(id); } // the truck has several hoses
  takeItem(id) {
    if (WORN.includes(id)) { if (this.worn[id]) { delete this.worn[id]; this.stock.push(id); } else { if (id === 'hazmat' || (id === 'scba' && this.worn.hazmat)) { /* both may be worn */ } this.worn[id] = 1; this.stock.splice(this.stock.indexOf(id), 1); } Sound.play('gear'); }
    else if (this.hands.includes(id)) { this.removeTool(id); this.putAway(id); if (REFILL.includes(id)) this.uses[id] = Math.max(this.uses[id], 100); Sound.play('click'); }
    else { if (this.hands.length >= this.maxHands) { const old = this.hands[this.cur]; this.hands.splice(this.cur, 1); this.putAway(old); if (REFILL.includes(old)) this.uses[old] = 100; } this.stock.splice(this.stock.indexOf(id), 1); if (id === 'hose' && --this.hoses > 0) this.stock.push('hose'); this.hands.push(id); this.cur = this.hands.length - 1; Sound.play('gear'); if (id === 'hose' && !Save.data.seen.flow && !this.run.train) { Save.data.seen.flow = 1; Save.store(); UI.toast(byDevice($t('Mouse wheel or R changes the strength of the jet.'), $t('The "Water" button changes the strength of the jet.'), $t('{key} changes the strength of the jet.', { key: key('flow') })), 4); } if (id === 'ladder' && !Save.data.seen.parts && !this.run.train) { Save.data.seen.parts = 1; Save.store(); UI.toast(byDevice($t('Mouse wheel or R plugs ladder parts on or takes them off.'), $t('The "Length" button plugs ladder parts on or takes them off.'), $t('{key} plugs ladder parts on or takes them off.', { key: key('flow') })), 4); } }
    UI.tools(this);
  }
  /* the ground sheet: every item has its place on it */
  /* the red and white tape between the equipment and the danger. People behind it are safe and wait there, well spread out */
  setTape() {
    const S = this.site, s = this.sim, end = this.sheetEnd(), G = S.G; let lim = S.w * 4; for (let x = SHEET_X >> 2; x < S.w && lim === S.w * 4; x++) for (let y = G - 14; y < G; y++) if (s.mat[s.i(x, y)] !== M.air) { lim = x * 4; break; }
    for (const d of S.doors) lim = Math.min(lim, d.x * 4); for (const v of S.victims) lim = Math.min(lim, v.x); for (const w of S.waters || []) lim = Math.min(lim, w.x0 * 4 + 10); let x = Math.max(end + 24, Math.min(end + 100, lim - 24)); if (S.hydrant !== undefined && Math.abs(S.hydrant * 4 - x) < 16) x = S.hydrant * 4 + (S.hydrant * 4 + 18 < lim - 12 ? 18 : -18); this.tapeX = Math.round(x);
  }
  spots() { const a = this.tapeX - 13, b = this.sheetEnd() + 36, n = Math.max(1, Math.floor((a - b) / 17) + 1), l = []; for (const [o, y] of [[0, 0], [8, 4]]) for (let i = 0; i < n; i++) l.push({ x: a - o - i * 17, y }); return l; }
  drawTape(c, front) {
    if (this.run.calm) return; const X = this.tapeX, G = this.site.G * 4, post = (x, y) => { R(c, C.black, x - 2, y - 21, 4, 21); R(c, C.black, x - 4, y - 1, 8, 3); for (let i = 0; i < 5; i++) R(c, i % 2 ? C.white : C.red, x - 1, y - 20 + i * 4, 2, 4); R(c, C.slate, x - 3, y, 6, 1); };
    if (!front) { post(X - 9, G + 1); return; } const near = clamp(1.4 - Math.abs(this.p.x - X) / 14, 0, 1), up = near * near * 9; // it goes up a little when you pass
    for (const h of [18, 10]) for (let i = 0; i <= 18; i++) { const k = i / 18, y = Math.round(lerp(G + 1, G + 13, k) - h + Math.sin(k * Math.PI) * (2 - up)); R(c, C.black, X - 9 + i, y - 1, 1, 5); } for (const h of [18, 10]) for (let i = 0; i <= 18; i++) { const k = i / 18, y = Math.round(lerp(G + 1, G + 13, k) - h + Math.sin(k * Math.PI) * (2 - up)); R(c, (i >> 2) % 2 ? C.white : C.red, X - 9 + i, y, 1, 3); } post(X + 9, G + 13);
  }
  layoutSheet() { const n = this.sheet.length, gap = Math.min(14, 84 / Math.max(1, n - 1)); this.sheet.forEach((q, i) => { q.x = SHEET_X + i * gap; q.row = i % 2; }); this.sheetGap = gap; }
  sheetEnd() { return this.sheet.length ? this.sheet[this.sheet.length - 1].x : SHEET_X; }
  nearSheet() { const p = this.p; if (p.mode !== 'walk' || Math.abs(p.y - this.site.G * 4) > 10) return null; let best = null, bd = 11; for (const q of this.sheet) { const d = Math.abs(q.x - p.x); if (d < bd) { bd = d; best = q; } } return best; }
  callBackup(id) { if (this.backup.find(b => b.id === id)) return; this.calls++; this.backup.push({ id, t: 22 }); Sound.play('msg'); UI.toast($t('{item} is on its way: about 20 seconds.', { item: ITEMS[id].name }), 2.4); UI.openTruck(this); }
  updateBackup(dt) { for (const b of this.backup) { b.t -= dt; if (b.t <= 0) { this.stock.push(b.id); if (!this.sheet.some(q => q.id === b.id)) { this.sheet.push({ id: b.id }); this.layoutSheet(); } b.gone = true; Sound.play('ok'); UI.toast($t('{item} has arrived. It is on the sheet.', { item: ITEMS[b.id].name }), 2.6); if (this.truckOpen) UI.openTruck(this); } } this.backup = this.backup.filter(b => !b.gone); if (this.supply(this.truckDev) === 'endless') this.tank = Math.min(this.tankMax, this.tank + dt * 40); else if (this.tank < this.tankMax && !this.leak && !(this.sprayOn && !this.endless)) { this.tank = Math.min(this.tankMax, this.tank + dt * (this.run.train ? this.site.refill || 6 : .9)); // no long waits in training
 } }

  /* the water cannon tries many arcs and takes one that really reaches a burning cell */
  /* ---------- hoses ----------
     A hose has two ends. hoseFrom: where the other end of the hose in your hands is connected (null: it is still rolled up). With water in it you can
     spray with the loose end, or connect that to another device: then it stays there as a line in this.lines and your hands are free. You can also lay
     the loose end down: then the line ends in { kind: 'end', x, y, face }, and the water runs out there. */
  devOf(q) { return q.dev = q.dev || { kind: q.kind, q }; }
  devices() { const l = [this.truckDev]; if (this.hydrantOn) l.push(this.hydrantDev); for (const q of this.placed) if (q.kind === 'monitor' || q.kind === 'pump') l.push(this.devOf(q)); return l; }
  devPos(d) { const G = this.site.G * 4; return d.kind === 'truck' ? { x: Math.round(this.truckX) - 44, y: G - 12 } : d.kind === 'hydrant' ? { x: this.site.hydrant * 4, y: G - 8 } : { x: d.q.x, y: d.q.y - (d.kind === 'pump' ? 6 : 3) }; }
  devName(d) { return d.kind === 'truck' ? $t('truck') : d.kind === 'hydrant' ? $t('hydrant') : d.kind === 'pump' ? $t('pump') : $t('water cannon'); }
  /* the loose end on the floor */
  layDown() {
    const p = this.p; let x = p.x; for (let k = 1; k <= 8; k++) if (this.free(p.x + p.face * k, p.y, 8) && this.floorAt(p.x + p.face * k, p.y, false)) x = p.x + p.face * k; else break;
    const r = this.rope.slice(); r.push({ x, y: p.y - 2, fix: 2 }); this.lines.push({ a: this.hoseFrom, b: { kind: 'end', x, y: p.y, face: p.face }, rope: r }); this.hoseOn = false; this.hoseFrom = null; this.rope = []; this.removeTool('hose'); Sound.play('click');
  }
  pickEnd(l) { this.lines.splice(this.lines.indexOf(l), 1); this.hoseFrom = l.a; const r = l.rope.slice(0, -1); r.ax = this.devPos(l.a).x; this.rope = r; this.hands.push('hose'); this.cur = this.hands.length - 1; UI.tools(this); Sound.play('click'); }
  linesAt(d) { return this.lines.filter(l => l.a === d || l.b === d); }
  other(l, d) { return l.a === d ? l.b : l.a; }
  /* what comes out of a device: 'endless', 'tank' or null. A hydrant or pump that is connected to the truck keeps its tank full */
  supply(d) {
    const src = o => o.kind === 'hydrant' || (o.kind === 'pump' && o.q.wet !== false); if (!d) return null; if (d.kind === 'hydrant' || d.kind === 'pump') return src(d) ? 'endless' : null; const far = this.linesAt(d).map(l => this.other(l, d)); if (far.some(src)) return 'endless';
    return d.kind === 'truck' ? 'tank' : far.some(o => o.kind === 'truck') ? this.supply(this.truckDev) : null;
  }
  get endless() { return !!this.always || (this.hands.includes('hose') && this.supply(this.hoseFrom) === 'endless'); }
  set endless(v) { this.always = v; }
  get anchor() { return this.hoseFrom && this.devPos(this.hoseFrom); }
  canJoin(a, b) { const src = d => d.kind !== 'monitor'; return a !== b && (src(a) || src(b)) && !(['hydrant', 'pump'].includes(a.kind) && ['hydrant', 'pump'].includes(b.kind)) && ![a, b].some(d => d.kind === 'monitor' && this.linesAt(d).length); }
  /* where the end in your hands fits */
  ports() { if (!this.hands.includes('hose') || this.hoseOn || this.carry || this.away) return []; return this.devices().filter(d => this.hoseFrom ? this.hoseFrom !== d && this.canJoin(this.hoseFrom, d) : d.kind !== 'monitor' || !this.linesAt(d).length); }
  drawPorts(c, cx) {
    const arrow = (x, y) => { [[11, 0], [9, 2], [5, 4], [1, 6]].forEach(([w, j]) => R(c, C.black, x - (w >> 1) - 1, y + j - 1, w + 2, 4)); R(c, C.black, x - 3, y - 6, 7, 7); R(c, C.sky, x - 2, y - 5, 5, 6); [[11, 0], [9, 2], [5, 4], [1, 6]].forEach(([w, j]) => R(c, C.sky, x - (w >> 1), y + j, w, 2)); }, b = Math.round(Math.sin(this.t * 6) * 2);
    for (const d of this.ports()) {
      const o = this.devPos(d), x = o.x - cx; if (x < -4 || x > VIEW.w + 4) { const e = x < 0 ? 12 : VIEW.w - 12, s = x < 0 ? -1 : 1, y = o.y - 10; R(c, C.black, e - 9, y - 9, 18, 18); R(c, C.sky, e - 8, y - 8, 16, 16); blit(c, icon('hose'), e, y + 8, false, 1); for (let i = 0; i < 4; i++) R(c, C.sky, e + s * (9 + i) - (s < 0 ? 1 : 0), y - 3 + i, 1, 7 - i * 2); continue; } // out of the picture: a sign at the edge
      const r = 7 + (this.t * 3 & 1); for (const [a, e] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { R(c, C.black, x + a * r - (a > 0 ? 3 : 1), o.y + e * r - 1, 5, 3); R(c, C.black, x + a * r - 1, o.y + e * r - (e > 0 ? 3 : 1), 3, 5); } for (const [a, e] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { R(c, C.sky, x + a * r - (a > 0 ? 2 : 0), o.y + e * r, 3, 1); R(c, C.sky, x + a * r, o.y + e * r - (e > 0 ? 2 : 0), 1, 3); }
      arrow(x, o.y - 24 + b);
    }
  }
  hoseActs(add) {
    const p = this.p; if (p.mode !== 'walk') return;
    if (!this.hands.includes('hose')) { if (this.hands.length < this.maxHands) for (const l of this.lines) if (l.b.kind === 'end' && Math.abs(l.b.x - p.x) < 14 && Math.abs(l.b.y - p.y) < 12) add(Math.abs(l.b.x - p.x), $t('Pick up the end of the hose'), () => this.pickEnd(l), 1); }
    else if (this.hoseFrom && !this.hoseOn && p.ground && Math.abs(p.vx) < 5 && !this.findClimb(true)) add(60, $t('Hold: lay the end of the hose down'), () => this.layDown(), 0, false, true);
    for (const d of this.devices()) {
      const o = this.devPos(d), dx = Math.abs(o.x - p.x); if (dx > 14 || Math.abs(o.y - p.y) > 20) continue; const dev = { device: this.devName(d) }, L = this.linesAt(d);
      if (this.hands.includes('hose')) {
        if (!this.hoseFrom) { if (d.kind !== 'monitor' || !L.length) add(dx, $t('Connect the hose to the {device}', dev), () => { this.hoseFrom = d; this.rope = []; this.cur = this.hands.indexOf('hose'); UI.tools(this); Sound.play('gear'); if (d.kind === 'monitor') UI.toast($t('Now connect the other end to the truck, a hydrant or a pump.'), 3); }, 2); }
        else if (this.hoseFrom === d) add(dx + 12, $t('Hold: take the hose off the {device}', dev), () => { this.hoseFrom = null; this.rope = []; Sound.play('click'); }, 0, false, true);
        else if (this.canJoin(this.hoseFrom, d)) add(dx, $t('Connect the hose to the {device}', dev), () => { const r = this.rope.slice(); r.push({ x: o.x, y: p.y - 1, v: 0 }, { x: o.x, y: o.y, fix: 2 }); this.lines.push({ a: this.hoseFrom, b: d, rope: r }); this.hoseFrom = null; this.rope = []; this.removeTool('hose'); Sound.play('ok'); }, 2);
      } else if (L.length && d.kind !== 'monitor' && this.hands.length < this.maxHands) add(dx + 6, $t('Hold: take the hose off the {device}', dev), () => {
        const l = L[L.length - 1], o2 = this.other(l, d); if (o2.kind === 'end') { this.lines.splice(this.lines.indexOf(l), 1); this.hoseFrom = null; this.rope = []; this.hands.push('hose'); this.cur = this.hands.length - 1; UI.tools(this); Sound.play('click'); return; } /* the whole hose is loose: roll it up */ this.lines.splice(this.lines.indexOf(l), 1); this.hoseFrom = o2; const r = l.rope.slice(); if (l.a === d) r.reverse(); r.ax = this.devPos(this.hoseFrom).x; this.rope = r; this.hands.push('hose'); this.cur = this.hands.length - 1; UI.tools(this); Sound.play('click'); }, 0, false, true);
      if (d.kind === 'monitor') add(dx + 2, $t('Aim the water cannon'), () => this.startAim(d.q), 1);
    }
  }
  /* ---------- water cannon: you aim it by hand ---------- */
  startAim(q) { this.aimAt = q; this.aimReady = false; this.aimMouse = null; UI.toast(byDevice($t('Aim with the mouse or the arrow keys. The dots show where the water lands.'), $t('Drag on the picture to aim. The dots show where the water lands.'), $t('Aim with a stick. The dots show where the water lands.')), 4); }
  updateAim(dt) {
    const q = this.aimAt, m = Input.mouse, ax = Input.axis(); let want = null; if (Pad.on) { const a = Pad.aim || (Math.hypot(ax.x, ax.y) > .5 ? ax : null); if (a) want = Math.atan2(a.y, a.x); }
    else { if (ax.x || ax.y) { this.aimMouse = [m.x, m.y]; const up = q.a > -Math.PI / 2 ? -1 : 1; q.a += (ax.x + (Math.abs(q.a + Math.PI / 2) < .03 && ax.y < 0 ? 0 : ax.y * -up)) * dt * 1.1; } else if (m.down || (m.live && (!this.aimMouse || Math.hypot(m.x - this.aimMouse[0], m.y - this.aimMouse[1]) > 3))) { this.aimMouse = null; want = Math.atan2(m.y - (q.y - 10), m.x + this.cam - q.x); } }
    if (want !== null) { if (want > Math.PI / 2) want -= Math.PI * 2; q.a += clamp(clamp(want, -Math.PI - .15, .15) - q.a, -5 * dt, 5 * dt); } q.a = clamp(q.a, -Math.PI - .15, .15); this.p.face = Math.cos(q.a) < 0 ? -1 : 1;
    UI.prompt($t('Done aiming')); const click = m.down && !Input.touch; if (!click && !Input.down('fire') && !Input.down('use')) this.aimReady = true; if (Math.abs(q.x - this.p.x) > 30 || (this.aimReady && (click || Input.pressed('use') || Input.pressed('fire') || Input.pressed('jump')))) { this.aimAt = null; this.aimEnd = this.t; Sound.play('ok'); }
  }
  drawAim(c) { // the way the water takes
    const q = this.aimAt, s = this.sim; if (!q) return; let x = q.x + Math.cos(q.a) * 12, y = q.y - 10 + Math.sin(q.a) * 12, vy = Math.sin(q.a) * CANNON_V, n = 0; const vx = Math.cos(q.a) * CANNON_V; for (let t = 0; t < WATER_T; t += .01) { vy += 2.6; x += vx * .01; y += vy * .01; const i = Math.floor(x / 4), j = Math.floor(y / 4); if (x < 0 || x > this.site.w * 4 || s.blockAt(i, j) || (s.ok(i, j) && s.burn[s.i(i, j)] > 0)) break; if (++n % 4 === 0) { R(c, C.black, x - 1, y - 1, 4, 4); R(c, C.white, x, y, 2, 2); } }
    const r = 4 + (this.t * 6 & 1); for (const [a, b, w, h] of [[-r, -r, 3, 1], [-r, -r, 1, 3], [r - 2, -r, 3, 1], [r, -r, 1, 3], [-r, r, 3, 1], [-r, r - 2, 1, 3], [r - 2, r, 3, 1], [r, r - 2, 1, 3]]) { R(c, C.black, x + a - 1, y + b - 1, w + 2, h + 2); } for (const [a, b, w, h] of [[-r, -r, 3, 1], [-r, -r, 1, 3], [r - 2, -r, 3, 1], [r, -r, 1, 3], [-r, r, 3, 1], [-r, r - 2, 1, 3], [r - 2, r, 3, 1], [r, r - 2, 1, 3]]) R(c, C.yellow, x + a, y + b, w, h);
  }
  drawCannon(c, x, y, a, alpha = 1) {
    c.globalAlpha = alpha; for (const d of [-1, 1]) for (let i = 0; i < 6; i++) R(c, C.black, x + d * (2 + i) - 1, y - 6 + i, 3, 3); R(c, C.black, x - 4, y - 9, 8, 7); R(c, C.slate, x - 3, y - 8, 6, 5); R(c, C.silver, x - 1, y - 4, 2, 2); const cs = Math.cos(a), sn = Math.sin(a);
    for (let i = -3; i < 13; i++) R(c, C.black, Math.round(x + cs * i) - 3, Math.round(y - 10 + sn * i) - 3, 6, 6); for (let i = -3; i < 13; i++) { const w = i > 9 ? 2 : 4; R(c, i > 9 ? C.silver : i > 7 ? C.yellow : C.red, Math.round(x + cs * i) - w / 2, Math.round(y - 10 + sn * i) - w / 2, w, w); } c.globalAlpha = 1;
  }
  /* takes water from the surface of everything connected to (x, y), so the level sinks evenly; gives back what it could not take */
  suck(x, y, want) {
    const s = this.sim, seen = new Set(), list = []; for (let d = 0; d < 4; d++) if (s.ok(x, y - d)) list.push(s.i(x, y - d)); list.forEach(k => seen.add(k)); let top = 1e9;
    for (let n = 0; n < list.length && n < 1500; n++) { const k = list[n]; if (s.water[k] < .02 && n > 3) continue; if (s.water[k] >= .02) top = Math.min(top, k / s.w | 0); for (const d of [-1, 1, -s.w, s.w]) { const q = k + d; if (q >= 0 && q < s.water.length && !seen.has(q) && s.water[q] >= .02) { seen.add(q); list.push(q); } } }
    for (let row = top; want > .001 && row < top + 40; row++) { const L = list.filter(k => (k / s.w | 0) === row && s.water[k] >= .02).sort((a, b) => s.water[a] - s.water[b]); L.forEach((k, i) => { const a = Math.min(s.water[k], want / (L.length - i)); s.water[k] -= a; want -= a; }); } return want;
  }
  /* A pump takes in water and has to get rid of it: without a hose it shoots up and falls back, with a closed hose it waits. In a flooded place (drain)
     the level only sinks if the water leaves the house: through the end of a hose outside, into the truck or through the water cannon */
  stepPump(q) {
    const s = this.sim, d = this.devOf(q), L = this.linesAt(d), held = this.hoseFrom === d && this.hands.includes('hose'), cx = Math.floor(q.x / 4), cy = Math.floor(q.y / 4) - 1;
    if (q.drain) { let n = 0; for (let x = cx - 45; x <= cx + 45; x++) for (let y = cy - 3; y <= cy; y++) if (s.ok(x, y)) n += s.water[s.i(x, y)]; q.wet = n > (q.wet === false ? 3 : .8); } else q.wet = true; if (!q.wet) return;
    if (!L.length && !held) { for (let i = 0; i < 3; i++) this.drops.push({ k: 'water', x: q.x + rnd.range(-1.5, 1.5), y: q.y - 13, vx: rnd.range(-16, 16), vy: -rnd.range(185, 225), t: 2.4, pw: .4, w: q.drain ? 0 : .008 }); this.gush = Math.max(this.gush, .6); return; }
    if (!q.drain) return; let out = held && this.sprayOn ? this.nozzle() : null; for (const l of L) { const o = this.other(l, d); if (o.kind === 'end') out = [o.x, o.y - 3]; else if (o.kind === 'monitor') out = [o.q.x, o.q.y - 9]; else if (o.kind === 'truck' && (this.tank < this.tankMax - 1 || this.sprayOn)) out = [0, 0]; }
    if (!out) return; const i = Math.floor(out[0] / 4), j = Math.floor(out[1] / 4); if (s.ok(i, j) && s.inside[s.i(i, j)]) { q.back = this.t; return; } // it runs back
    let left = this.suck(cx, cy, .45); for (let r = 0; r < 46 && left > 0; r++) for (const dx of r ? [-r, r] : [0]) for (let dy = 0; dy > -4 && left > 0; dy--) { const x = cx + dx, y = cy + dy; if (!s.ok(x, y)) continue; const k = s.i(x, y), a = Math.min(left, s.water[k]); s.water[k] -= a; left -= a; } // also puddles that are not connected
  }
  /* water runs out of every hose end that lies on the floor */
  stepEnds(dt) {
    this.leak = false; for (const l of this.lines) {
      const e = l.b; if (e.kind !== 'end') continue; const w = this.waterOff ? null : this.supply(l.a); e.on = !!w && (w === 'endless' || this.tank > 0); if (!e.on) continue;
      if (w === 'tank') { this.leak = true; this.tank = Math.max(0, this.tank - dt * FLOW[1].use); } this.gush = Math.max(this.gush, .6);
      const own = l.a.kind === 'pump' && l.a.q.drain; for (let i = 0; i < 4; i++) { const a = -.32 + Math.sin(this.t * 7) * .12 + rnd.range(-.14, .14), v = rnd.range(85, 135); this.drops.push({ k: 'water', x: e.x + e.face * 5, y: e.y - 4, vx: Math.cos(a) * v * e.face, vy: Math.sin(a) * v, t: 1.6, pw: .5, w: own ? .004 : .02 }); }
    }
  }
  stepPlaced(dt) {
    const s = this.sim, S = this.site; this.gush = 0; this.stepEnds(dt); for (const q of this.placed) {
      if (q.kind === 'pump') this.stepPump(q);
      if (q.kind === 'monitor') { // sprays where you aimed it, as long as a hose brings water
        const w = this.supply(this.devOf(q)); if (!w) continue; if (w === 'endless' || this.tank >= 8) q.dry = false; else if (this.tank <= 0) q.dry = true; if (q.dry) continue; /* waits for some pressure instead of stuttering */ if (w === 'tank') this.tank = Math.max(0, this.tank - dt * 1.1);
        for (let i = 0; i < 6; i++) { const a = q.a + rnd.range(-.07, .07), v = CANNON_V; this.drops.push({ k: 'water', x: q.x + Math.cos(q.a) * 12, y: q.y - 10 + Math.sin(q.a) * 12, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: WATER_T, pw: 2.4 }); }
      }
      if (q.sq > 0) q.sq = Math.max(0, q.sq - dt * 2);
    }
  }
  updateDrops(dt) {
    const s = this.sim; if (this.drops.length > 2500) this.drops.splice(0, this.drops.length - 2500); // only a safety net: a full jet straight up is about 1200 drops
    for (const d of this.drops) {
      d.t -= dt; if (d.k === 'water') d.vy += 260 * dt; else { d.vx *= 1 - dt * 1.8; d.vy = d.vy * (1 - dt * 1.8) + (d.k === 'foam' ? 150 : 20) * dt; } const st = Math.max(1, Math.ceil(Math.max(Math.abs(d.vx), Math.abs(d.vy)) * dt / 3)); let ox = d.x, oy = d.y;
      for (let k = 0; k < st; k++) { ox = d.x; oy = d.y; d.x += d.vx * dt / st; d.y += d.vy * dt / st; const x = Math.floor(d.x / 4), y = Math.floor(d.y / 4); if (y < 0) continue; if (!s.ok(x, y)) { d.t = 0; break; } if (d.x < 260 && this.soak(d)) { d.t = 0; break; } const i = s.i(x, y), m = s.mat[i], hot = s.burn[i] > 0 || s.glow[i] > 0 || (FLAM[m] && s.temp[i] > 130) || m === M.chem; if (hot || BLOCK[m]) { const r = s.douse(x, y, d.k, d.pw); this.site.hit(this, x, y, d); if (d.k === 'water' && s.burning) { const q = s.pushFuel(x, y); if (q) { for (let n = 0; n < 6; n++) this.fx.push({ k: 'ember', x: q[0] * 4, y: q[1] * 4 - 2, vx: rnd.range(-50, 50), vy: rnd.range(-90, -30), t: .8 }); Sound.play('steam'); } } if (d.k === 'water') { const cx = Math.floor(ox / 4), cy = Math.floor(oy / 4); if (s.ok(cx, cy) && !BLOCK[s.mat[s.i(cx, cy)]] && r < 900) s.water[s.i(cx, cy)] = Math.min(1, s.water[s.i(cx, cy)] + (d.w ?? .035)); if (Math.random() < .35) this.fx.push({ k: 'drip', x: ox, y: oy, vx: rnd.range(-45, 45), vy: rnd.range(-60, 5), t: .35 }); } if (r > 180 && r < 900 && Math.random() < .3) this.fx.push({ k: 'steam', x: ox, y: oy, vx: rnd.range(-10, 10), vy: -28, t: .8 }); if (hot && !BLOCK[m] && Math.random() < .5 && d.k === 'water') continue; d.t = 0; break; } else { if (FLAM[m]) s.wet[i] = Math.min(1, s.wet[i] + .04); if (d.k !== 'co2') s.smoke[i] *= .96; s.temp[i] = Math.max(20, s.temp[i] - 8); this.site.hit(this, x, y, d); } }
    } this.drops = this.drops.filter(d => d.t > 0);
  }
  /* spray the crew at the truck and they complain. Most of the water flies on. */
  soak(d) {
    const G = this.site.G * 4; for (const m of this.crew) if (d.past !== m && Math.abs(d.x - m.x) < 5 && d.y < G - 1 && d.y > G - 23) { d.past = m; m.hit = .25; m.kind = d.k; m.dir = sign(d.vx); if (d.k === 'foam') m.foam = Math.min(1, m.foam + .03); else m.wet = Math.min(1, m.wet + .03); m.sum = (m.sum || 0) + 1; this.fx.push({ k: 'drip', x: d.x, y: d.y, vx: rnd.range(-50, 50), vy: rnd.range(-60, 0), t: .4 }); return Math.random() < .4; } return false;
  }
  updateCrew(dt) {
    for (const m of this.crew) {
      if (m.who === 'hilda') m.x = this.sheetEnd() + 15; const L = SOAKED[m.who]; m.hit -= dt; m.sayT -= dt; m.wait -= dt; m.wet = Math.max(0, m.wet - dt * .06); m.foam = Math.max(0, m.foam - dt * .05); if (m.wet > .15 && Math.random() < m.wet * .25) this.fx.push({ k: 'drip', x: m.x + rnd.range(-4, 4), y: this.site.G * 4 - rnd.range(6, 20), vx: 0, vy: 5, t: .5 });
      if (m.hit > 0 && m.sum > 9 && m.wait <= 0) { const own = m.kind === 'water' && this.sprayOn ? this.flow : 1; m.say = m.kind !== 'water' ? L[m.kind][m.n % L[m.kind].length] : own === 2 && !m.full ? (m.full = 1, m.n--, L.full) : own === 0 && !m.soft ? (m.soft = 1, m.n--, L.soft) : L.water[m.n % L.water.length]; m.n++; m.sayT = 2.4; m.wait = 2.6; m.angry = true; Sound.play(m.kind === 'water' ? 'splash' : 'bad'); }
      else if (m.hit < -1 && m.angry && m.sayT <= 0) { m.angry = false; m.sum = 0; m.say = L.end; m.sayT = 2; } else if (m.hit < -1 && !m.angry) m.sum = 0;
    }
  }
  drawCrew(c, G) {
    if (this.tip && this.tip.fresh && !(this.crew[0].sayT > 0)) { const x = this.crew[0].x, y = G - 36 + Math.round(Math.sin(this.t * 5) * 2); R(c, C.black, x - 4, y - 1, 9, 12); R(c, C.yellow, x - 3, y, 7, 10); R(c, C.black, x - 1, y + 1, 3, 5); R(c, C.black, x - 1, y + 7, 3, 2); } // he has something to say
    for (const m of this.crew) { const up = m.hit > 0, x = Math.round(m.x + (up ? m.dir * (1 + (this.t * 20 & 1)) : 0)); if (!m.x) continue; blit(c, sideDude(CAST[m.who], up || (m.who === 'theo' && this.done) ? 'wave' : 'idle'), x, G + 1, !!m.flip); if (m.foam > .05) for (let i = 0; i < m.foam * 26; i++) R(c, i % 3 ? C.white : C.silver, x - 6 + hash2(i, 3) * 10, G - 22 + hash2(i, 7) * 20, 3, 2); }
  }
  updateFx(dt) { if (this.fx.length > 260) this.fx.splice(0, this.fx.length - 260); for (const f of this.fx) { f.t -= dt; f.x += f.vx * dt; f.y += f.vy * dt; if (f.k === 'bit' || f.k === 'drip') f.vy += 260 * dt; if (f.k === 'ember') f.vy += 40 * dt; } this.fx = this.fx.filter(f => f.t > 0); if (this.swing > 0) this.swing -= dt; if (this.mini && this.mini.shake > 0) this.mini.shake -= dt; }
  /* the hose lies where you walked: a trail of points from the pump to your feet. Walk back and it is reeled in again. */
  updateRope(dt) {
    if (!this.hands.includes('hose') || !this.hoseFrom) { this.rope = []; return; } const p = this.p, a = this.anchor, G = this.site.G * 4, s = this.sim, up = p.mode === 'climb', fx = p.x, fy = p.y - 1; let r = this.rope;
    const lay = (x, y, fix) => { for (let q = r[r.length - 1], d = dist(q.x, q.y, x, y); d > 5; d -= 5) { r.push({ x: q.x + (x - q.x) * 5 / d, y: q.y + (y - q.y) * 5 / d, fix, v: 0 }); q = r[r.length - 1]; } };
    if (!r.length || r.ax !== a.x || dist(r[r.length - 1].x, r[r.length - 1].y, fx, fy) > 70) { r = this.rope = [{ x: a.x, y: a.y, fix: 2 }]; r.ax = a.x; if (Math.abs(p.y - G) < 24) r.push({ x: a.x + sign(fx - a.x) * 4, y: G - 1, v: 0 }); }
    const L = r[r.length - 1], dl = dist(L.x, L.y, fx, fy); let j = 1; while (j < r.length - 1 && !(dist(r[j].x, r[j].y, fx, fy) < Math.min(8, dl))) j++; if (j < r.length - 1) r.length = j + 1; else lay(fx, fy, up ? 1 : 0);
    const cl = this.climbables(); for (const q of r) { // it drops to the floor, unless it runs along a ladder or stairs
      if (q.fix === 2) continue; if (q.fix) { if (cl.some(c => { const k = c.y0 === c.y1 ? 0 : clamp((q.y - c.y0) / (c.y1 - c.y0), 0, 1); return Math.abs(lerp(c.x0, c.x1, k) - q.x) < 9 && q.y > Math.min(c.y0, c.y1) - 8 && q.y < Math.max(c.y0, c.y1) + 3; })) continue; q.fix = 0; }
      const cx = Math.floor(q.x / 4), cy = Math.floor((q.y + 1.2) / 4); if (s.blockAt(cx, cy) || s.platAt(cx, cy)) { q.v = 0; continue; } q.v = Math.min((q.v || 0) + 500 * dt, 220); let y = q.y + q.v * dt; const ny = Math.floor((y + 1.2) / 4); if (ny > cy && (s.blockAt(cx, ny) || s.platAt(cx, ny))) { y = ny * 4 - 1; q.v = 0; } q.y = y; }
  }
  /* treats: they fall down, animals on the same level come and eat, and while they eat they do not run away */
  updateTreats(dt) {
    for (const t of this.treats) if (!t.down) { t.vy += 520 * dt; const nx = t.x + t.vx * dt; if (this.sim.blockAt(Math.floor(nx / 4), Math.floor((t.y - 1) / 4))) t.vx = 0; else t.x = nx; for (let k = Math.ceil(t.vy * dt); k > 0; k--) { if (this.floorAt(t.x, Math.round(t.y), false)) { t.down = true; t.y = Math.round(t.y); Sound.play('step'); break; } t.y += 1; } if (t.vy < 0) t.y += t.vy * dt; } this.treats = this.treats.filter(t => t.food > 0 && t.y < 400);
  }
  eatTreat(v, dt) {
    let t = null, bd = 190; for (const q of this.treats) if (q.down) { const d = Math.abs(q.x - v.x); if (Math.abs(q.y - v.y) < 10) { if (d < bd) { bd = d; t = q; } } else if (v.kind === 'cat' && q.y - v.y > 30 && d < 190 && !v.told) { v.told = 1; UI.toast($t('{who} wants the treat, but is too scared to climb down. Go up there!', { who: v.name }), 3.5); } }
    v.eat = null; if (!t) return false; const d = sign(t.x - v.x) || 1; v.flee = false; v.scared = 0;
    if (bd > 10) { if (!this.floorAt(v.x + d * 6, v.y, false)) return false; v.vx = d * 58; v.flip = d < 0; v.moving = true; return true; }
    v.eat = t; v.vx = 0; v.moving = false; v.flip = d < 0; t.food -= dt; v.munch = (v.munch || 0) - dt; if (v.munch <= 0) { v.munch = .5; Sound.play('step'); this.fx.push({ k: 'bit', c: C.amber, x: t.x, y: t.y - 2, vx: rnd.range(-25, 25), vy: -40, t: .4 }); } if (v.sayT < -.5) { v.say = $t('*munch munch*'); v.sayT = 1.6; } return true;
  }
  /* thick smoke down to the floor: you see people in it only from close by. In a closed room full of smoke (smokeRoom) you do not see them at all, only the thermal camera does. As soon as the smoke lifts from the floor, they are found */
  veil(v) {
    const s = this.sim, x = Math.floor(v.x / 4), n = 2; let q = 0; if (!v.held && !v.safe) for (let k = 0; k < n; k++) { const y = Math.floor((v.y - (v.on || 0) - 2) / 4) - k; if (s.ok(x, y)) { const i = s.i(x, y); if (s.tox[i] < .5) q += s.smoke[i] / n; } }
    if (!v.murky && q >= MURK) v.murky = true; else if (v.murky && q < SEEN) { v.murky = false; if (v.hidden && !v.ko && !v.animal && !v.held) { v.say = v.found || $t('There you are!'); v.sayT = 2.4; } } v.hidden = v.murky && !this.worn.thermal && !!this.site.smokeAround(x, Math.floor(v.y / 4) - 1);
  }
  /* whoever is lost in the smoke coughs and knocks when you are near */
  stepLost(dt) {
    const p = this.p, L = this.vict.filter(v => v.hidden && !v.ko && Math.abs(p.y - v.y) < 30 && Math.abs(p.x - v.x) < 280); if (!L.length || (this.knock = (this.knock ?? 1.5) - dt) > 0) return; this.knock = 4.5; this.knocks = (this.knocks || 0) + 1; const v = L[this.knocks % L.length];
    this.fx.push({ k: 'txt', s: v.animal ? rnd.pick(v.lines || ['...']) : rnd.pick([$t('*cough*'), $t('Help!'), $t('In here!'), $t('*knock knock*')]), x: v.x, y: v.y - 12, vx: 0, vy: -8, t: 1.6 }); Sound.play('cough');
  }
  updateVictims(dt) {
    this.updateTreats(dt); this.stepLost(dt);
    const s = this.sim, p = this.p; for (const v of this.vict) {
      v.sayT -= dt; if (v.held) { v.x = p.x + p.face * 2; v.y = p.y - 4; } if (v.safe) { const q = v.spot, d = q ? q.x - v.x : 0; v.moving = Math.abs(d) > 1; if (v.moving) { v.flip = d < 0; v.x += clamp(d, -46 * dt, 46 * dt); v.walk = (v.walk || 0) + dt * 5; } else if (q) { v.flip = false; v.y = this.site.G * 4 - q.y; } continue; } this.veil(v); if (v.bounceT > 0 && !v.held && (v.bounceT -= dt) <= 0) { this.deliver(v); continue; } const hy = v.held ? p.y - 16 : v.y - (v.ko || v.animal ? 5 : v.duck ? 8 : 15), sm = s.smokeAt(v.x, hy), T = s.tempAt(v.x, hy);
      if (!v.ko) { let d = sm * 1.9 * (v.tough || 1) + (T > 100 ? 4 * (v.tough || 1) : 0) + (v.injured ? .35 : 0) + (s.waterAt(v.x, hy) > .5 ? 5 : 0); if (Save.data.opt.relaxed) d *= .55; v.air -= d * dt; if (d < .1 && v.air < 100) v.air += dt * 2; if (v.air <= 0 && !this.done) { v.ko = true; v.air = 0; v.say = '...'; v.sayT = 2; this.everKo = true; UI.toast($t('{who} has passed out! Get them out or give first aid.', { who: v.name }), 3); Sound.play('bad'); } }
      v.moving = v.animal && v.moving; v.duck = false; if (v.trail && !v.held && this.follow(v, dt)) continue;
      if (!v.held && !v.trapped && !v.fixed) { v.vy = Math.min((v.vy || 0) + 520 * dt, 300); v.vx = v.vx || 0; const wasFall = v.falling; this.bodyMove(v, v.animal ? 8 : 18, dt, false); if (v.ground) { if (wasFall) this.landVictim(v); v.vx *= .8; } }
      if (v.animal && !v.held && !v.ko && !v.trail && !this.eatTreat(v, dt) && v.ai) v.ai(this, v, dt); if (v.sayT <= -4 && v.lines && !v.ko && dist(v.x, v.y, p.x, p.y) < 260) { v.say = rnd.pick(v.lines); v.sayT = 2.2; } v.walk = (v.walk || 0) + dt * 5;
      if (v.jumper && !v.hidden && !v.falling && !v.held && !v.ko) { const c = this.placed.find(q => q.kind === 'cushion' && Math.abs(q.x - v.jumper * 4) < 30); if (c && (!this.jumpT || this.t - this.jumpT > 2.2)) { this.jumpT = this.t; const dr = this.site.doors.find(q => q.window && Math.abs(q.y - Math.floor(v.y / 4)) < 4 && !q.broken); if (dr) { dr.broken = true; this.setDoor(dr, true); this.glassFx(dr.x * 4, dr.y * 4); } v.falling = true; v.jx = v.jumper * 4 - 2; v.say = $t('Wheeeee!'); v.sayT = 1.6; v.vy = -90; v.vx = 0; v.ground = false; v.y -= 4; } }
      if (v.falling) { const d = v.jx - v.x; if (Math.abs(d) > 2) { const nx = v.x + sign(d) * 90 * dt; v.x = nx; } }
    }
  }
  /* ---------- healthy people walk behind you ----------
     They take the way you took (v.trail), also over ladders and stairs. They stop at smoke, fire, deep or live water, traffic and at jumps and say why (STOPS). Low steps they climb, under smoke that hangs high they duck. */
  canLeash(v) { return ['goat', 'pig'].includes(v.kind) && !v.ko; }
  canFollow(v) { return !v.animal && !v.ko && !v.injured && !v.trapped; }
  startFollow(v) { const no = this.danger(v.x, v.y); if (no === 'cars' || no === 'car') { v.say = STOPS()[no]; v.sayT = 3; Sound.play('bad'); return; } v.trail = []; v.on = 0; v.why = null; v.whyT = 0; v.say = v.yes || rnd.pick([$t('I am right behind you!'), $t('Lead the way!'), $t('Okay, I will follow you.')]); v.sayT = 2; Sound.play('msg'); }
  /* the floor at x for somebody who comes from (x0, y): level, a small slope, or a step they can climb or let themselves down */
  stepTo(x0, x, y) { const f = this.stand(x, y); if (f !== null) return f; for (let q = 12; q <= HOP + 4; q += 4) { if (q <= HOP && this.floorAt(x, y - q, false) && this.free(x, y - q, 12) && this.free(x0, y - q, 12)) return y - q; if (this.floorAt(x, y + q, false) && this.free(x, y + q, 12) && this.free(x, y, 12)) return y + q; } return null; }
  /* can somebody walk from a to b without jumping? returns the way or null */
  walkable(ax, ay, bx, by) { const way = [], n = Math.ceil(Math.abs(bx - ax) / 2), d = sign(bx - ax); let y = ay; for (let k = 1; k <= n; k++) { const x = k === n ? bx : ax + d * 2 * k; y = this.stepTo(k > 1 ? ax + d * 2 * (k - 1) : ax, x, y); if (y === null) return null; way.push({ x, y }); } return Math.abs(y - by) < 5 ? way : null; }
  /* how deep is the water where somebody stands? in pixels */
  depth(x, y) { const s = this.sim, i = Math.floor(x / 4); let h = 0; for (let j = Math.floor((y - 1) / 4), k = 0; k < 7 && s.ok(i, j - k); k++) { const a = s.water[s.i(i, j - k)]; if (a < .2) break; h += a * 4; } return h; }
  danger(x, y) { // why nobody without gear would go there
    const S = this.site, cars = S.road && Math.abs(y - S.G * 4) < 20 && S.road.fear(this, x); if (cars) return cars; if (S.liveAt(x, y)) return 'power';
    const s = this.sim, i = Math.floor(x / 4), j = Math.floor(y / 4) - 1; for (let b = j - 4; b <= j + 1; b++) for (let a = i - 2; a <= i + 2; a++) if (s.ok(a, b) && s.burn[s.i(a, b)] > 0) return 'fire'; if (s.tempAt(x, y - 12) > 110) return 'fire';
    if (s.smokeAt(x, y - 15) > .22 && s.smokeAt(x, y - 7) > .22) return 'smoke'; return this.depth(x, y) > WADE ? 'water' : null;
  }
  addTrail(v) {
    const p = this.p, T = v.trail, climb = p.mode === 'climb'; if (!climb && !p.ground) return; const L = T[T.length - 1] || { x: v.x, y: v.y, climb: v.hang }; if (Math.abs(p.x - L.x) + Math.abs(p.y - L.y) < 3) return;
    if (!climb && !v.hang && Math.abs(p.y - v.y) < HOP + 6 && Math.abs(p.x - v.x) < 60) { const w = this.walkable(v.x, v.y, p.x, p.y); if (w) { v.trail = w; return; } } // close by: straight to you
    for (let k = 0; k < T.length - 6; k++) if (Math.abs(T[k].x - p.x) + Math.abs(T[k].y - p.y) < 4 && !!T[k].climb === climb) { T.length = k + 1; return; } // you came back: no detours
    if (climb || L.climb) { T.push({ x: p.x, y: p.y, climb, jump: Math.hypot(p.x - L.x, p.y - L.y) > 26 }); return; }
    const w = this.walkable(L.x, L.y, p.x, p.y); if (w) T.push(...w); else T.push({ x: p.x, y: p.y, jump: true });
  }
  follow(v, dt) {
    const p = this.p; if (v.ko) { v.trail = null; v.hang = false; return false; } this.addTrail(v); const T = v.trail, first = this.vict.filter(q => q.trail && !q.safe).indexOf(v); v.whyT -= dt;
    if (!v.hang && v.x < this.tapeX && Math.abs(v.y - this.site.G * 4) < 6) { this.deliver(v); v.trail = null; return true; }
    let go = (v.leash ? 88 : 62) * dt; const near = () => Math.abs(v.x - p.x) < 15 + first * 12 && Math.abs(v.y - p.y) < 10 && !v.hang && p.mode !== 'climb' && !(p.x < this.tapeX && v.x >= this.tapeX); /* you are across the tape: they come across, too */
    while (go > 0 && T.length && !near()) {
      const q = T[0], here = this.danger(v.x, v.y); let why = q.jump ? 'jump' : this.danger(q.x + sign(q.x - v.x) * 6, q.y); if (why && why === here && !['jump', 'cars', 'car'].includes(why)) why = null; // out of it is always fine, but nobody walks on between cars
      if (!why && !q.climb && !this.free(q.x, q.y, 12)) why = 'shut';
      if (why) { if (why !== v.why || v.whyT <= 0) { v.why = why; v.whyT = 5; v.sayT = 3; v.say = v.animal ? rnd.pick(v.lines || ['!']) : STOPS()[why]; } break; }
      v.why = null; const d = Math.hypot(q.x - v.x, q.y - v.y), k = q.climb ? go * .7 : go; if (Math.abs(q.x - v.x) > .5) v.flip = q.x < v.x; v.moving = true; if (d <= k) { v.x = q.x; v.y = q.y; v.hang = !!q.climb; T.shift(); go -= d; } else { v.x += (q.x - v.x) * k / d; v.y += (q.y - v.y) * k / d; if (q.climb) v.hang = true; go = 0; } v.rung = v.hang && Math.abs(q.x - v.x) < 1.5;
    }
    v.duck = !v.animal && !v.hang && this.sim.smokeAt(v.x, v.y - 15) > .12; v.walk = (v.walk || 0) + (v.moving ? dt * 5 : 0); v.vx = v.vy = 0; return v.hang || v.moving || T.length > 0;
  }
  landVictim(v) { v.falling = false; const c = this.placed.find(q => q.kind === 'cushion' && Math.abs(q.x - v.x) < 32 && Math.abs(q.y - v.y) < 30); if (c) { c.sq = 1; Sound.play('jump'); v.jumper = 0; v.say = $t('Again!'); v.sayT = 2; v.vy = -60; this.jumped = (this.jumped || 0) + 1; v.bounceT = .9; } }

  /* ---------- goals ---------- */
  checkGoals(dt) {
    if (this.afterwards) return; const S = this.site; let all = true, ch = false; for (const o of S.objectives) { if (o.hide && o.hide(this)) { all = all && !o.must; if (!o.hidden) { o.hidden = true; ch = true; } continue; } if (o.hidden) { o.hidden = false; o.newAt = this.t; ch = true; } const ok = o.test(this, dt); const tx = o.prog ? o.prog(this) : ''; if (tx !== o.tx) { o.tx = tx; ch = true; } if (ok && !o.ok) { o.ok = true; ch = true; Sound.play('ok'); } else if (!ok && o.ok && !o.stick) { o.ok = false; ch = true; } if (!o.ok) all = false; } if (ch) { for (const o of S.objectives) o.isNew = this.t - o.newAt < 5; UI.objectives(S.objectives); }
    const keep = this.keepPct(); if (S.critical && keep < S.critical) { this.lost = true; this.done = true; UI.banner($t('Too much is lost'), $t('The fire won this time. Everyone is safe – try again.'), 2.4, true); Sound.play('bad'); this.t3 = this.t; }
    if (all && !this.done) { this.done = true; this.t3 = this.t; if (this.carry) this.deliver(this.carry); Sound.music('hub'); Sound.play('win'); UI.banner(this.run.train ? $t('Well done!') : $t('All clear!'), this.run.train ? $t('{level} mastered.', { level: this.ms.title }) : $t('Good work.'), 2.4); }
  }
  keepPct() { return this.sim.value0 ? Math.round(this.sim.value / this.sim.value0 * 100) : 100; }
  /* the first time only embers are left, say what to do. Glowing spots smoke a little and throw sparks */
  stepEmbers(dt) {
    const s = this.sim; if (!s.glowing) { this.glowT = 0; return; } for (let n = 0; n < 14; n++) { const i = Math.random() * s.glow.length | 0; if (s.glow[i] > .1) this.fx.push({ k: 'ember', x: (i % s.w) * 4 + 2, y: (i / s.w | 0) * 4, vx: rnd.range(-9, 9), vy: rnd.range(-34, -14), t: rnd.range(.4, .9) }); }
    if (!s.burning) { this.glowT = (this.glowT || 0) + dt; if (this.glowT > .5) this.sayEmbers(); }
  }
  sayEmbers() { if (this.glowSaid || this.done) return; this.glowSaid = true; this.speakUp($t('No more flames, but it still glows. I must cool the embers!')); this.sayT = 4; }
  noFire(sec) { if (this.sim.burning > 0 || this.sim.glowing > 0) this.quietT = this.t; return this.t - this.quietT > sec; }
  tips(dt) { this.tipT -= dt; if (this.done || this.tipT > 0) return; this.tipT = 1; const T = this.site.tips || []; for (let i = 0; i < T.length; i++) if (!T[i].said && T[i].when(this)) { T[i].said = true; this.speak(T[i].who || 'theo', T[i].text, 5); this.tipT = 6; return; } }
  finish() {
    if (this.run.train) { Training.done(this); return; }
    const r = this.run, S = this.site; r.t3 = this.t3; r.lost = this.lost; r.keep = this.keepPct(); r.faints = this.faints; r.calls = this.calls; r.saved = this.vict.filter(v => v.safe && !v.hurtOut).length; r.people = this.vict.length; r.jumped = this.jumped || 0;
    const time = r.t1 + r.t2 <= r.par1 + r.par2, res = this.vict.every(v => v.safe && !v.hurtOut), st = S.star; r.stars = this.lost ? [] : [{ ok: res, text: S.vicText || $t('Everyone safe and awake') }, { ok: time, text: $t('Fast: truck on site within {time}', { time: fmtTime(r.par1 + r.par2) }) }, { ok: st.test(this) && !this.faints, text: this.faints ? $t('{goal} (you fainted)', { goal: st.text }) : st.text }];
    UI.wipe(() => Game.setScene(new Results(r)));
  }

  /* ---------- drawing ---------- */
  stepFlame() {
    const s = this.sim, fw = this.fw, fh = this.fh, F = this.flame; const x0 = Math.max(1, (this.cam / 2 | 0) - 10), x1 = Math.min(fw - 2, x0 + VIEW.w / 2 + 20), w = s.w, any = s.burning > 0; if (!any && !this.flameLive) return; let live = 0;
    for (let y = 0; y < fh - 1; y++) for (let x = x0; x <= x1; x++) { const r = Math.random(), sx = x + (r < .3 ? -1 : r > .7 ? 1 : 0); let v = F[(y + 1) * fw + sx] - (Math.random() * 5.2 | 0); const ci = (y >> 1) * w + (x >> 1); if (s.burn[ci] > 0) v = Math.max(v, 13 + s.burn[ci] * (8 + 13 * Math.random())); else if (BLOCK[s.mat[ci]] || s.water[ci] > .5) v = 0; if (v < 0) v = 0; if (v) live = 1; F[y * fw + x] = v; } this.flameLive = live;
  }
  /* the back wall of dug-out places like ponds and pits: without it nothing is painted there */
  drawEarth(c, cx) {
    const G = this.site.G * 4; R(c, '#3d2630', cx, G, VIEW.w, VIEW.h - G + 4); R(c, '#2c1c26', cx, G, VIEW.w, 2); for (let y = G + 5, j = 0; y < VIEW.h; y += 6, j++) for (let x = Math.floor(cx / 9) * 9; x < cx + VIEW.w; x += 9) { const n = hash2(x, y); if (n > .35) R(c, n > .7 ? '#523440' : '#33202a', x + (n * 7 | 0), y + (n * 13 % 4 | 0), 2, 2); }
  }
  /* Infrared picture of the thermal camera: flames, embers, hot air and warm bodies glow through the smoke, which stays as thick as it is */
  drawHeat(c, cx) {
    const s = this.sim, vw = Math.ceil(VIEW.w / 2) + 1, vh = 135, w = s.w, x0 = cx >> 1, F = this.flame, fw = this.fw, P = Phase3.IR; if (this.irW !== vw) { [this.irCv, this.irC] = mkCanvas(vw, vh); this.irIm = this.irC.createImageData(vw, vh); this.irW = vw; } const D = this.irIm.data; D.fill(0);
    const heat = i => i < 0 || i >= s.temp.length ? 0 : Math.max(clamp((s.temp[i] - 55) / 640, 0, .62), s.glow[i] > .01 ? .5 + s.glow[i] * .3 : 0);
    for (let y = 0; y < vh; y++) for (let x = 0; x < vw; x++) {
      const X = x + x0; if (X >= fw) continue; const ci = (y >> 1) * w + (X >> 1), f = F[y * fw + X], xl = (X & 1) ? 1 : -1, yl = (y & 1) ? w : -w; let k = heat(ci) * .5 + heat(ci + xl) * .25 + heat(ci + yl) * .25; if (f > 3) k = Math.max(k, .5 + f / 38 * .5); if (k < .04) continue;
      const q = P[clamp(Math.floor(k * 15 + BAYER[(y & 3) * 4 + (X & 3)] / 16), 0, 15)], o = (y * vw + x) * 4; D[o] = q[0]; D[o + 1] = q[1]; D[o + 2] = q[2]; D[o + 3] = q[3];
    }
    this.irC.putImageData(this.irIm, 0, 0); c.imageSmoothingEnabled = false; c.drawImage(this.irCv, x0 * 2 - cx, 0, vw * 2, vh * 2);
    c.save(); c.translate(-cx, 0); Heat.on = true; try { for (const v of this.vict) if (!v.held && !v.hidden && !v.draw && !(v.trapped && v.jam)) this.drawVictim(c, v); for (const m of this.crew) if (m.x) blit(c, sideDude(CAST[m.who], 'idle'), m.x, this.site.G * 4 + 1, !!m.flip); } finally { Heat.on = false; } c.restore();
  }
  overlay(c, cx) { // flames, smoke, foam and heat view at 2px resolution
    const s = this.sim, vw = Math.ceil(VIEW.w / 2) + 1, vh = 135, w = s.w, x0 = cx >> 1; if (this.ovW !== vw) { [this.ovCv, this.ovC] = mkCanvas(vw, vh); this.ovIm = this.ovC.createImageData(vw, vh); this.ovW = vw; } const D = this.ovIm.data, F = this.flame, fw = this.fw, sm = s.smoke, tx = s.tox, FP = Phase3.FIRE; D.fill(0); const drift = this.t * 6 | 0;
    for (let y = 0; y < vh; y++) for (let x = 0; x < vw; x++) {
      const X = x + x0; if (X >= fw) continue; const ci = (y >> 1) * w + (X >> 1), o = (y * vw + x) * 4, f = F[y * fw + X]; let r = 0, g = 0, b = 0, a = 0;
      if (f > 3) { const q = FP[Math.min(37, f)]; r = q[0]; g = q[1]; b = q[2]; a = q[3]; }
      else if (s.glow[ci] > .01) { const e = s.glow[ci], n = hash2(X * 3 + 1, y * 5 + 2), v = (s.deep[ci] > 0 ? 1.05 : e * .75) + .2 + .22 * Math.sin(this.t * (3 + n * 3) + n * 20) - n * .55; if (v > .62) { r = 255; g = 214; b = 90; a = 255; } else if (v > .38) { r = 255; g = 122; b = 32; a = 255; } else if (v > .14) { r = 205; g = 38; b = 40; a = 255; } else { r = 58; g = 26; b = 36; a = 230; } } // embers pulse from dark red to yellow
      if (s.foam[ci] > .12 && ((BAYER[(y & 3) * 4 + (X & 3)] + .5) < s.foam[ci] * 1.4)) { r = 240; g = 246; b = 255; a = 235; if ((X + y) % 3 === 0) { r = 200; g = 215; b = 235; } }
      // blend neighbouring cells for soft edges, then dither
      const xl = (X & 1) ? 1 : -1, yl = (y & 1) ? w : -w, cj = ci + xl, ck = ci + yl; let v = sm[ci] * .55 + (cj >= 0 && !BLOCK[s.mat[cj]] ? sm[cj] : sm[ci]) * .225 + (ck >= 0 && ck < sm.length && !BLOCK[s.mat[ck]] ? sm[ck] : sm[ci]) * .225; if (BLOCK[s.mat[ci]]) v = 0;
      if (v > .03) { const n = hash2((X + drift) >> 2, (y + (drift >> 1)) >> 2) * .16 - .08, lv = Math.floor((v * .95 + n + BAYER[(y & 3) * 4 + (X & 3)] * .16) * 5) / 5; if (lv > 0) { const al = Math.min(.9, lv) * 255, t = tx[ci] > .4, cr = t ? 120 - lv * 30 : 74 - lv * 34, cg = t ? 170 - lv * 40 : 70 - lv * 34, cb = t ? 60 : 88 - lv * 36, k = al / 255; r = r * (1 - k) + cr * k * (a ? 1 : 1 / Math.max(k, .001)) * (a ? 1 : k); g = a ? g * (1 - k) + cg * k : cg; b = a ? b * (1 - k) + cb * k : cb; if (!a) r = cr; a = Math.max(a * (1 - k * .5), al); } }
      D[o] = r; D[o + 1] = g; D[o + 2] = b; D[o + 3] = a;
    } this.ovC.putImageData(this.ovIm, 0, 0); c.imageSmoothingEnabled = false; c.drawImage(this.ovCv, x0 * 2, 0, vw * 2, vh * 2);
  }
  updateSoot() { const s = this.sim, d = this.sootIm.data; for (let i = 0; i < s.soot.length; i++) { const q = Math.min(1, s.soot[i]); d[i * 4] = 24; d[i * 4 + 1] = 20; d[i * 4 + 2] = 37; d[i * 4 + 3] = s.inside[i] ? Math.floor(q * 5) / 5 * 190 : 0; } this.sootC.putImageData(this.sootIm, 0, 0); for (let k = 0; k < 160; k++) { const i = Math.random() * s.burn.length | 0; if (s.burn[i] > .3) this.charDots(i, 2); } if (s.burning) for (let i = 0; i < s.burn.length; i++) if (s.burn[i] > .3 && Math.random() < .08) this.charDots(i, 1); }
  draw(c) {
    const S = this.site, s = this.sim, p = this.p, sh = Game.shake > 0 && !this.inset ? rnd.range(-1, 1) * Game.shake * .5 : 0, cx = Math.round(clamp(this.cam + sh, 0, S.w * 4 - VIEW.w)), cy = Math.round(sh * .6), day = SKIES[this.ms.sky]; if (!this.inset) { this.frame = (this.frame || 0) + 1; if (this.frame % 12 === 1) this.updateSoot(); }
    drawSky(c, this.ms.sky, cx, S); c.save(); c.translate(-cx, -cy); this.drawEarth(c, cx); c.drawImage(this.bgCv, 0, 0); c.imageSmoothingEnabled = false; c.drawImage(this.sootCv, 0, 0, S.w * 4, S.h * 4); if (S.drawBack) S.drawBack(c, this);
    // truck, crew, hydrant
    const G = S.G * 4, fl = (Game.time * 4 | 0) % 2 + 1; blit(c, truckSide(this.away ? 0 : 1, fl), Math.round(this.truckX), G + 2 + (this.away ? Game.time * 8 & 1 : 0)); { const o = this.devPos(this.truckDev), n = this.hoseFrom === this.truckDev || this.linesAt(this.truckDev).length; R(c, C.black, o.x - 5, o.y - 5, 10, 10); R(c, C.silver, o.x - 4, o.y - 4, 8, 8); R(c, C.dark, o.x - 2, o.y - 2, 4, 4); if (n) R(c, C.amber, o.x - 3, o.y - 3, 6, 6); } /* the port for the hose at the back */ if (S.hydrant !== undefined) { const hx = S.hydrant * 4; R(c, C.dark, hx - 6, G - 1, 12, 2); R(c, C.grey, hx - 5, G - 1, 10, 1); if (this.hydrantOn) blit(c, icon('hydrant'), hx, G + 1); else { blit(c, outline(icon('hydrant'), C.black), hx + 1, G + 2, false, .5); blit(c, outline(icon('hydrant'), this.hands.includes('hydrant') ? C.lime : C.white), hx, G + 1, false, .8 + Math.sin(this.t * 5) * .2); } } /* the outline shows where the hydrant goes */ this.drawCrew(c, G);
    for (const a of S.climbs) this.drawClimb(c, a); c.drawImage(this.fgCv, 0, 0); this.drawRope(c); this.drawSheet(c); this.drawTape(c); for (const d of S.doors) if (d.hits && !d.open) for (let i = 0; i < d.hits; i++) { const x = d.x * 4, y = (d.y - d.h + 1) * 4 + 4 + hash2(d.x, i) * (d.h * 4 - 10) | 0; R(c, C.black, x, y, 4, 2); R(c, C.black, x + (i % 2) * 2, y - 2, 1, 6); }
    for (const d of S.doors) if (d.force && !d.open) { // it shakes when you push and slowly comes apart
      const x = d.x * 4, y = (d.y - d.h + 1) * 4, h = d.h * 4; if (d.shake > 0) { R(c, C.black, x, y, 4, h); c.drawImage(this.fgCv, x, y, 4, h, x + (d.shake > .11 ? 1 : -1), y, 4, h); }
      for (let i = 0, n = d.force / forceTime() * 7 | 0; i < n; i++) { const v = y + 2 + (i * 8 + d.x) % (h - 7); R(c, C.black, x + (i & 1) + 1, v, 1, 5); R(c, C.sand, x + (i & 1) * 2, v + 2, 1, 3); }
    }
    for (const q of this.placed) this.drawPlaced(c, q); for (const f of S.sprites) f(c, this); for (const q of this.cloths) this.drawCloth(c, q); this.drawSpill(c, cx);
    for (const v of [...this.vict].sort((a, b) => (b.safe ? 1 : 0) - (a.safe ? 1 : 0) || a.y - b.y)) if (!v.held && !v.hidden && !(v.murky && !v.safe && dist(v.x, v.y, p.x, p.y) > 30)) this.drawVictim(c, v);
    for (const v of this.vict) if (v.leash && v.trail && !v.safe) { // the leash hangs between your hand and the collar
      const f = v.flip ? -1 : 1, ax = p.x - p.face * 3, ay = p.y - 9, bx = v.x + f * 4, by = v.y - 7, n = Math.max(4, Math.ceil(dist(ax, ay, bx, by))), sag = clamp(40 - n, 1, 14); for (let i = 0; i <= n; i++) { const k = i / n, x = Math.round(lerp(ax, bx, k)), y = Math.min(p.y, Math.round(lerp(ay, by, k) + Math.sin(k * Math.PI) * sag)); R(c, C.black, x, y - 1, 1, 3); } for (let i = 0; i <= n; i++) { const k = i / n; R(c, C.red, Math.round(lerp(ax, bx, k)), Math.min(p.y, Math.round(lerp(ay, by, k) + Math.sin(k * Math.PI) * sag)), 1, 1); } R(c, C.red, bx - 1, by - 2, 2, 4); }
    for (const t of this.treats) { const x = Math.round(t.x), y = Math.round(t.y), n = Math.ceil(t.food / 1.7); for (const [a, b] of [[-4, -2], [1, -2], [-1, -4], [-6, -2], [3, -3]].slice(0, n)) { R(c, C.black, x + a - 1, y + b - 1, 5, 4); } for (const [a, b] of [[-4, -2], [1, -2], [-1, -4], [-6, -2], [3, -3]].slice(0, n)) { R(c, C.amber, x + a, y + b, 3, 2); R(c, C.rust, x + a + 1, y + b + 1, 1, 1); } }
    this.drawWater(c, cx); this.drawPlayer(c); this.drawTape(c, true); for (const d of this.drops) if (d.k === 'water') { const a = Math.atan2(d.vy, d.vx); R(c, '#4cc3f5', d.x | 0, d.y | 0, 2, 2); R(c, '#dff6ff', d.x - Math.cos(a) * 3 | 0, d.y - Math.sin(a) * 3 | 0, 1, 1); } else R(c, d.k === 'foam' ? C.white : '#cfe6f5', d.x | 0, d.y | 0, 2, 2);
    this.overlay(c, cx); for (const f of this.fx) this.drawFx(c, f); for (const q of S.things) if (q.front) q.front(c, this); c.restore();
    this.lights(c, cx, day); if (this.worn.thermal && !(this.fainting > 0)) this.drawHeat(c, cx);
    if (this.ms.sky === 'storm') { c.globalAlpha = .4; for (let i = 0; i < 90; i++) { const x = ((hash2(i, 1) * 700 - Game.time * 160) % VIEW.w + VIEW.w) % VIEW.w, y = (hash2(i, 2) * 300 + Game.time * 420) % VIEW.h, ix = Math.floor((x + cx) / 4), iy = Math.floor(y / 4); if (s.ok(ix, iy) && !s.inside[s.i(ix, iy)] && iy < S.G) R(c, C.silver, x, y, 1, 5); } c.globalAlpha = 1; }
    if (this.inset) return; /* the picture for the event window ends here, without speech and markers */
    for (const v of this.vict) if (v.sayT > 0 && v.say && !v.hidden) bubble(c, v.say, v.x - cx, (v.held ? p.y - 26 : v.y - (v.animal ? 12 : 24)), 130, 0); if (this.sayT > 0 && !(this.fainting > 0)) bubble(c, this.say, p.x - cx, p.y - (p.crouch ? 20 : 32), 130, 0); for (const m of this.crew) if (m.sayT > 0) bubble(c, m.x < cx ? $t('{who}: {text}', { who: NAMES[m.who], text: m.say }) : m.say, m.x - cx, S.G * 4 - 25, 130, 0); this.guides(c, cx); this.drawPorts(c, cx); this.drawPreview(c, cx); if (this.aimAt) { c.save(); c.translate(-cx, 0); this.drawAim(c); c.restore(); }
    this.drawEvent(c, cx);
    const dmg = clamp((45 - p.hp) / 45, 0, 1), lu = Math.max(clamp((70 - p.lungs) / 70, 0, 1), this.choke ? .3 : 0); if (dmg > 0 || this.heat > 120) this.vignette(c, C.hot, Math.max(dmg, this.heat > 120 ? .4 : 0)); if (lu > 0) this.vignette(c, C.black, lu); if (this.fade > 0) { c.globalAlpha = this.fade; R(c, C.black, 0, 0, VIEW.w, VIEW.h); c.globalAlpha = 1; }
  }
  vignette(c, col, a) { c.fillStyle = col; c.globalAlpha = a * .5; const w = VIEW.w, h = VIEW.h; for (let i = 0; i < 5; i++) { const t = 4 + i * 5; c.fillRect(0, i * 5, w, 5); c.fillRect(0, h - i * 5 - 5, w, 5); c.fillRect(i * 5, 0, 5, h); c.fillRect(w - i * 5 - 5, 0, 5, h); c.globalAlpha *= .68; } c.globalAlpha = 1; }
  /* ---------- event window: shows something important that happens elsewhere ----------
     e: { x, y: the place, text: title of the window (can change later), on: is it still a danger? As long as it is, a flame marker leads there } */
  event(e) { this.ev = Object.assign({ age: 0, open: 0, end: 8, seen: 0 }, e); UI.radioT = Math.min(UI.radioT, .01); /* an old radio message must not cover it */ Sound.play('alarm'); return this.ev; }
  stepEvent(dt) {
    const e = this.ev; if (!e) return; e.age += dt; const x = e.x - this.cam, there = x > 40 && x < VIEW.w - 40 && Math.abs(e.x - this.p.x) < 150; if (there && e.age > 4.5) { e.seen += dt; e.end = Math.min(e.end, e.age); } // you are there: the window is in the way
    e.open = clamp(e.open + (e.age < e.end && !this.done ? dt : -dt) * 5, 0, 1); if (e.open <= 0 && e.age > 1 && (this.done || !e.on())) this.ev = null;
  }
  drawEvent(c, cx) {
    const e = this.ev; if (!e) return; const w = 156, h = 104, x = e.x - cx, off = x < 14 ? -1 : x > VIEW.w - 14 ? 1 : 0, blink = this.t % .5 < .3;
    if (e.open > 0) {
      if (!this.evCv || this.evCv.width !== VIEW.w) { [this.evCv, this.evC] = mkCanvas(VIEW.w, VIEW.h); this.evN = 0; }
      const cam = this.cam, to = clamp(e.x - VIEW.w / 2, 0, this.site.w * 4 - VIEW.w); if (this.evN++ % 2 === 0) { this.inset = true; this.cam = to; try { this.draw(this.evC); } finally { this.cam = cam; this.inset = false; } } // every other frame is enough
      const left = off ? off < 0 : x > VIEW.w / 2, X = left ? 8 : VIEW.w - w - 8, mid = 66 + h / 2, H = Math.max(2, Math.round(h * e.open)), Y = Math.round(mid - H / 2), sx = clamp(Math.round(e.x - Math.round(to) - w / 2), 0, VIEW.w - w), sy = clamp(Math.round(e.y - h + 19), 0, VIEW.h - h);
      R(c, C.black, X - 4, Y - 4, w + 8, H + 8); R(c, blink ? C.hot : C.yellow, X - 3, Y - 3, w + 6, H + 6); R(c, C.black, X - 1, Y - 1, w + 2, H + 2); c.drawImage(this.evCv, sx, sy + (h - H >> 1), w, H, X, Y, w, H);
      if (e.open >= 1) { const tw = textW(e.text) + 20; R(c, C.black, X - 4, Y - 13, tw + 2, 13); R(c, C.hot, X - 3, Y - 12, tw, 11); this.flameMark(c, X + 4, Y - 7); txt(c, e.text, X + 13, Y - 10, C.white); }
    }
    if (!e.on()) return; const bob = Math.sin(this.t * 7) * 2 | 0; // the flame marker: at the edge of the screen, or above the fire until you have been there for a moment
    if (off) { const ex = off < 0 ? 17 : VIEW.w - 17, ey = clamp(e.y - 8, 60, 214); R(c, C.black, ex - 10, ey - 10, 20, 20); R(c, blink ? C.hot : C.yellow, ex - 9, ey - 9, 18, 18); R(c, C.black, ex - 7, ey - 7, 14, 14); this.flameMark(c, ex, ey + 1); for (let i = 0; i < 6; i++) { const q = ex + off * (11 + i) + (off < 0 ? 0 : -1) + off * (bob > 0 ? 1 : 0); R(c, C.black, q, ey - 7 + i, 1, 14 - i * 2); R(c, C.yellow, q, ey - 5 + i, 1, Math.max(0, 10 - i * 2)); } }
    else if (e.seen < 5) { const ax = Math.round(x), ay = Math.round(e.y - 42 + bob); R(c, C.black, ax - 9, ay - 9, 19, 19); R(c, blink ? C.hot : C.yellow, ax - 8, ay - 8, 17, 17); R(c, C.black, ax - 6, ay - 6, 13, 13); this.flameMark(c, ax, ay + 1); for (let i = 0; i < 6; i++) { R(c, C.black, ax - 6 + i, ay + 10 + i, 13 - i * 2, 1); R(c, C.yellow, ax - 4 + i, ay + 10 + i, Math.max(0, 9 - i * 2), 1); } }
  }
  flameMark(c, x, y) { const f = this.t * 6 & 1; for (const [col, rows] of [[C.amber, [[-1, -5, 2], [-2, -4, 4], [-2, -3, 5], [-3, -2, 7], [-4, -1, 8], [-4, 0, 8], [-4, 1, 8], [-3, 2, 6]]], ['#fff6c8', [[-1, -1, 2], [-2, 0, 4], [-2, 1, 4], [-1, 2, 2]]]]) for (const [a, b, n] of rows) R(c, col, x + a + (f && b < -2 ? 1 : 0), y + b, n, 1); }
  guides(c, cx) { // edge arrows to people still in danger
    const to = this.carry ? this.carry.to || { x: this.tapeX } : this.vict.some(v => v.trail && !v.safe) ? { x: this.tapeX } : null; if (to) { const x = clamp(to.x - cx, 12, VIEW.w - 12), y = this.site.G * 4 - 42 + Math.sin(this.t * 6) * 2 | 0; R(c, C.black, x - 6, y - 1, 13, 7); R(c, C.lime, x - 5, y, 11, 2); R(c, C.lime, x - 3, y + 2, 7, 2); R(c, C.lime, x - 1, y + 4, 3, 1); } // who is waiting for the one you carry
    const near = this.vict.filter(v => !v.safe && !v.held && !v.hidden); for (const v of near) { const x = v.x - cx; if (x > 6 && x < VIEW.w - 6) { if (this.t % .8 < .5 && !v.falling) { const y = v.y - (v.animal ? 20 : 34); if (!(v.sayT > 0)) { R(c, C.black, x - 3, y - 1, 7, 7); R(c, v.ko ? C.hot : C.yellow, x - 2, y, 5, 3); R(c, v.ko ? C.hot : C.yellow, x - 1, y + 3, 3, 1); R(c, v.ko ? C.hot : C.yellow, x, y + 4, 1, 1); } } continue; } const ex = x < 0 ? 10 : VIEW.w - 10, ey = clamp(v.y - 14, 60, 220); R(c, C.black, ex - 7, ey - 7, 14, 14); R(c, C.yellow, ex - 6, ey - 6, 12, 12); txt(c, '!', ex, ey - 3, C.black, .5); R(c, C.yellow, ex + (x < 0 ? -9 : 7), ey - 1, 2, 3); }
  }
  lights(c, cx, day) {
    const s = this.sim, L = [], p = this.p, S = this.site; let n = 0, k = 0; if (s.glowing) { const step = Math.ceil(s.glowing / 8); let q = 0; for (let i = 0; i < s.glow.length; i++) if (s.glow[i] > .05 && q++ % step === 0) L.push([(i % s.w) * 4 + 2 - cx, (i / s.w | 0) * 4 + 2, 14 + s.glow[i] * 10, 255, 90, 40]); } if (s.burning) { const want = Math.min(26, s.burning), step = Math.max(1, s.burning / want | 0); for (let i = 0; i < s.burn.length && n < 30; i++) if (s.burn[i] > 0 && k++ % step === 0) { L.push([(i % s.w) * 4 - cx, (i / s.w | 0) * 4 - 6, 52 + s.burn[i] * 26 + Math.random() * 6, 255, 128, 44]); n++; } }
    const dark = day.dark, f = Game.time * 8; if (dark || n > 40) { L.push([this.truckX - 20 + Math.sin(f) * 14 - cx, S.G * 4 - 36, 78, 30, 80, 255], [this.truckX + 62 - cx, S.G * 4 - 20, 90, 220, 210, 190]); L.push([p.x - cx + p.face * 22, p.y - 14, 62, 235, 225, 190], [p.x - cx, p.y - 12, 30, 190, 190, 170]); for (const l of S.lamps) if (!l[6] || l[6](this)) L.push([l[0] * 4 - cx, l[1] * 4, l[2], l[3], l[4], l[5]]); for (const v of this.vict) if (!v.hidden) L.push([v.x - cx, v.y - 10, 22, 150, 140, 110]); }
    if (dark) drawLighting(c, day.amb, L); else if (n) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .07; for (const [x, y, r] of L.filter((_, i) => i % Math.ceil(L.length / 7) === 0)) c.drawImage(glow(255, 128, 44, 64), x - r, y - r, r * 2, r * 2); c.restore(); }
  }
  drawClimb(c, s) {
    if (s.stairs) { const n = Math.max(2, Math.round((s.y0 - s.y1) / 4)); for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = Math.round(lerp(s.x0, s.x1, t)), y = Math.round(lerp(s.y0, s.y1, (i + 1) / n)); R(c, '#8a5a3c', x - 4, y, 9, 4); R(c, '#d09a6a', x - 4, y, 9, 1); R(c, '#5c332b', x - 4, y + 4, 9, 1); } for (let i = 0; i <= n; i += 3) { const x = Math.round(lerp(s.x0, s.x1, i / n)), y = Math.round(lerp(s.y0, s.y1, i / n)); R(c, '#5c332b', x, y - 10, 1, 10); } const a = [s.x0, s.y0 - 11], b = [s.x1, s.y1 - 11]; for (let i = 0; i <= n * 2; i++) R(c, '#a86f4a', Math.round(lerp(a[0], b[0], i / n / 2)) - 1, Math.round(lerp(a[1], b[1], i / n / 2)), 3, 2); }
    else { const x = Math.round(s.x0), l = s.col || C.amber; R(c, C.black, x - 6, s.y1 - 1, 13, s.y0 - s.y1 + 1); c.clearRect; R(c, l, x - 5, s.y1, 2, s.y0 - s.y1); R(c, l, x + 4, s.y1, 2, s.y0 - s.y1); R(c, 'rgba(24,20,37,.35)', x - 3, s.y1, 7, s.y0 - s.y1); for (let y = s.y0 - 4; y > s.y1; y -= 5) R(c, C.tan, x - 3, y, 7, 1); for (let k = 1; k < (s.parts || 0); k++) { const y = s.y0 - LADDER[k - 1] * 4; for (const q of [x - 6, x + 3]) { R(c, C.black, q, y - 4, 4, 8); R(c, C.silver, q + 1, y - 3, 2, 6); } } } // metal sleeves where the parts plug together
  }
  /* the ground sheet next to the truck, seen slightly from above */
  drawSheet(c) {
    if (!this.sheet.length) return; const G = this.site.G * 4, x0 = SHEET_X - 11, x1 = Math.round(this.sheetEnd()) + 11; for (let i = 0; i < 13; i++) { const e = 3 - (i >> 2); R(c, i === 0 || i === 12 ? C.white : '#1f6fb5', x0 + e, G + i, x1 - x0 - e * 2, 1); R(c, C.white, x0 + e, G + i, 1, 1); R(c, C.white, x1 - e - 1, G + i, 1, 1); } R(c, '#2f86d1', x0 + 4, G + 1, x1 - x0 - 8, 1); R(c, C.black, x0, G + 13, x1 - x0, 1);
    const near = !this.carry && !this.done && this.nearSheet(); for (const row of [0, 1]) this.sheet.forEach((q, i) => {
      if (q.row !== row) return; const y = G + 5 + row * 6, x = Math.round(q.x), here = this.stock.includes(q.id), k = clamp((this.t - .3 - i * .16) * 5, 0, 1); if (here && k <= 0) return; if (!here) { blit(c, icon(q.id), x, y, false, .22); return; }
      R(c, 'rgba(24,20,37,.35)', x - 6, y - 1, 12, 2); blit(c, icon(q.id), x, y - (1 - k) * 24 - (q === near ? 3 : 0)); if (q === near) { R(c, C.black, x - 3, y - 25, 7, 6); R(c, C.yellow, x - 2, y - 24, 5, 2); R(c, C.yellow, x - 1, y - 22, 3, 1); R(c, C.yellow, x, y - 21, 1, 1); } });
  }
  /* carrying something that can be set up: how to do it, or why it does not fit here */
  placeHint() {
    const id = this.hands[this.cur]; if (!this.previewOn(id)) return null; const q = this.plan(id); if (!q.ok && id !== 'blanket') return q.why; if (!q.ok) return null;
    if (id === 'ladder') return byDevice($t('Click or F: set up the ladder. Wheel or R: length'), $t('Drag on the picture and let go: set up the ladder'), $t('{key}: set up the ladder. {flow}: length', { key: key('fire'), flow: key('flow') }));
    if (id === 'blanket') return byDevice($t('Click or F: cover the fire'), $t('Drag on the picture and let go: cover the fire'), $t('{key}: cover the fire', { key: key('fire') }));
    return byDevice($t('Click or F: set it up here'), $t('Drag on the picture and let go: set it up here'), $t('{key}: set it up here', { key: key('fire') }));
  }
  /* the fire blanket stays where it fell: it lies on what is below, sags at the sides and hangs down in front */
  makeCloth(x, y) {
    const s = this.sim, N = 11, surf = []; x = Math.round(x / 2) * 2; const j0 = Math.floor(y / 4) - 6; for (let k = -N; k <= N; k++) { const i = Math.floor((x + k * 2) / 4); let v = null; for (let j = j0; j < s.h && v === null; j++) if (s.ok(i, j) && (BLOCK[s.mat[s.i(i, j)]] || FLAM[s.mat[s.i(i, j)]] || s.platAt(i, j))) v = j * 4; surf.push(v ?? this.site.G * 4); }
    const low = Math.min(Math.max(...surf), Math.min(...surf) + 40), top = surf.map((_, k) => Math.round(Math.min(...surf.map((v, j) => v + Math.abs(k - j) * 3.4)))), hem = top.map((v, k) => Math.max(v + 3, Math.min(low, v + 15 + (Math.sin(k * 1.3 + x) * 1.6 | 0)))); return { x, N, top, hem, t: this.t };
  }
  drawCloth(c, q) {
    const a = clamp((this.t - q.t) / .3, 0, 1), dy = Math.round((1 - a) * -14), w = Math.round(q.N * (.4 + .6 * a)); for (let k = -w; k <= w; k++) { const X = q.x + k * 2, y = q.top[k + q.N] + dy, h = q.hem[k + q.N] + dy - y; R(c, C.black, X - 1, y - 1, 4, h + 2); }
    for (let k = -w; k <= w; k++) { const X = q.x + k * 2, y = q.top[k + q.N] + dy, h = q.hem[k + q.N] + dy - y, f = (k + 20) % 5; R(c, f === 0 ? C.wine : C.red, X, y, 2, h); R(c, C.pink, X, y, 2, 1); if (f === 1) R(c, '#f4695a', X, y + 2, 1, h - 3); } for (const k of [-6, 6]) if (Math.abs(k) <= w) R(c, C.white, q.x + k * 2 - 1, q.hem[k + q.N] + dy - 4, 3, 4); // the loops you hold it by
    if (this.t - q.t < 3.5 && Math.random() < .12) this.fx.push({ k: 'steam', x: q.x + rnd.range(-18, 18), y: q.top[q.N], vx: rnd.range(-6, 6), vy: -16, t: .7 });
  }
  previewOn(tool) { return !(this.busy || this.mini || this.carry || this.done || this.truckOpen || this.fainting > 0 || !PLACE.includes(tool) || (this.p.mode === 'climb' && tool !== 'blanket') || (!this.pointer() && this.p.x < this.sheetEnd() + 14)); }
  /* see-through picture of the item where it would end up: green = fits, red = does not */
  drawPreview(c, cx) {
    const tool = this.hands[this.cur]; let q = this.busy && this.busy.plan; if (!q) { if (!this.previewOn(tool)) return; q = this.plan(tool); }
    const x = Math.round(q.x), y = Math.round(q.y), col = q.ok ? C.lime : C.hot, box = { ladder: [x - 7, (q.top ?? y - 40) - 2, 15, y - (q.top ?? y - 40) + 3], blanket: [x - 24, y - 16, 48, 32], cushion: [x - 30, y - 18, 60, 19], cones: [x - 25, y - 17, 50, 18] }[q.id] || [x - 10, y - 18, 20, 19];
    c.save(); c.translate(-cx, 0); c.globalAlpha = .62 + Math.sin(this.t * 6) * .1;
    if (q.id === 'blanket') { R(c, C.black, x - 21, y - 9, 42, 20); R(c, C.red, x - 20, y - 8, 40, 18); R(c, C.wine, x - 20, y + 6, 40, 3); } else if (q.id === 'fan') blit(c, icon('fan'), x, y + 1, false, .6); else if (q.id === 'pump') blit(c, icon(q.id), x, y + 1, false, .6); else if (q.id === 'monitor') this.drawCannon(c, x, y, q.face < 0 ? .55 - Math.PI : -.55, .6); else if (q.id === 'cones') { for (const d of [-16, 0, 16]) blit(c, icon('cones'), x + d, y + 1, false, .6); } else if (q.id === 'ladder') { if (q.top !== undefined && q.top < q.y) this.drawClimb(c, { x0: x, x1: x, y0: q.y, y1: q.top, parts: q.parts }); } else this.drawPlaced(c, { kind: q.id, x, y, sq: 0 });
    c.globalAlpha = .2; R(c, col, ...box); c.globalAlpha = .95; const [a, b, w, h] = box; for (const [px, py, sx, sy] of [[a, b, 1, 1], [a + w, b, -1, 1], [a, b + h, 1, -1], [a + w, b + h, -1, -1]]) { R(c, col, sx > 0 ? px : px - 5, sy > 0 ? py : py - 1, 5, 1); R(c, col, sx > 0 ? px : px - 1, sy > 0 ? py : py - 5, 1, 5); }
    if (q.id === 'fan') for (let i = 0; i < 3; i++) R(c, C.white, x + q.face * (12 + i * 6) - 2, y - 8, 4, 1);
    c.restore();
  }
  drawPlaced(c, q) {
    const x = Math.round(q.x), y = Math.round(q.y); if (q.kind === 'ladder') this.drawClimb(c, q.seg); else if (q.kind === 'cushion') { const k = q.sq * 6 | 0; R(c, C.black, x - 29, y - 17 + k, 58, 18 - k); R(c, C.flame, x - 28, y - 16 + k, 56, 16 - k); R(c, C.amber, x - 28, y - 16 + k, 56, 3); R(c, C.rust, x - 28, y - 3, 56, 3); R(c, C.white, x - 8, y - 9 + k / 2, 16, 2); R(c, C.white, x - 1, y - 11 + k / 2, 2, 6); }
    else if (q.kind === 'fan') { blit(c, icon('fan'), x, y + 1); const a = this.t * 30; R(c, C.white, x + Math.cos(a) * 3, y - 9 + Math.sin(a) * 3, 2, 2); c.globalAlpha = .4; for (let i = 0; i < 4; i++) R(c, C.white, x + q.face * (10 + (this.t * 90 + i * 17) % 60), y - 4 - i * 6, 6, 1); c.globalAlpha = 1; }
    else if (q.kind === 'pump') { blit(c, icon('pump'), x, y + 1 + (Math.sin(this.t * 40) > 0 ? 0 : -1)); if (q.drain) { c.strokeStyle = C.sky; c.lineWidth = 2; } } else if (q.kind === 'cones') { for (const d of [-16, 0, 16]) blit(c, icon('cones'), x + d, y + 1); }
    else if (q.kind === 'monitor') this.drawCannon(c, x, y, q.a);
  }
  drawVictim(c, v) {
    if (v.draw) { v.draw(c, this, v); return; } if (v.trapped && v.jam) return; if (v.fly) { blit(c, parrotFly([0, 1, 2, 1][this.t * 14 & 3]), v.x, v.y + 1, v.flip); return; } const flip = v.flip; if (v.kind === 'cat') blit(c, v.eat ? animalEats('cat', this.t * 5 & 1) : catSprite(v.safe ? 'sit' : v.scared > 0 ? 'scared' : v.moving ? 'walk' + ((this.t * 8 | 0) % 2) : 'sit'), v.x, v.y + 1, flip); else if (v.animal) blit(c, v.eat ? animalEats(v.kind, this.t * 5 & 1) : animal(v.kind, v.moving ? (this.t * 7 | 0) % 2 : 0), v.x, v.y + 1, flip); else blit(c, sideDude(CAST[v.look], v.ko || v.on ? 'ko' : v.falling ? 'jump' : (v.call || (v.safe && !v.moving)) && this.t % 1 < .5 ? 'wave' : v.sit ? 'sit' : v.injured ? 'sit' : v.hang && v.rung ? 'climb' + (v.walk * 1.2 & 1) : v.moving ? 'walk' + (v.walk * 1.6 & 3) : 'idle'), v.x, v.y + 1 - (v.on || 0), flip);
    if (!v.safe && v.air < 99 && !Heat.on) { R(c, C.black, v.x - 8, v.y - (v.animal ? 18 : 28), 16, 3); R(c, v.air > 40 ? C.lime : C.hot, v.x - 7, v.y - (v.animal ? 17 : 27), 14 * v.air / 100, 1); }
  }
  drawPlayer(c) {
    if (this.away) return;
    const p = this.p, tool = this.hands[this.cur], look = heroLook({ ...OUTFITS[this.run.outfit || 'casual'], gear: this.run.gear, scba: this.worn.scba, hazmat: this.worn.hazmat }), moving = Math.abs(p.vx) > 14, f = p.walk & 3, using = this.sprayOn || this.sawOn || this.swing > 0 || (tool === 'spreader' && !this.carry); let pose = 'idle'; if (this.fainting > 0) pose = 'ko'; else if (p.mode === 'climb') pose = p.seg.stairs ? 'run' + f : 'climb' + (f & 1); else if (p.crouch) pose = moving ? 'crawl' + (f & 1) : 'crouch'; else if (!p.ground) pose = 'jump'; else if (this.carry) pose = 'carry' + (moving ? f : 0); else if (using) pose = moving ? 'carry' + f : 'spray'; else if (moving) pose = 'run' + f;
    const kn = this.busy && this.busy.kneel, ram = kn ? ['kneel' + (this.busy.t * 5 & 1), kn.x] : this.busy && this.busy.ram && this.ramPose(); if (ram) pose = ram[0]; if (this.done && !this.lost && p.ground) pose = this.t % .8 < .4 ? 'wave' : 'idle'; if (p.inv > 0 && (this.t * 16 | 0) % 2) c.globalAlpha = .5; c.save(); if (ram) c.translate(Math.round(ram[1]) - Math.round(p.x), 0); this.drawStowed(c); c.restore(); blit(c, sideDude(look, pose), (ram ? Math.round(ram[1]) : p.x) + (this.coughT > 0 ? Math.round(Math.sin(this.t * 50)) : 0), p.y + 1 + (this.coughT > .2 ? 1 : 0), p.face < 0); c.globalAlpha = 1;
    if (this.carry) { const v = this.carry; if (v.kind === 'cat') blit(c, catSprite('sit'), p.x + p.face * 8, p.y - 8, p.face < 0); else if (v.animal) blit(c, animal(v.kind), p.x + p.face * 7, p.y - 9, p.face < 0); else blit(c, sideDude(CAST[v.look], 'ko'), p.x + p.face * 3, p.y - 15, p.face < 0); }
    else if (kn) { const x = Math.round(kn.x - p.face * 13), y = Math.round(p.y); R(c, C.black, x - 6, y - 11, 13, 7); R(c, C.silver, x - 5, y - 10, 11, 5); R(c, C.black, x - 7, y - 6, 15, 7); R(c, C.white, x - 6, y - 5, 13, 5); R(c, C.red, x, y - 5, 1, 5); R(c, C.red, x - 2, y - 3, 5, 1); } // the open kit
    else if (tool && !ram && !(this.fainting > 0) && (p.mode !== 'climb' || ['hose', 'foam', 'co2'].includes(tool))) this.drawHeld(c, tool);
    if (this.worn.thermal && !(this.fainting > 0)) { const x = Math.round(p.x + p.face * (p.crouch ? 8 : 5)), y = Math.round(p.y - (p.crouch ? 15 : 22)); R(c, C.black, x - 3, y - 2, 7, 6); R(c, C.slate, x - 2, y - 1, 5, 4); R(c, C.hot, x + p.face, y, 2, 2); }
    if (this.worn.scba && this.inSmoke) { const [hx, hy] = this.head(); if (this.t % 1.2 < .1) this.fx.push({ k: 'steam', x: hx + p.face * 5, y: hy, vx: p.face * 10, vy: -10, t: .4 }); }
  }
  /* the tool in your hands */
  drawHeld(c, tool) {
    const p = this.p, low = p.crouch, [hx, hy] = this.hand(), flip = p.face < 0;
    if (['foam', 'co2'].includes(tool) || (tool === 'hose' && (this.hoseFrom || this.always))) { const a = this.ang ?? (p.face > 0 ? -.1 : Math.PI + .1); if (tool !== 'hose') blit(c, icon(tool), p.x - p.face * 6, p.y - (low ? 0 : 2), flip); for (let i = 0; i < 9; i++) { const x = Math.round(hx + Math.cos(a) * i), y = Math.round(hy + Math.sin(a) * i); R(c, C.black, x - 2, y - 2, 4, 4); } for (let i = 0; i < 9; i++) R(c, i > 5 ? C.silver : tool === 'hose' ? C.red : C.slate, Math.round(hx + Math.cos(a) * i) - 1, Math.round(hy + Math.sin(a) * i) - 1, 2, 2); }
    else if (tool === 'axe') { c.save(); c.translate(Math.round(hx), Math.round(hy)); c.scale(p.face, 1); c.rotate(this.swing > 0 ? 1.5 - this.swing * 6 : .25); c.drawImage(icon('axe').cv, -7, -13); c.restore(); }
    else if (tool === 'ladder') { const y = Math.round(p.y - (low ? 6 : 10)), x = Math.round(p.x); R(c, C.black, x - 19, y - 3, 38, 9); R(c, C.amber, x - 18, y - 2, 36, 2); R(c, C.amber, x - 18, y + 3, 36, 2); for (let i = -15; i < 18; i += 5) R(c, C.tan, x + i, y, 2, 3); }
    else if (tool === 'spreader') { // held level in both hands, jaws to the front; they open step by step while you work
      const m = this.mini, o = m ? 1 + m.n * 1.5 + (this.t * 12 & 1) : 0, X = Math.round(hx), Y = Math.round(hy) + (low ? 0 : 2), r = (col, x, y, w, h) => R(c, col, p.face > 0 ? X + x : X - x - w, Y + y, w, h);
      r(C.black, -8, -3, 16, 8); r(C.black, -5, -6, 9, 4); r(C.dark, -4, -5, 7, 1); r(C.amber, -4, -2, 11, 6); r(C.yellow, -4, -2, 11, 1); r(C.slate, -7, -2, 3, 6); r(C.black, -10, 0, 3, 3); // motor, top and rear handle
      for (const s of [-1, 1]) for (let i = 0; i < 11; i++) { const y = Math.round(s * (1.5 + (i < 5 ? i * .35 : 1.75 - (i - 5) * .3) + o * i / 10)); r(C.black, 7 + i, y - 1, 1, 4); } for (const s of [-1, 1]) for (let i = 0; i < 11; i++) { const y = Math.round(s * (1.5 + (i < 5 ? i * .35 : 1.75 - (i - 5) * .3) + o * i / 10)); r(i > 7 ? C.white : i < 2 ? C.grey : C.silver, 7 + i, y, 1, 2); }
      r(C.black, -1, -6, 4, 4); r(C.skin, 0, -5, 2, 2); // the second hand on the top handle
    }
    else { const on = tool === 'saw' && this.sawOn; blit(c, icon(tool), hx + p.face * 4 + (on ? rnd.range(-1, 1) : 0), hy + (low ? 5 : 8), flip); }
    if (!low && tool !== 'ladder') { R(c, C.black, hx - p.face - 2, hy - 1, 4, 4); R(c, C.skin, hx - p.face - 1, hy, 2, 2); }
  }
  /* what you carry but do not use right now hangs on your back; when climbing or carrying someone that is everything */
  drawStowed(c) {
    const p = this.p; if (this.fainting > 0) return; const all = this.carry || (this.busy && this.busy.ram) || (p.mode === 'climb' && !['hose', 'foam', 'co2'].includes(this.hands[this.cur])), list = this.hands.filter((id, i) => all || i !== this.cur), base = this.worn.scba ? 11 : 8;
    list.forEach((id, i) => { const x = p.x - p.face * (base + i * 5), y = p.y - (p.crouch ? 3 : 5) - i * 3; if (id === 'ladder') { const X = Math.round(p.x - p.face * 5); R(c, C.black, X - 5, p.y - 33, 11, 34); R(c, C.amber, X - 4, p.y - 32, 2, 32); R(c, C.amber, X + 3, p.y - 32, 2, 32); for (let k = 3; k < 32; k += 5) R(c, C.tan, X - 2, p.y - 32 + k, 5, 2); } else blit(c, icon(id), x, y, p.face > 0); });
  }
  drawRope(c) {
    const draw = (r, wet) => { for (let pass = 0; pass < 2; pass++) for (let i = 0; i < r.length - 1; i++) { const a = r[i], b = r[i + 1], n = Math.ceil(dist(a.x, a.y, b.x, b.y) / 1.5) || 1; for (let k = 0; k < n; k++) { const x = lerp(a.x, b.x, k / n) | 0, y = lerp(a.y, b.y, k / n) | 0; if (pass) R(c, i % 3 ? wet ? C.sand : '#a8978a' : wet ? C.white : C.sand, x, y - 1, 2, wet ? 2 : 1); else R(c, '#7a6a5a', x - 1, y - 1, 3, 3); } } }; // without water it is flat and grey
    for (const l of this.lines) draw(l.rope, !!(l.a.kind !== 'monitor' || l.b.kind === 'end' ? this.supply(l.a) : this.supply(l.b))); for (const { b: e } of this.lines) if (e.kind === 'end') { const y = Math.round(e.y) - 5 + (e.on && Math.sin(this.t * 22) > 0 ? -1 : 0), x = Math.round(e.x), f = e.face; R(c, C.black, x - 4 + f, y - 1, 9, 5); R(c, C.red, f > 0 ? x - 2 : x - 1, y, 4, 3); R(c, C.silver, f > 0 ? x + 2 : x - 4, y, 3, 3); } if (!this.rope.length) return; const p = this.p, r = this.rope.slice(), L = r[r.length - 1], hx = p.x - p.face * 2, hy = p.y - (p.crouch ? 5 : 10), mx = (L.x + hx) / 2 - p.face * 5, my = Math.max(L.y, hy); for (let i = 1; i < 6; i++) { const t = i / 5; r.push({ x: (1 - t) * (1 - t) * L.x + 2 * t * (1 - t) * mx + t * t * hx, y: (1 - t) * (1 - t) * L.y + 2 * t * (1 - t) * my + t * t * hy }); }
    draw(r, !!this.supply(this.hoseFrom));
  }
  drawWater(c, cx) { const s = this.sim, w = s.w, x0 = cx >> 2, x1 = Math.min(w - 1, x0 + (VIEW.w >> 2) + 1); for (let y = 0; y < s.h; y++) for (let x = x0; x <= x1; x++) { const a = s.water[y * w + x]; if (a < .05) continue; const up = y > 0 ? s.water[(y - 1) * w + x] : 0, h = up > .1 ? 4 : Math.max(1, Math.round(a * 4)); c.globalAlpha = .62; R(c, '#1c8fd6', x * 4, y * 4 + 4 - h, 4, h); if (up <= .1) { c.globalAlpha = .9; R(c, (x + (this.t * 6 | 0)) % 7 < 2 ? C.white : '#7fd8ff', x * 4, y * 4 + 4 - h, 4, 1); } } c.globalAlpha = 1; }
  drawFx(c, f) { const x = f.x | 0, y = f.y | 0; if (f.k === 'steam') { c.globalAlpha = Math.min(.6, f.t); const r = 2 + (1 - f.t) * 4 | 0; R(c, C.white, x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; } else if (f.k === 'ember') R(c, f.t > .5 ? C.yellow : C.flame, x, y, f.t > .3 ? 2 : 1, f.t > .3 ? 2 : 1); else if (f.k === 'bit') R(c, f.c, x, y, 2, 2); else if (f.k === 'drip') R(c, '#8fdcff', x, y, 1, 1); else if (f.k === 'pop') { for (const [o, col] of [[1, C.black], [0, C.lime]]) for (const [a, b] of [[-3, 0], [-2, 1], [-1, 2], [0, 1], [1, 0], [2, -1], [3, -2]]) R(c, col, x + a, y + b + o, 1, 2); } else if (f.k === 'txt') txt(c, f.s, x, y, C.white, .5, C.black); else if (f.k === 'cloth') { c.globalAlpha = Math.min(1, f.t * 2); R(c, C.black, x - 21, y - 9, 42, 20); R(c, C.red, x - 20, y - 8, 40, 18); R(c, C.wine, x - 20, y + 6, 40, 3); R(c, C.pink, x - 18, y - 7, 34, 1); c.globalAlpha = 1; } }
}
/* infrared colours from cool to hot: violet, magenta, orange, yellow, white */
Phase3.IR = ['#1f1147', '#2d1160', '#451077', '#5f187f', '#7b2382', '#982d80', '#b73779', '#d3436e', '#eb5760', '#f8765c', '#fd9a6a', '#febb81', '#fdd35a', '#fee761', '#fff3a8', '#ffffff'].map((h, i) => [...hexRGB(h), Math.min(255, 70 + i * 34)]);
Phase3.FIRE = (() => { const st = [[4, '#3e2731', 90], [9, '#a22633', 150], [15, '#e43b44', 205], [22, '#f77622', 235], [29, '#feae34', 250], [35, '#fee761', 255], [38, '#fff8d0', 255]], out = []; for (let i = 0; i < 38; i++) { const s = st.find(q => i < q[0]) || st[6], c = hexRGB(s[1]); out.push([...c, s[2]]); } return out; })();
