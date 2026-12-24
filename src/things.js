'use strict';
/* Everything on site that has its own behaviour: power, smoke rooms, leaks, burning fuel, traffic, ponds, trees, animals.
   One version of each. Missions and training levels only say WHERE something is and what people say about it; the rules are here (or in sim.js and phase3.js)
   and never ask which mission is running. So a thing works in any building, also in one that nobody has built by hand.
   A thing may have: step(g, dt, pre) 30 times a second, drop(g, x, y, d) when a drop hits cell x, y, front(c, g) to draw in front of everybody. */

/* why somebody who follows you stops */
const STOPS = () => ({ jump: $t('I cannot jump there! Is there another way?'), smoke: $t('Not through that smoke! Clear it first.'), fire: $t('It is burning there! Put it out first.'), water: $t('The water is too deep for me!'), power: $t('There is power in there! Switch it off first.'), cars: $t('No way, not with all those cars! Close the road first.'), car: $t('There is still a car coming! Let it pass first.'), shut: $t('I cannot get through here!') });
const WADE = 13, HOP = 24, MURK = .8, SEEN = .55; // px: how deep people wade, how high a step they climb; smoke at the floor around a body: from here on nobody sees it, below this it is seen again

Object.assign(SiteB.prototype, {
  thing(o) { this.things.push(o); return o; },
  find(kind) { return this.things.find(t => t.kind === kind); },
  tick(g, dt, pre) { for (const t of this.things) if (t.step) t.step(g, dt, pre); if (this.script) this.script(g, dt, pre); },
  hit(g, x, y, d) { for (const t of this.things) if (t.drop) t.drop(g, x, y, d); if (this.onDrop) this.onDrop(g, x, y, d.k); },
  tooBig(x, y) { return this.things.some(t => t.tooBig && t.tooBig(x, y)); },
  /* the free cell above the floor at or below (x, y) */
  floorRow(x, y) { while (y < this.h - 1 && !BLOCK[this.sim.mat[this.sim.i(x, y + 1)]]) y++; return y; },
  /* average smoke in a block of cells. low: only where people are, what hangs under the ceiling does not count */
  smokeIn(x0, y0, x1, y1) { const s = this.sim; let q = 0, n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const k = s.i(x, y); if (!BLOCK[s.mat[k]]) { q += s.smoke[k]; n++; } } return n ? q / n : 0; },
  /* the smoke room at cell x, y, if it is not clear yet */
  smokeAround(x, y) { return this.things.find(t => t.kind === 'smoke' && !t.clear && x >= t.x0 && x < t.x1 && y >= t.y0 && y <= t.floor); },
  smokeLow(x0, x1, floor) { return this.smokeIn(x0, floor - 6, x1, floor); },
  hotCells(x0, y0, x1, y1) { const s = this.sim; let n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const k = s.i(x, y); if (s.burn[k] > 0 || s.glow[k] > 0) n++; } return n; },

  /* ---------- electricity ----------
     A circuit has live parts: a fuse box, a cable, a broken wire. Until somebody switches it off:
     - water from your hose on a live part: you get a shock, and the sparks light what is next to it. CO2 is safe
     - water that touches a live part is live as well, all of it: do not step in there. Nobody follows you through it
     - a bare wire on the ground: do not touch it
     - lamps on the circuit shine, and what is on it can overheat */
  power(o = {}) {
    const S = this, s = S.sim, c = S.thing({ kind: 'power', on: true, hurt: 24, parts: [], wet: new Set(), say: $t('ZAP! Water conducts power.'), ...o,
      live(x0, y0, x1, y1, q = {}) { const p = { x0, y0, x1, y1, n: 0, ...q }; c.parts.push(p); return c; },
      /* a cable on the wall or in the air: corner points in pixels */
      cable(pts, q = {}) { S[q.front ? 'paintFg' : 'paintBg'].push(d => { for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [x, y] = pts[i], n = Math.max(1, Math.ceil(Math.max(Math.abs(x - a), Math.abs(y - b)))); for (let k = 0; k <= n; k++) R(d, k % 7 < 5 ? '#24202e' : C.amber, lerp(a, x, k / n), lerp(b, y, k / n), 2, 2); } }); for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [x, y] = pts[i]; c.live(Math.min(a, x) >> 2, Math.min(b, y) >> 2, Math.max(a, x) >> 2, Math.max(b, y) >> 2, { quiet: i > 1, ...q }); } return c; },
      /* the place where you switch it off */
      fuse(x, y, label, q = {}) { S.acts.push({ x, y, label, time: .8, ...q, run: g => { c.on = false; c.wet.clear(); Sound.play('ok'); if (q.run) q.run(g); } }); return c; },
      lamp(...l) { S.lamps.push([...l, () => c.on]); return c; },
      /* lanterns on this circuit: every few seconds one gets too hot, burns and falls down */
      lanterns(list, { every = 8.5, first = 7 } = {}) {
        let next = first; for (const [x, y] of list) S.box(x, y, 2, 3, 'plastic'); list.forEach(([x, y], i) => { if (i % 2 === 0) c.lamp(x, y, 34, 230, 150, 70); });
        S.decor(d => { for (let i = 0; i < list.length - 1; i++) { const [a, b] = list[i], [x, y] = list[i + 1]; for (let k = 0; k < 16; k++) R(d, C.dark, lerp(a, x, k / 16) * 4 + 3, lerp(b, y, k / 16) * 4 - 2, 3, 2); } });
        S.thing({ kind: 'lanterns', list, step(g, dt, pre) { if (!c.on || pre || (next -= dt) > 0) return; next = every; const left = list.filter(([x, y]) => s.mat[s.i(x, y)] === M.plastic && s.burn[s.i(x, y)] <= 0); if (!left.length) return; const [x, y] = left[Math.random() * left.length | 0]; s.ignite(x, y, 1); S.dropLantern(x, y + 4); } }); return c;
      },
      near(p, x, y, r = 1) { return x >= p.x0 - r && x <= p.x1 + r && y >= p.y0 - r && y <= p.y1 + r; },
      liveAt(x, y) { return c.on && (c.wet.has(s.i(x, y)) || c.parts.some(p => p.bare && c.near(p, x, y, 0))); },
      shock(g) { if (g.t - (g.zapT ?? -9) < 1.3) return; g.zapT = g.t; g.shocks++; g.hurt(c.hurt, 'zap'); g.p.vy = -110; g.p.vx = -g.p.face * 100; Sound.play('zap'); UI.toast(c.say, 3); },
      drop(g, x, y, d) {
        if (d.k !== 'water' || !c.on) return; const p = c.parts.find(q => c.near(q, x, y)); if (!p) return; if (d.own) c.shock(g); if (g.t - (p.t ?? -9) < 1.3) return; p.t = g.t; c.shorts = (c.shorts || 0) + 1; // a short circuit
        for (let i = 0; i < 20; i++) g.fx.push({ k: 'ember', x: x * 4 + rnd.range(-8, 8), y: y * 4, vx: rnd.range(-90, 90), vy: rnd.range(-110, 10), t: 1 });
        const L = []; for (let b = p.y0 - 1; b <= p.y1 + 1; b++) for (let a = p.x0 - 1; a <= p.x1 + 1; a++) if (s.ok(a, b) && FLAM[s.mat[s.i(a, b)]] && s.burn[s.i(a, b)] <= 0) L.push([a, b]); for (let i = 0; i < 2 && L.length; i++) s.ignite(...L.splice(Math.random() * L.length | 0, 1)[0], 1);
      },
      step(g, dt, pre) {
        if (!c.on || pre) return; if (s.tick % 6 === 0) c.flood(); const p = g.p, X = p.x >> 2, Y = p.y - 2 >> 2; if (c.liveAt(X, Y)) c.shock(g);
        for (const v of g.vict) if (!v.safe && !v.held && c.liveAt(v.x >> 2, v.y - 2 >> 2)) v.air = Math.max(1, v.air - dt * 14);
        for (const q of c.parts) if (!q.quiet && (q.spark = (q.spark ?? Math.random()) - dt) < 0) { q.spark = q.bare ? .5 : rnd.range(.4, 1.1); for (let i = 0; i < 3; i++) g.fx.push({ k: 'ember', x: rnd.range(q.x0, q.x1 + 1) * 4, y: rnd.range(q.y0, q.y1 + 1) * 4, vx: rnd.range(-50, 50), vy: rnd.range(-70, -10), t: .5 }); }
      },
      /* which water touches a live part? */
      flood() { const w = c.wet, q = []; w.clear(); for (const p of c.parts) for (let y = p.y0 - 1; y <= p.y1 + 1; y++) for (let x = p.x0 - 1; x <= p.x1 + 1; x++) if (s.ok(x, y)) { const k = s.i(x, y); if (s.water[k] > .3 && !w.has(k)) { w.add(k); q.push(k); } } while (q.length && w.size < 4000) { const k = q.pop(); for (const d of [-1, 1, -s.w, s.w]) { const j = k + d; if (j >= 0 && j < s.water.length && s.water[j] > .3 && !w.has(j)) { w.add(j); q.push(j); } } } },
    });
    S.circuits.push(c); c.front = (d, g) => { if (c.on) for (const p of c.parts) if (!p.quiet && g.t % .7 < .12) for (let i = 0; i < 4; i++) R(d, i % 2 ? C.cyan : C.white, rnd.range(p.x0, p.x1 + 1) * 4, rnd.range(p.y0, p.y1 + 1) * 4, 2, 2); }; return c;
  },
  liveAt(x, y) { return this.circuits.some(c => c.liveAt(x >> 2, y - 2 >> 2)); },

  /* a lantern falls and lights whatever is below it. .down is true once it lies there */
  dropLantern(x, y, r = 1, fn) { const S = this, s = S.sim, y0 = y; while (y < S.h - 1 && !FLAM[s.mat[s.i(x, y)]] && !BLOCK[s.mat[s.i(x, y)]]) y++; const t = S.thing({ kind: 'lantern', x, y, k: 0, down: false, step(g, dt) { if (t.down || (t.k += dt * 26 / Math.max(8, y - y0)) < 1) return; t.down = true; Sound.play('glass'); s.ignite(x, y, r); if (fn) fn(g); } }); S.sprites.push(c => { if (!t.down) blit(c, icon('lantern'), x * 4, lerp(y0, y, t.k * t.k) * 4); }); return t; },

  /* ---------- smoke rooms ----------
     A room that something keeps filling with smoke, down to the floor. A fan that blows through it clears it if the smoke can get out somewhere; once it is clear it stays clear.
     Who is in it cannot be seen, see Phase3.veil. max: how thick (from MURK on you see nobody). tox: poisonous fumes. from: a leak, closing it stops the smoke */
  smokeRoom(o) {
    const S = this, s = S.sim, r = S.thing({ kind: 'smoke', rate: .5, max: .95, clearAt: .18, clear: false, q: 1, fanT: 0, stuck: $t('The smoke has nowhere to go. It needs a way out on the other side!'), ...o,
      get left() { return Math.round(Math.min(1, r.q) * 100) + '%'; },
      /* does this fan blow through the room? */
      fanned() { return s.fans.some(f => { if (f.y > r.floor || f.y < r.floor - 4) return false; let x = f.x; for (let k = 0; k < 46; k++) { if (x >= r.x0 && x < r.x1) return true; x += f.dir; if (!s.ok(x, f.y) || BLOCK[s.mat[s.i(x, f.y)]]) return false; } return false; }); },
      step(g, dt, pre) {
        const start = pre || g.t < 1, fan = r.fanned(), open = !r.from || r.from.open; if (open && !r.clear && !fan) for (let y = r.y0; y < r.floor; y++) for (let x = r.x0; x < r.x1; x++) { const k = s.i(x, y); if (BLOCK[s.mat[k]]) continue; const a = start ? r.max : Math.min(r.max, s.smoke[k] + dt * r.rate); s.smoke[k] = r.max < MURK ? a : Math.max(s.smoke[k], a); /* thin smoke stays thin */ s.tox[k] = r.tox ? 1 : 0; }
        if (!open) for (let y = r.y0 - 4; y < r.floor; y++) for (let x = r.x0 - 8; x < r.x1 + 8; x++) if (s.ok(x, y)) s.smoke[s.i(x, y)] *= 1 - dt * .9; // the source is closed: it thins out
        r.q = S.smokeLow(r.x0, r.x1, r.floor); if (r.clear || start) return; if (r.q < r.clearAt) { r.clear = true; Sound.play('ok'); if (r.done) r.done(g); return; }
        r.fanT = fan ? r.fanT + dt : 0; if (r.fanT > 2.5 && r.q > .3 && !r.told) { let way = false; for (const x of [r.x0 - 1, r.x0 - 2, r.x1, r.x1 + 1]) for (let y = r.y0; y < r.floor; y++) if (S.doors.some(d => d.x === x && y <= d.y && y > d.y - d.h && (d.open || d.broken) && !s.fans.some(f => Math.abs(f.x - x) < 5))) way = true; if (!way) { r.told = true; UI.toast(r.stuck, 4); } }
      } });
    if (!r.tox) S.sprites.push(c => { for (let y = r.y0; y < r.floor; y++) { const a = clamp(S.smokeIn(r.x0, y, r.x1, y + 1) - .1, 0, .85); if (a > 0) { c.globalAlpha = a; R(c, '#1b1820', r.x0 * 4, y * 4, (r.x1 - r.x0) * 4, 4); } } c.globalAlpha = 1; }); return r;
  },
  /* a lever that opens vents in the roof. holes: [x, y, w, h] */
  vent(x, y, label, holes, q = {}) { const S = this, v = { open: false }; S.acts.push({ x, y, label, time: 1, ...q, run: () => { v.open = true; for (const h of holes) S.air(...h); Sound.play('chop'); } }); S.sprites.push(c => { const X = x * 4 - 4, Y = (y - 8) * 4; R(c, C.red, X, Y, 9, 12); R(c, C.yellow, X + 3, Y + (v.open ? 7 : 2), 3, 4); txt(c, $t('VENTS'), X + 4, Y - 10, C.white, .5, C.black); }); return v; },

  /* ---------- leaks ----------
     Something runs out until you close it: 'oil' and 'chem' make a growing puddle, 'water' fills the place, 'fumes' feed a smoke room.
     A puddle grows to both sides from cell x. It stops at walls and at the grains of the oil binder, and it does not grow while it burns */
  leak(o) {
    const S = this, s = S.sim, l = S.thing({ kind: 'leak', open: true, every: 3.2, max: 20, n: 0, t: 0, ...o,
      grow(g) { const ok = x => s.ok(x, l.y) && !(g && g.grit && g.grit.has(s.i(x, l.y))) && !BLOCK[s.mat[s.i(x, l.y)]] && BLOCK[s.mat[s.i(x, l.y + 1)]]; for (let k = 0, a = true, b = true; k < 40 && (a || b); k++) for (const d of l.n % 2 ? [1, -1] : [-1, 1]) { if (d > 0 ? !a : !b || !k) continue; const x = l.x + d * k, i = s.ok(x, l.y) ? s.i(x, l.y) : 0; if (!ok(x)) { if (d > 0) a = false; else b = false; continue; } if (s.mat[i] === M[l.mat]) continue; if (s.mat[i] !== M.air) continue; s.set(x, l.y, M[l.mat]); s.foam[i] = 0; return true; } return false; },
      step(g, dt) { if (!l.open) return; if (l.mat === 'water') { for (let k = 0; k < 2; k++) { const i = s.i(l.x, l.y + k); s.water[i] = Math.min(1, s.water[i] + .02); } return; } if (!M[l.mat] || l.n >= l.max || (l.t += dt) < l.every) return; l.t = 0; if (S.spillBurns(l.mat)) return; l.n++; l.grow(g); },
      /* the place where you close it */
      tap(x, y, label, q = {}) { S.acts.push({ x, y, label, time: 1.6, r: 18, ...q, run: g => { l.open = false; Sound.play('ok'); if (q.run) q.run(g); } }); return l; } });
    for (let k = 0; k < (o.start || 0); k++) l.grow(null); if (l.at) S.sprites.push((c, g) => { if (!l.open) return; const [X, Y, h] = l.at, wet = l.mat === 'water'; for (let i = 0; i < (wet ? 10 : 4); i++) R(c, wet ? (i % 3 ? C.sky : C.white) : C.lime, X + (wet ? i % 3 * 2 : i), Y + (g.t * (wet ? 90 : 40) + i * (wet ? 9 : 6)) % h, 2, wet ? 5 : 3); }); return l; // at: [x, y, height] of the jet in pixels
  },
  spillBurns(mat = 'oil') { const s = this.sim; for (let i = 0; i < s.mat.length; i++) if (s.mat[i] === M[mat] && s.burn[i] > 0) return true; return false; },
  barrel(X, col = C.lime) { const y = this.G * 4; return this.decor(c => { R(c, C.black, X - 1, y - 45, 22, 45); R(c, col, X, y - 44, 20, 43); R(c, 'rgba(255,255,255,.35)', X + 2, y - 43, 3, 40); R(c, C.dark, X, y - 34, 20, 2); R(c, C.dark, X, y - 16, 20, 2); R(c, C.yellow, X + 6, y - 30, 8, 8); }); },

  /* ---------- burning fuel in an engine or a tank ----------
     It lights itself again and again. Water only knocks the flames down, a blanket is too small; foam or CO2 for `hold` seconds ends it.
     A puddle next to it does not catch fire for `grace` seconds, and after `drip` seconds burning fuel drips down */
  fuelFire(o) {
    const S = this, s = S.sim, E = [], e = S.thing({ kind: 'fuelfire', on: 0, out: 0, cool: 0, hitT: 0, water: 0, hold: 4, grace: 25, drip: 40, ...o,
      get left() { return e.cool > .02 && !e.out ? Math.round(e.cool * 20) * 5 + '%' : ''; }, tooBig: (x, y) => !!e.on && !e.out && x > e.x * 4 - 32 && x < (e.x + e.w) * 4 + 34 && Math.abs(y - (e.y + e.h) * 4) < 60,
      light(g) { if (e.on) return; e.on = g.t || .01; s.ignite(e.x + (e.w >> 1) - 1, e.y + 1, 1); Sound.play('boom'); Game.bump(4); },
      drop(g, x, y, d) { if (!e.on || e.out || x < e.x - 2 || x > e.x + e.w + 2 || y < e.y - 3 || y > e.y + e.h + 1) return; if (d.k === 'water') { if (++e.water === 60 && e.wrong) e.wrong(g); } else e.hitT = .15; },
      step(g, dt) {
        if (!e.on) { for (const [, , k] of E) { s.temp[k] = 20; s.burn[k] = 0; } if (g.fx && Math.random() < dt * (3 + g.t * .12)) g.fx.push({ k: 'steam', x: (e.x + Math.random() * e.w / 2) * 4, y: e.y * 4 + 2, vx: 4, vy: -20, t: .9 }); return; }
        if (e.out) { for (const [, , k] of E) s.temp[k] = Math.min(60, s.temp[k]); return; }
        if (e.cool >= 1) { e.out = g.t; for (const [, , k] of E) { s.burn[k] = 0; s.temp[k] = 40; s.foam[k] = 1; } Sound.play('ok'); if (e.done) e.done(g); return; }
        e.hitT -= dt; e.cool = clamp(e.cool + (e.hitT > 0 ? dt / e.hold : -dt * .06), 0, 1); for (const [x, y, k] of E) { s.fuel[k] = 20; s.foam[k] = Math.max(0, s.foam[k] - dt * .8); if (s.burn[k] <= 0 && Math.random() < dt * (2.2 - e.cool * 1.8)) { s.wet[k] = 0; s.foam[k] = 0; s.ignite(x, y); } }
        const age = g.t - e.on; if (age < e.grace) for (let k = 0; k < s.mat.length; k++) if (s.mat[k] === M.oil && Math.abs(k % s.w - e.x) < 40) { s.temp[k] = Math.min(s.temp[k], 60); s.burn[k] = 0; }
        if (age > e.drip && !e.dripped) { e.dripped = true; s.ignite(e.x - 2, S.floorRow(e.x - 2, e.y + e.h), 3); }
      } });
    S.fuel(e.x, e.y, e.w, e.h, 'furn'); for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) E.push([x, y, s.i(x, y)]); return e;
  },
  /* a crashed car with somebody inside: only the spreader opens it */
  wreck(X, col, o) { const S = this, v = S.person({ row: S.G, trapped: true, jam: true, fixed: true, ...o }); S.sprites.push(c => { blit(c, carSide(col, v.trapped ? 'broken' : 'open'), X, S.G * 4 + 1); if (v.trapped) { R(c, C.skin3, X - 4, S.G * 4 - 18, 5, 5); R(c, C.bark, X - 5, S.G * 4 - 20, 7, 3); } }); return v; },

  /* ---------- traffic ----------
     Cars come from the right. Without cones they rush through and hit people; with cones they brake and queue up behind them. Nobody follows you across an open road.
     from, to: where they appear and leave, every: seconds between two cars, danger: they hit people only right of this (otherwise right of the safety tape) */
  traffic(o) {
    const S = this, t = S.road = S.thing({ kind: 'road', next: 0, n: 0, cars: [], car: undefined, ...o,
      cones: g => g.placed.find(z => z.kind === 'cones'), edge: g => t.danger || g.tapeX,
      /* the cones belong between the people and the cars */
      zone: () => [Math.max(...S.victims.map(v => v.cx), 60) + 9, (t.from >> 2) - 10],
      fear(g, x) { if (x <= t.edge(g)) return null; const q = t.cones(g); return !q ? 'cars' : t.cars.some(a => a.x < q.x + 53 && a.x > x - 40) ? 'car' : null; },
      step(g, dt, pre) {
        if (pre) return; const L = t.cars, q = t.cones(g), p = g.p, last = L[L.length - 1]; t.next -= dt;
        if (t.next <= 0) { t.next = t.every; if (!last || last.x < t.from - 90) { L.push({ x: t.from, col: [C.white, C.sky, C.lime, C.amber, C.pink][++t.n % 5], v: 330 }); if (!q) Sound.play('horn'); } }
        let stop = q ? q.x + 54 : null; t.car = undefined; for (const a of L) {
          if (stop !== null && a.x >= stop) { a.v = Math.min(330, Math.sqrt(1200 * (a.x - stop))); a.x = Math.max(stop, a.x - a.v * dt); if (a.x - stop < 1) { if (!a.wait) Sound.play('bad'); a.wait = (a.wait || 0) + dt; } stop = a.x + 58; } else { a.v = 330; a.x -= a.v * dt; }
          if (a.wait > 5) { a.wait = .1 - Math.random() * 6; Sound.play('horn'); g.fx.push({ k: 'txt', s: $t('Honk!'), x: a.x, y: S.G * 4 - 18, vx: 0, vy: -9, t: 1.2 }); } if (a.v > 100) t.car = a.x; if (a.v > 100 && p.y > S.G * 4 - 32) g.carHit(a, t.edge(g));
        } t.cars = L.filter(a => a.x > t.to);
      },
      front(c, g) { const G = S.G * 4, f = t.to > 0 ? t.to : 0; for (const a of t.cars) { c.globalAlpha = f ? clamp((a.x - f) / 60, 0, 1) : 1; blit(c, carSide(a.col), a.x, G + 14 + (a.wait && g.t % .3 < .15 ? 1 : 0), true); if (a.v < 320) R(c, C.hot, a.x + 23, G + 1, 3, 4); c.globalAlpha *= .25; R(c, C.yellow, a.x - 54, G + 3, 30, 6); c.globalAlpha = 1; } } }); // red lights when braking
    S.sprites.push((c, g) => { if (!t.cones(g)) for (let i = 0, x = t.zone()[0] * 4 + 8; i < 19; i++) R(c, (i + (g.t * 4 | 0)) % 2 ? C.yellow : C.black, x + i * 8, S.G * 4 + 1, 8, 2); }); return t; // here the cones go
  },

  /* ---------- water ---------- */
  /* a pond or creek: never empty, a pump works at its edge */
  pond(x0, w, { deep = 3, duck = false } = {}) {
    const S = this, s = S.sim, G = S.G, L = []; for (let i = 0; i < w; i++) for (let d = 0; d < Math.min(deep, i, w - 1 - i); d++) { s.set(x0 + i, G + d, M.air); L.push([s.i(x0 + i, G + d), d || (i > 1 && i < w - 2) ? 1 : .6]); } S.waters.push({ x0: x0 + 1, x1: x0 + w - 2 }); const p = S.thing({ kind: 'pond', step() { for (const [k, a] of L) if (s.mat[k] === M.air) s.water[k] = a; } }); p.step();
    if (duck) S.sprites.push((c, g) => blit(c, animal('duck', (g.t * 3 | 0) % 2), (x0 + w / 2) * 4 + Math.sin(g.t * .45) * (w - 6), G * 4 + 3)); return S;
  },
  /* a flooded place: x0..x1, from row y0 down, filled from row top on. left: how much water is in there */
  flooded(x0, y0, x1, y1, top) { const s = this.sim, f = { all: 0, get left() { return s.totalWater(x0, y0, x1, y1); } }; for (let y = top; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!s.blockAt(x, y)) s.water[s.i(x, y)] = 1; f.all = f.left; return this.basin = f; },

  /* ---------- fire ---------- */
  /* a fire that nobody walks past: between the pixels from and to. It opens once nothing burns in the cells x0..x1, y0..y1 */
  fireGate(o) {
    const S = this, w = S.thing({ kind: 'gate', open: false, left: 1, calm: 0, ...o, step(g, dt, pre) { if (w.open || pre) return; w.left = S.hotCells(w.x0, w.y0, w.x1, w.y1); w.calm = w.left ? 0 : w.calm + dt; const p = g.p; if (g.t > 1 && w.calm > .7) { w.open = true; if (w.done) w.done(g); } else if (p.x > w.from && p.x < w.to) { p.x = w.from; p.vx = Math.min(0, p.vx); if (g.t - (w.said ?? -9) > 5) { w.said = g.t; g.speakUp($t('Too hot! I cannot get past this fire.')); } } } }); return w;
  },
  /* strong wind carries sparks far ahead of a fire in the open. to: not beyond this cell */
  flyingSparks({ rate = .15, far = 6, to = this.w } = {}) { const S = this, s = S.sim; return S.thing({ kind: 'sparks', step(g, dt, pre) { if (pre || !s.burning || Math.random() > dt * rate) return; for (let q = 0; q < 200; q++) { const i = Math.random() * s.burn.length | 0; if (!(s.burn[i] > .5) || s.inside[i]) continue; const x = i % s.w + sign(s.wind || 1) * (5 + Math.random() * far | 0); if (x < 1 || x >= to) return; for (let y = 0; y < S.h; y++) if (FLAM[s.mat[s.i(x, y)]] && y > S.h / 2) { s.ignite(x, y); return; } else if (BLOCK[s.mat[s.i(x, y)]]) return; return; } } }); },

  /* ---------- fallen trees ----------
     S.bark remembers how light each cell of wood is, so a trunk looks round and fresh cuts show pale wood */
  wood(x, y, v, force) { const s = this.sim, k = s.i(x, y), B = this.bark = this.bark || new Map(); if (!s.ok(x, y) || (!force && s.mat[k] !== M.air && s.mat[k] !== M.leaf && !B.has(k))) return; s.set(x, y, M.log); B.set(k, v); },
  /* from (x0, y0) to (x1, y1), its lower edge; w0, w1: how thick at both ends. force: it broke through whatever was there */
  trunk(x0, y0, x1, y1, w0, w1, force) { for (let x = x0; x <= x1; x++) { const k = (x - x0) / (x1 - x0), b = Math.floor(lerp(y0, y1, k)), t = Math.round(lerp(w0, w1, k)); for (let j = 0; j < t; j++) this.wood(x, b - j, 1 - j / Math.max(1, t - 1), force); } return this; },
  limb(ax, ay, bx, by, w, force) { const n = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))), up = Math.abs(by - ay) > Math.abs(bx - ax); for (let i = 0; i <= n; i++) for (let j = 0; j < w; j++) this.wood(Math.round(lerp(ax, bx, i / n)) + (up ? j : 0), Math.round(lerp(ay, by, i / n)) + (up ? 0 : j), w < 2 ? .5 : j / (w - 1), force); return this; },
  leaves(cx, cy, rx, ry, d) { const s = this.sim; for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const e = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2; if (e < 1 && s.ok(x, y) && s.mat[s.i(x, y)] === M.air && hash2(x, y, 5) < d - e * .3) s.set(x, y, M.leaf); } return this; },
  stump(x, h = 1) { const G = this.G * 4; return this.decor(c => { const X = (x - 5) * 4, H = [9, 14, 11, 17, 12, 8, 13].map(v => v * h | 0); H.forEach((v, i) => { R(c, '#3d2630', X + i * 2 - 1, G - v - 1, 4, v + 1); }); H.forEach((v, i) => { R(c, i < 2 ? '#a0664a' : i < 5 ? '#7d4a37' : '#5c332b', X + i * 2, G - v, 2, v); R(c, C.sand, X + i * 2, G - v, 2, 3); }); R(c, '#5c332b', X - 5, G - 3, 6, 3); R(c, '#5c332b', X + 13, G - 4, 7, 4); R(c, '#7d4a37', X - 3, G - 5, 4, 3); }); },
  /* a whole tree that snapped at its stump (x0) and fell against the corner of a house (x1, the wall ends at row `top`): the trunk leans on it, the crown lies on the roof */
  fallenTree(x0, x1, top = 44) {
    const S = this, g = S.G - 1, end = x1 + 17, k = (g - top) / (x1 - x0), at = (x, d = 0) => Math.round(g - (x - x0) * k + d); S.butt = x0; S.trunk(x0, g, end, g - (end - x0) * k, 7, 2);
    S.limb(x1 + 5, top - 8, x1 + 3, top - 15, 2).limb(x1 + 10, top - 12, x1 + 18, top - 13, 2).limb(x1 + 8, top - 8, x1 + 14, top - 3, 2).limb(x1 + 14, top - 13, x1 + 15, top - 20, 1).limb(x0 + 14, at(x0 + 14, -2), x0 + 12, g, 2).limb(x0 + 13, g - 5, x0 + 15, g - 2, 1).limb(x0 + 6, at(x0 + 6, -7), x0 + 4, at(x0 + 4, -12), 1);
    for (let x = x1 + 11; x < x1 + 14; x++) S.sim.set(x, top, M.air); S.limb(x1 + 12, top - 3, x1 + 11, top + 4, 1).leaves(x1 + 11, top + 4, 4, 3, .8); // one branch went through the roof
    return S.leaves(x1 + 4, top - 12, 7, 5, .95).leaves(x1 + 13, top - 16, 9, 6, 1).leaves(x1 + 20, top - 11, 8, 6, .98).leaves(x1 + 13, top - 6, 10, 5, .95).leaves(x1 + 22, top - 4, 6, 4, .85).leaves(x0 + 13, g - 3, 4, 4, .75).leaves(x0 + 4, at(x0 + 4, -12), 3, 3, .8).stump(x0);
  },
});

/* ---------- animals ---------- */
/* A shy cat in a tree. When you come close it jumps to another branch, always, unless it is eating. A treat on any branch brings it back as soon as you are
   a few steps away. It finds the branches by itself: [x, row, x0, x1] a place near the thin end and how far the branch goes. v.shy: cannot be picked up (Phase3.interact) */
const perchesOf = S => { const s = S.sim, L = []; for (let y = 0; y < S.G; y++) for (let x = 0; x < s.w; x++) { let n = 0; while (x + n < s.w && s.mat[s.i(x + n, y)] === M.branch) n++; if (n > 7) L.push([x, x + n - 1, y]); x += n; } const mid = L.reduce((a, q) => a + (q[0] + q[1]) / 2, 0) / Math.max(1, L.length); return L.map(([a, b, y]) => b - mid > mid - a ? [b - 3, y, a + 2, b] : [a + 3, y, a, b - 2]); };
const catAI = () => { let perches = null, hop = 0, dur = 1, from = null, to = null, nerv = 0; return (g, v, dt) => {
  perches = perches || perchesOf(g.site); const p = g.p; v.scared = Math.max(0, (v.scared || 0) - dt); if (hop > 0) { hop -= dt / dur; const k = 1 - Math.max(0, hop); v.x = lerp(from[0], to[0], k); v.y = lerp(from[1], to[1], k) - Math.sin(k * Math.PI) * 22; v.vx = v.vy = 0; v.moving = true; return; } v.moving = false;
  const jump = (x, y) => { from = [v.x, v.y]; to = [x, y]; dur = clamp(dist(...from, x, y) / 210, .4, .95); hop = 1; nerv = 0; v.flip = x < v.x; }, d = dist(p.x, p.y, v.x, v.y), calm = Save.perk('whisper'); v.shy = !calm; if (calm) { // trusts you, but never climbs down: he only walks along his own branch
    const dx = p.x - v.x, dir = sign(dx); if (v.ground && d < 220 && Math.abs(dx) > 12) { v.flip = dx < 0; if (g.floorAt(v.x + dir * 6, v.y, false)) { v.vx = dir * 46; v.moving = true; } else v.vx = 0; }
    return; }
  if (!v.ground) return; const free = perches.filter(q => g.floorAt(q[0] * 4, q[1] * 4, false)); if (d < (p.crouch ? 24 : 36)) { nerv += dt; v.scared = .3; if (nerv > (p.crouch ? .4 : .25)) { // away from you, to one of the two best places
    const l = free.filter(q => Math.abs(q[1] * 4 - v.y) > 6 || Math.abs(q[0] * 4 - v.x) > 60).sort((a, b) => dist(p.x, p.y, b[0] * 4, b[1] * 4) - dist(p.x, p.y, a[0] * 4, a[1] * 4)); if (!l.length) { v.shy = false; return; } const q = l[rnd.next() < .35 && l.length > 1 ? 1 : 0]; jump(q[0] * 4, q[1] * 4); Sound.play('meow'); v.say = $t('HISSS!'); v.sayT = 1.4; } return; } nerv = Math.max(0, nerv - dt);
  for (const t of g.treats) if (t.down && dist(p.x, p.y, t.x, t.y) > 50) { const q = free.find(z => Math.abs(z[1] * 4 - t.y) < 6 && t.x > z[2] * 4 - 4 && t.x < z[3] * 4 + 8); if (q) { const x = clamp(t.x + (q[0] * 4 > t.x ? 9 : -9), q[2] * 4 + 3, q[3] * 4 + 1); jump(x, q[1] * 4); return; } } // smells a treat on another branch
}; };
/* Runs away as soon as you come near, always faster than you. Cornered, it dashes past you. Crouching you can sneak up on it.
   roam: how many cells it runs to each side. Walls, doors and edges stop it before that */
const panicAI = (roam = 48) => { let x0 = null, x1 = null; return (g, v, dt) => {
  if (x0 === null) { const go = d => { let x = v.x, y = v.y; for (let k = 0; k < roam; k++) { const q = g.stand(x + d * 4, y); if (q === null || g.site.doors.some(z => Math.abs(z.x * 4 + 2 - x - d * 4) < 6 && z.y * 4 > y - 12 && z.y * 4 < y + 6)) break; x += d * 4; y = q; } return x; }; x0 = go(-1); x1 = go(1); }
  const p = g.p, dx = v.x - p.x, d = Math.abs(dx), level = Math.abs(p.y - v.y) < 20; v.moving = false; if (Save.perk('whisper')) { v.flee = false; if (level && d < 170 && d > 13) { v.vx = -sign(dx) * 48; v.flip = v.vx < 0; v.moving = true; } return; }
  if (!v.flee && level && d < (p.crouch ? 12 : 58)) { v.flee = true; v.dash = 0; } if (v.flee && (d > 96 || !level)) v.flee = false; if (!v.flee) return;
  v.dash -= dt; if (v.dash <= 0) v.dir = sign(dx) || 1; if ((v.x < x0 + 10 && v.dir < 0) || (v.x > x1 - 10 && v.dir > 0)) { v.dir *= -1; v.dash = 1; } v.vx = v.dir * Math.max(120, Math.abs(p.vx) * 1.5); v.flip = v.vx < 0; v.moving = true;
}; };
