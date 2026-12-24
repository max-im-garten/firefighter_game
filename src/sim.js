'use strict';
/* Physics grid for phase 3: heat, fire, smoke, water and foam on 4px cells.
   - Burning cells use up fuel, heat their neighbours (more upwards) and give off smoke.
   - Hot air collects under ceilings and can ignite things there (flashover).
   - Smoke rises, spreads under ceilings and banks down. Outside it blows away.
   - Fire needs air: thick smoke slows it, opening a door or window feeds it.
   - Water falls, spreads out, cools and soaks. Foam sticks and smothers. */
const CELL = 4;
/* block: stops people, smoke and water. ign: ignition temperature. fuel: seconds of burning. */
const MATS = [
  { n: 'air' },
  { n: 'brick', block: 1 }, { n: 'stone', block: 1 }, { n: 'earth', block: 1 },
  { n: 'floor', block: 1, ign: 330, fuel: 60, heat: 60, smoke: .5, char: 1, val: 2 },
  { n: 'beam', block: 1, ign: 260, fuel: 46, heat: 85, smoke: .7, char: 1, val: 2 },
  { n: 'roof', block: 1, ign: 240, fuel: 34, heat: 90, smoke: .9, val: 2 },
  { n: 'furn', ign: 190, fuel: 20, heat: 100, smoke: 1.5, val: 2 },
  { n: 'cloth', ign: 150, fuel: 9, heat: 95, smoke: 1.1, val: 1 },
  { n: 'hay', ign: 120, fuel: 13, heat: 115, smoke: 1, val: 1 },
  { n: 'leaf', ign: 160, fuel: 7, heat: 85, smoke: .6, val: 1 },
  { n: 'grass', ign: 110, fuel: 6, heat: 100, smoke: .45, val: .3 },
  { n: 'trunk', block: 1, ign: 300, fuel: 60, heat: 60, smoke: .5, char: 1 },
  { n: 'branch', plat: 1, ign: 300, fuel: 40, heat: 50, smoke: .4 },
  { n: 'metal', block: 1 },
  { n: 'glass', block: 1, breakT: 330 },
  { n: 'plastic', ign: 140, fuel: 11, heat: 150, smoke: 2.6, val: 1 },
  { n: 'door', block: 1, ign: 280, fuel: 30, heat: 70, smoke: .6, val: 1 },
  { n: 'grease', ign: 200, fuel: 60, heat: 120, smoke: 1.4 },
  { n: 'oil', ign: 130, fuel: 16, heat: 150, smoke: 2 },
  { n: 'chem', ign: 300, fuel: 30, heat: 100, smoke: 1.5 },
  { n: 'char', block: 1 },
  { n: 'plat', plat: 1 },
  { n: 'log', block: 1, ign: 320, fuel: 60, heat: 60, smoke: .5, char: 1 },
  { n: 'rubble', block: 1 },
  { n: 'ash' },
  { n: 'fill', block: 1 }, // inside of a closed roof: looks like roof, does not burn
];
const M = {}; MATS.forEach((m, i) => { M[m.n] = i; m.id = i; });
const BLOCK = new Uint8Array(MATS.map(m => m.block ? 1 : 0)), FLAM = new Uint8Array(MATS.map(m => m.ign ? 1 : 0)), PLAT = new Uint8Array(MATS.map(m => m.plat ? 1 : 0));

/* Putting out fires with water. soak: how much one drop wets a burning cell (smaller = takes longer), shrink: how much it shrinks the flame,
   dry: how fast burning cells dry again, keep: how wet a cell is once it is out,
   flare: how fast flames dry their neighbours, so how soon a half-finished fire is back,
   again, relight: extra drying and chance to catch (per second) for what burnt before and got no water for `calm` ticks: a fire that is back spreads */
const WATER = { soak: .01, shrink: .0112, dry: .03, keep: .9, flare: .1, again: .16, calm: 60, relight: .7 };
/* Embers: where water puts out a flame, some cells keep glowing. chance: how many, dry: how fast they dry their cell, light: how soon a dry one
   flares up again and dries its neighbours (per second), cool: what one drop of water takes away, fade: they die by themselves very slowly,
   deep: how many are really stubborn: they glow brighter and need deepT more seconds of water, whatever its strength */
const COAL = new Uint8Array(MATS.map(m => ['floor', 'beam', 'roof', 'furn', 'hay', 'trunk', 'branch', 'door', 'log'].includes(m.n) ? 1 : 0)); // what glows on
const EMBER = { chance: .85, dry: .09, light: .7, cool: .0045, fade: .008, deep: .08, deepT: 5 };
/* Water that runs over the floor. least: thinner films do nothing, full: from this depth on it works at full strength, cool: what it takes away from
   embers per second, soak: how fast it soaks into deeper layers of a wooden floor, deep: how many layers it reaches, each one slower than the one above */
const RUNOFF = { least: .012, full: .2, cool: .3, soak: .7, deep: 4 };
/* Burning fuel: every so many drops of water push the puddle one cell further, up to this width */
const SPILL = { drops: 14, max: 23 };
class Sim {
  constructor(w, h) {
    this.w = w; this.h = h; const n = w * h; this.mat = new Uint8Array(n); this.fuel = new Float32Array(n); this.temp = new Float32Array(n).fill(20); this.wet = new Float32Array(n);
    this.foam = new Float32Array(n); this.smoke = new Float32Array(n); this.water = new Float32Array(n); this.burn = new Float32Array(n); this.glow = new Float32Array(n); this.deep = new Float32Array(n); this.hit = new Int32Array(n); this.was = new Uint8Array(n).fill(-99); this.glowing = 0; this.inside = new Uint8Array(n); this.soot = new Float32Array(n); this.tox = new Float32Array(n);
    this.wind = 0; this.spread = 1; this.tick = 0; this.burning = 0; this.dirty = new Set(); this.events = []; this.fans = []; this.value0 = 0; this.value = 0; this.nature = false; this.drain = .25; this.lasting = 0; /* > 0: fires never burn out, they always have that many seconds left */ this.pushes = 0;
  }
  i(x, y) { return y * this.w + x; }
  ok(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  set(x, y, mat) { if (!this.ok(x, y)) return; const i = this.i(x, y); this.mat[i] = mat; this.fuel[i] = MATS[mat].fuel || 0; this.burn[i] = 0; this.glow[i] = 0; this.dirty.add(i); if (BLOCK[mat]) { this.water[i] = 0; this.smoke[i] = 0; } if (mat === M.chem) this.chem = true; }
  blockAt(x, y) { return x < 0 || x >= this.w || y >= this.h ? true : y < 0 ? false : BLOCK[this.mat[this.i(x, y)]] === 1; }
  platAt(x, y) { return this.ok(x, y) && PLAT[this.mat[this.i(x, y)]] === 1; }
  ignite(x, y, r = 0) { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (this.ok(x + i, y + j)) { const k = this.i(x + i, y + j); if (FLAM[this.mat[k]] && this.fuel[k] > 0 && this.foam[k] < .3) { this.burn[k] = Math.max(this.burn[k], .5); this.temp[k] = 450; this.wet[k] = 0; this.glow[k] = 0; } } }
  countValue() { let v = 0; for (let i = 0; i < this.mat.length; i++) { const m = MATS[this.mat[i]]; if (m.val) v += m.val; } return v; }
  start() { this.value0 = this.value = this.countValue(); }

  step(dt = 1 / 30) {
    this.tick++; this.stepFire(dt); if (this.chem) this.stepChem(); this.stepSmoke(dt); this.stepWater(); this.stepWater();
    if (this.tick % 30 === 0) this.value = this.countValue();
  }
  stepFire(dt) {
    const { w, h, mat, fuel, temp, wet, foam, smoke, burn, soot, inside, water, glow } = this, n = w * h; let count = 0, embers = 0; const up = 3, sp = this.spread;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, m = mat[i];
      if (burn[i] > 0) {
        const D = MATS[m]; if (!FLAM[m] || fuel[i] <= 0) { burn[i] = 0; continue; }
        if (wet[i] > .45 || foam[i] > .4 || water[i] > .5) { burn[i] = 0; if (wet[i] > .45) { this.was[i] = 1; wet[i] = Math.max(wet[i], WATER.keep); if (COAL[m] && foam[i] < .1 && water[i] < .5 && Math.random() < EMBER.chance) { glow[i] = .6 + Math.random() * .4; this.deep[i] = Math.random() < EMBER.deep ? EMBER.deepT : 0; } } temp[i] = Math.min(temp[i], 90); this.events.push(1, x, y); continue; }
        count++; let sm = 0; if (y > 0) sm = smoke[i - w]; if (!BLOCK[m]) sm = Math.max(sm, smoke[i]); const o2 = 1 - .72 * Math.min(1, sm);
        burn[i] = Math.min(1, burn[i] + dt * .45 * o2 * sp); const q = burn[i] * o2; temp[i] = 420 + 200 * burn[i]; fuel[i] = Math.max(fuel[i] - dt * (.35 + .65 * q), this.lasting); wet[i] = Math.max(0, wet[i] - dt * WATER.dry);
        for (const k of [i - 1, i + 1, i - w, i + w]) if (k >= 0 && k < n && FLAM[mat[k]] && burn[k] <= 0) { // flames dry what is next to them
          const back = this.was[k] && this.tick - this.hit[k] > WATER.calm; // burnt before and no water lately: catches again easily, so a fire that is back spreads
          if (wet[k] > 0) wet[k] = Math.max(0, wet[k] - dt * (WATER.flare + (back ? WATER.again : 0)) * burn[i]); if (back && wet[k] < .2 && foam[k] < .15 && fuel[k] > 0 && Math.random() < dt * WATER.relight * burn[i]) { burn[k] = .2; temp[k] = 450; glow[k] = 0; } }
        const H = D.heat * q * dt * 1.35 * sp;
        const push = !inside[i] && this.wind && Math.random() < Math.abs(this.wind) ? sign(this.wind) : 0;
        for (let dx = -1; dx <= 1; dx++) for (let dy = 1; dy >= -up; dy--) { // heat rises, but solid cells shield what is behind them
          if (!dx && !dy) continue; const xx = x + dx + (dy < 1 ? push : 0), yy = y + dy; if (xx < 0 || xx >= w || yy < 0 || yy >= h) continue;
          const k = yy * w + xx; temp[k] += H * (dy === 0 ? 1.15 : dy > 0 ? .45 : dy === -1 ? 1.35 : dy === -2 ? .9 : .5); if (inside[k] && soot[k] < 1) soot[k] += dt * .12; if (dy < 0 && BLOCK[mat[k]]) break;
        }
        let S = D.smoke * dt * q * .55; for (let dy = -1; dy >= -3 && S > 0; dy--) { const yy = y + dy; if (yy < 0) break; const k = yy * w + x; if (!BLOCK[mat[k]]) { smoke[k] = Math.min(1.25, smoke[k] + S); S = 0; } } if (S > 0) for (const dx of [-1, 1]) if (x + dx >= 0 && x + dx < w && !BLOCK[mat[i + dx]]) { smoke[i + dx] = Math.min(1.25, smoke[i + dx] + S); break; }
        if (Math.random() < dt * .075 * q * sp * (inside[i] ? 1 : 1 + 2.4 * Math.abs(this.wind))) this.ember(x, y, m === M.plastic);
        if (fuel[i] <= 0) { burn[i] = 0; this.events.push(2, x, y); mat[i] = D.char ? M.char : M.air; this.dirty.add(i); if (!BLOCK[mat[i]]) soot[i] = 1; }
      } else {
        if (glow[i] > 0) {
          const deep = this.deep[i] > 0; if (deep) { glow[i] = Math.max(glow[i], .9); if (this.tick - this.hit[i] < 4) this.deep[i] -= dt; } else glow[i] -= dt * EMBER.fade;
          if (foam[i] > .3 || water[i] > .5 || fuel[i] <= 0 || glow[i] <= .01) { glow[i] = 0; this.events.push(1, x, y); }
          else { embers++; wet[i] = Math.max(0, wet[i] - dt * EMBER.dry * (.4 + glow[i])); if (wet[i] < .15 && Math.random() < dt * EMBER.light * glow[i]) { burn[i] = .3; temp[i] = 450; glow[i] = 0; for (const k of [i - 1, i + 1, i - w, i + w]) if (k >= 0 && k < n && FLAM[mat[k]] && burn[k] <= 0) wet[k] = Math.min(wet[k], .1); this.events.push(2, x, y); continue; } }
        }
        let t = temp[i]; if (t > 20.5) {
          t -= (t - 20) * dt * (BLOCK[m] ? .22 : FLAM[m] ? .3 : inside[i] ? .55 : 2.4);
          if (wet[i] > 0 && t > 60) { const e = Math.min(wet[i], dt * .35); wet[i] -= e; t -= e * 520; if (t < 20) t = 20; }
          if (!BLOCK[m] && y > 0 && !BLOCK[mat[i - w]] && temp[i - w] < t) { const d = (t - temp[i - w]) * .22; t -= d; temp[i - w] += d; }
          else if (!BLOCK[m] && t > 60) { const s = Math.random() < .5 ? -1 : 1, k = i + s; if (x + s >= 0 && x + s < w && !BLOCK[mat[k]] && temp[k] < t) { const d = (t - temp[k]) * .3; t -= d; temp[k] += d; } }
          temp[i] = t;
          if (FLAM[m] && t > MATS[m].ign && wet[i] < .12 && foam[i] < .15 && fuel[i] > 0) burn[i] = .12;
          if (MATS[m].breakT && t > MATS[m].breakT) { this.set(x, y, M.air); this.events.push(3, x, y); }
        }
        if (wet[i] > 0) wet[i] = Math.max(0, wet[i] - dt * .012);
      }
      if (foam[i] > 0) foam[i] = Math.max(0, foam[i] - dt * .012);
    }
    this.burning = count; this.glowing = embers;
  }
  /* spilled chemicals give off poisonous fumes until foam covers them */
  stepChem() { const { w, mat, foam, smoke, tox } = this; for (let i = w; i < mat.length; i++) if (mat[i] === M.chem && foam[i] < .25 && !BLOCK[mat[i - w]]) { smoke[i - w] = Math.min(1, smoke[i - w] + .014); tox[i - w] = 1; } }
  /* water on burning fuel pushes it along: the puddle grows on both sides. Returns the new cell */
  pushFuel(x, y) {
    let c = null; for (const b of [0, -1, 1]) for (const a of [0, -1, 1, -2, 2]) if (!c && this.ok(x + a, y + b) && this.mat[this.i(x + a, y + b)] === M.oil) c = [x + a, y + b]; if (!c) return null; const at = q => this.ok(q, c[1]) ? this.i(q, c[1]) : -1; let l = c[0], r = c[0], hot = false; while (this.mat[at(l - 1)] === M.oil) l--; while (this.mat[at(r + 1)] === M.oil) r++;
    for (let q = l; q <= r && !hot; q++) hot = this.burn[at(q)] > 0; if (!hot || r - l >= SPILL.max || ++this.pushes % SPILL.drops) return null;
    for (const q of this.pushes % (SPILL.drops * 2) ? [r + 1, l - 1] : [l - 1, r + 1]) { const k = at(q); if (k < 0 || this.mat[k] !== M.air || !BLOCK[this.mat[k + this.w]]) continue; this.set(q, c[1], M.oil); this.ignite(q, c[1]); return [q, c[1]]; } return null;
  }
  /* sparks fly with the wind; burning plastic drips down */
  ember(x, y, drip) {
    const wind = this.inside[this.i(x, y)] ? 0 : this.wind, dx = Math.round((Math.random() * 2 - 1) * 10 + wind * 10), dy = drip && Math.random() < .6 ? 9 : Math.round(Math.random() * 9 - 6), n = Math.max(Math.abs(dx), Math.abs(dy)); if (!n) return;
    for (let k = 1; k <= n + 14; k++) { const X = Math.round(x + dx * Math.min(1, k / n)), Y = Math.round(y + dy * Math.min(1, k / n)) + Math.max(0, k - n); if (!this.ok(X, Y)) return; const i = this.i(X, Y), m = this.mat[i]; if (FLAM[m] && MATS[m].ign < 300 && this.burn[i] <= 0 && this.fuel[i] > 0 && k > 1) { if (this.wet[i] < .12 && this.foam[i] < .12) { this.burn[i] = .15; this.temp[i] = Math.max(this.temp[i], MATS[m].ign + 40); } return; } if (BLOCK[m]) return; }
  }
  stepSmoke(dt) {
    const { w, h, mat, smoke, inside, soot, tox } = this; const dirX = this.tick % 2 ? 1 : -1; let total = 0;
    for (let y = 0; y < h; y++) for (let q = 0; q < w; q++) {
      const x = dirX > 0 ? q : w - 1 - q, i = y * w + x; let s = smoke[i]; if (s < .004) { smoke[i] = 0; continue; } if (BLOCK[mat[i]]) { smoke[i] = 0; continue; }
      const T = tox[i];
      if (y === 0) { smoke[i] = s * .5; continue; }
      const mix = (k, amt) => { tox[k] = (tox[k] * smoke[k] + T * amt) / (smoke[k] + amt + 1e-6); smoke[k] += amt; s -= amt; };
      const heavy = T > .5, u = i - w, d = i + w;
      if (!heavy && !BLOCK[mat[u]]) { const room = (inside[u] ? 1.02 : 1.2) - smoke[u]; if (room > 0) mix(u, Math.min(s, room) * .58); }
      if (heavy && y < h - 1 && !BLOCK[mat[d]]) { const room = 1 - smoke[d]; if (room > 0) mix(d, Math.min(s, room) * .3); }
      const wx = inside[i] ? 0 : this.wind;
      for (const dx of [dirX, -dirX]) { const nx = x + dx; if (nx < 0 || nx >= w) { if (!inside[i]) s *= .9; continue; } const k = i + dx; if (BLOCK[mat[k]]) continue; const g = s - smoke[k]; if (g > 0) mix(k, g * (.24 + (sign(wx) === dx ? Math.abs(wx) * .3 : 0))); }
      if (y < h - 1 && s > .5 && !BLOCK[mat[d]]) { const g = s - smoke[d]; if (g > 0) mix(d, g * .07); }
      if (inside[i]) { s *= 1 - dt * .012; if (s > .5 && soot[i] < .5) soot[i] += dt * .008 * s; } else s *= 1 - dt * (T > .5 ? .25 : 1.1);
      smoke[i] = s; total += s;
    }
    for (const f of this.fans) this.blow(f, dt); this.smokeTotal = total;
  }
  /* fan: push smoke sideways through a room until something blocks it */
  blow(f, dt) {
    const { w, mat, smoke, temp } = this, d = f.dir; for (let r = 0; r < 11; r++) { const y = f.y - r; if (y < 1) break; let x = f.x; const cells = []; for (let k = 0; k < 46; k++) { x += d; if (x < 1 || x >= w - 1 || BLOCK[mat[y * w + x]]) break; cells.push(y * w + x); }
      for (let k = cells.length - 1; k >= 0; k--) { const i = cells[k], nxt = i + d, mv = smoke[i] * .55; if (mv < .001) continue; if (k < cells.length - 1 || !BLOCK[mat[nxt]]) { if (smoke[nxt] < 1.1) { smoke[nxt] += mv; smoke[i] -= mv; } } else if (!BLOCK[mat[i - w]] && smoke[i - w] < 1.1) { smoke[i - w] += mv; smoke[i] -= mv; } temp[i] -= (temp[i] - 20) * dt * .8; } }
  }
  /* water with depth a stands or runs on cell i, k is the floor below it: puts out embers there and soaks through to what burns further down */
  seep(k, a) {
    if (a < RUNOFF.least) return; const { w, mat, wet, glow, burn, temp } = this, f = Math.min(1, a / RUNOFF.full) / 60;
    for (let r = 0; r < RUNOFF.deep && k < mat.length && FLAM[mat[k]] && BLOCK[mat[k]]; r++, k += w) { const q = f / (1 + r * .7); this.hit[k] = this.tick;
      if (glow[k] > 0) this.chill(k, q); else { wet[k] = Math.min(1, wet[k] + q * RUNOFF.soak); if (burn[k] <= 0 && temp[k] > 60) temp[k] -= q * 300; } }
  }
  chill(k, q) { this.glow[k] = Math.max(.001, this.glow[k] - q * RUNOFF.cool); this.wet[k] = Math.max(this.wet[k], .5); if (Math.random() < q * 2) this.events.push(1, k % this.w, k / this.w | 0); }
  stepWater() {
    const { w, h, mat, water, wet, temp, inside, burn } = this; const dir = this.tick % 2 ? 1 : -1;
    for (let y = h - 1; y >= 0; y--) for (let q = 0; q < w; q++) {
      const x = dir > 0 ? q : w - 1 - q, i = y * w + x; let a = water[i]; if (a <= 0) continue; if (BLOCK[mat[i]]) { water[i] = 0; continue; }
      if (y === h - 1) { water[i] = 0; continue; } const d = i + w;
      if (!BLOCK[mat[d]]) { const mv = Math.min(a, 1 - water[d]); if (mv > 0) { water[d] += mv; a -= mv; } }
      else { if (FLAM[mat[d]]) { wet[d] = 1; this.seep(d, a); } if (this.glow[i] > 0 && a > RUNOFF.least) { this.hit[i] = this.tick; this.chill(i, Math.min(1, a / RUNOFF.full) / 60); } } // also embers in things that stand in the water
      if (a > 0) for (const dx of [dir, -dir]) { const nx = x + dx; if (nx < 0 || nx >= w) { a *= .6; continue; } const k = i + dx; if (BLOCK[mat[k]]) { if (FLAM[mat[k]]) { wet[k] = Math.max(wet[k], .8); if (this.glow[k] > 0 && a > RUNOFF.least) { this.hit[k] = this.tick; this.chill(k, Math.min(1, a / RUNOFF.full) / 60); } } continue; } const g = a - water[k]; if (g > .001) { water[k] += g * .4; a -= g * .4; } }
      if (a < .05 || !inside[i]) a -= a < .05 ? .0012 : .0035 * this.drain * 4; if (temp[i] > 80) { temp[i] -= 60 * a; }
      if (a > .04) { if (burn[i] > 0) wet[i] = Math.min(1, wet[i] + a * .03); else wet[i] = Math.max(wet[i], .9); if (burn[i] > 0 && a > .4) { burn[i] = 0; temp[i] = 60; this.events.push(1, x, y); } }
      water[i] = a > 0 ? a : 0;
    }
  }
  /* a drop of water, foam or CO2 hits (x, y) */
  /* water on an already soaked spot runs on to the nearest part that still burns, so big things can be put out from one side */
  runOn(x, y) { const k = this.i(x, y); if (this.burn[k] > 0 || this.glow[k] > 0 || this.wet[k] < .4 || !BLOCK[this.mat[k]] || !(this.burning || this.glowing)) return null; let best = null, bd = 99; for (let j = -3; j <= 5; j++) for (let i = -5; i <= 5; i++) { const d = Math.abs(i) + Math.abs(j) - (j > 0 ? .5 : 0); if (!this.ok(x + i, y + j)) continue; const q = this.i(x + i, y + j), e = this.burn[q] > 0 ? d : this.glow[q] > 0 ? d + 20 : 99; if (e < bd) { bd = e; best = [x + i, y + j]; } } return best; }
  douse(x, y, kind, power = 1) {
    if (kind === 'water') { const q = this.runOn(x, y); if (q) { [x, y] = q; if (this.mat[this.i(x, y)] === M.grease || this.mat[this.i(x, y)] === M.chem) return 0; } }
    let hit = 0; const r = kind === 'co2' ? 2 : 1; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      if (!this.ok(x + i, y + j)) continue; const k = this.i(x + i, y + j), m = this.mat[k], f = i || j ? .55 : 1; if (this.temp[k] > 150) hit = Math.max(hit, this.temp[k]);
      if (kind === 'water') { this.hit[k] = this.tick; if (m === M.grease && this.burn[k] > 0) { this.events.push(4, x, y); return 999; } if (m === M.chem) { this.events.push(5, x, y); return 998; } if (this.glow[k] > 0) { this.glow[k] = Math.max(.001, this.glow[k] - EMBER.cool * power * f); this.wet[k] = Math.min(1, this.wet[k] + .01 * f); } else if (this.burn[k] > 0) { this.burn[k] = Math.max(.08, this.burn[k] - WATER.shrink * power * f); this.wet[k] = Math.min(1, this.wet[k] + WATER.soak * power * f); } /* a burning cell shrinks first and needs a steady jet */ else { this.temp[k] = Math.max(20, this.temp[k] - 60 * power * f); this.wet[k] = Math.min(1, this.wet[k] + .15 * power * f); } if (m === M.oil && this.burn[k] > 0) { this.wet[k] = Math.min(this.wet[k], .3); } }
      else if (kind === 'foam') { if (this.glow[k] > 0) this.glow[k] = Math.max(.001, this.glow[k] - .1 * f); this.temp[k] = Math.max(20, this.temp[k] - 60 * f); this.foam[k] = Math.min(1, this.foam[k] + .3 * f); }
      else if (kind === 'co2') { if (this.glow[k] > 0) this.glow[k] = Math.max(.001, this.glow[k] - .06 * f); this.temp[k] = Math.max(20, this.temp[k] - 85 * f); if (this.burn[k] > 0) { this.burn[k] -= .2 * f; if (this.burn[k] <= 0) this.burn[k] = 0; } }
      if (kind !== 'co2' && this.smoke[k] > 0) this.smoke[k] *= .9;
    } return hit;
  }
  smokeAt(px, py) { const x = Math.floor(px / CELL), y = Math.floor(py / CELL); return this.ok(x, y) ? this.smoke[this.i(x, y)] : 0; }
  tempAt(px, py) { const x = Math.floor(px / CELL), y = Math.floor(py / CELL); return this.ok(x, y) ? this.temp[this.i(x, y)] : 20; }
  waterAt(px, py) { const x = Math.floor(px / CELL), y = Math.floor(py / CELL); return this.ok(x, y) ? this.water[this.i(x, y)] : 0; }
  totalWater(x0, y0, x1, y1) { let s = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) s += this.water[this.i(x, y)]; return s; }
  count(mat, foamed = false) { let n = 0; for (let i = 0; i < this.mat.length; i++) if (this.mat[i] === mat && !(foamed && this.foam[i] > .25)) n++; return n; }
}
