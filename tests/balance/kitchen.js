/* KP: flow 0..2, medkit: revive a passed-out Ansel first (needs medkit on the sheet) */
var KP = window.KP || { flow: 1, sprint: 0 };
BOT_SITE.kitchen = function* (g) {
  const v = g.vict[0], have = id => g.stock.includes(id) || g.hands.includes(id);
  const lit = m => { let n = 0; for (let k = 0; k < g.sim.mat.length; k++) if (g.sim.mat[k] === m && g.sim.burn[k] > 0) n++; return n; };
  const gr = (i, j) => i > 131 && i < 142 && j > 47 && j < 56 && lit(M.grease) > 0;
  const water = have('hose'), pan = have('blanket') ? 'blanket' : have('foam') ? 'foam' : null, med = have('medkit');
  const take = function* (...ids) { yield* B.truck(...ids.filter(have)); if (g.hands.includes('hose') && water) { g.setFlow(KP.flow); } };
  if (have('hydrant')) { yield* B.truck(...(water ? ['hydrant', 'hose'] : ['hydrant'])); yield* B.walk(208); yield* B.hydrant(); }
  yield* take(...(water ? ['hose'] : []), pan || 'hose');
  yield* B.walk(280); yield* B.use(/Open the door/);
  const fight = function* (xs, max, lap) { if (!water || !g.hands.includes('hose')) return; g.setFlow(KP.flow); try { yield* B.fight(xs, { avoid: gr, max, soft: 1, lap: lap ?? 1, crouch: true, done: () => g.p.hp < 40 || g.p.lungs < 25 || g.faints > fm || (g.sim.burning + g.sim.glowing - lit(M.grease) <= 0) }); } catch (e) { if (!/faint|walk/.test(e.message)) throw e; for (let n = 0; n < 120; n++) yield; } fm = g.faints; };
  let fm = 0; const air = function* () { if (g.p.lungs >= 30) return; yield* B.walk(250, { crouch: 1 }); for (let n = 0; n < 900 && g.p.lungs < 95; n++) yield; };
  const heal = function* () { if (g.p.hp >= 45) return; yield* B.walk(250); for (let n = 0; n < 900 && g.p.hp < 70; n++) yield; };
  /* walk like a careful player: when it gets hot, step back and spray from there */
  const go = function* (x, o = {}) { for (let t = 0; t < 7 && Math.abs(g.p.x - x) > 6; t++) { yield* B.walk(x, { crouch: 1, until: () => g.heat > 90 || g.p.lungs < 15 }); if (Math.abs(g.p.x - x) <= 6 || g.p.lungs < 15) break; if (!water || !g.hands.includes('hose')) { yield* B.walk(x, { crouch: 1, ...o }); break; } yield* B.walk(g.p.x + (x > g.p.x ? -36 : 36), { crouch: 1 }); yield* B.sel('hose'); const t0 = g.t; try { yield* B.fight([g.p.x], { avoid: gr, max: 8, soft: 1, lap: 1, crouch: true, done: () => g.t - t0 > 2.5 }); } catch (e) { if (!/faint|walk/.test(e.message)) throw e; for (let n = 0; n < 120; n++) yield; } } };
  const doPan = function* () {
    if (!lit(M.grease) || !pan) return;
    if (pan === 'blanket') { for (let k = 0; k < 2 && lit(M.grease) && g.uses.blanket > 0 && g.hands.includes('blanket'); k++) { yield* go(520 + k * 8); yield* B.sel('blanket'); Input.mouse.moved = false; if (g.plan('blanket').ok) yield* B.deploy('blanket'); for (let n = 0; n < 30; n++) yield; } }
    else { try { yield* B.fight([505, 490, 520], { tool: 'foam', max: 15, soft: 1, done: () => !lit(M.grease) || g.p.hp < 30 }); } catch (e) { if (!/faint|walk/.test(e.message)) throw e; for (let n = 0; n < 120; n++) yield; } }
  };
  if (KP.firefirst) { for (let r = 0; r < 14 && g.sim.burning > 0; r++) { yield* heal(); yield* air(); yield* go(500); yield* doPan(); yield* fight([425, 470, 500, 520, 390, 560, 340, 600], 12); if (g.sim.burning < 3) break; } }
  if (!KP.sprint && !KP.firefirst) { yield* fight([400, 430], 7); yield* fight([470, 500], 6); yield* heal(); }
  yield* doPan();
  for (let a = 0; a < 14 && !v.safe; a++) {
    yield* heal(); yield* air(); if (a) { yield* fight([425, 480, 520, 390, 560], 8); yield* doPan(); }
    if (g.p.hp < 40 || g.p.lungs < 25) continue;
    yield* go(v.x - 6); if (Math.abs(g.p.x - v.x) > 14) continue;
    if (v.ko && med && have('medkit')) { if (!g.hands.includes('medkit')) { yield* take('hose', 'medkit'); continue; } yield* B.sel('medkit'); yield* B.use(/first aid/, { maybe: 1 }); yield* B.busy(); }
    if (!v.trail) yield* B.use(/(Talk to|Carry) Ansel/, { maybe: 1 });
    if (v.held) { yield* B.walk(g.tapeX - 24, { until: () => v.safe || !v.held }); for (let n = 0; n < 60; n++) yield; continue; }
    if (!v.trail) continue;
    yield* B.walk(g.tapeX - 24); for (let n = 0; n < 60 * 5 && !v.safe && !v.why && !v.ko; n++) yield;
  }
  if (!v.safe) throw Error('not delivered: why ' + v.why + ' ko ' + v.ko);
  for (let r = 0; r < 14 && !g.done; r++) { yield* heal(); yield* air(); yield* take('hose', ...(lit(M.grease) && pan ? [pan] : [])); yield* doPan(); yield* fight([425, 470, 500, 520, 390, 560, 340, 250, 180, 600], 30); for (let n = 0; n < 150 && !g.done && !g.sim.burning; n++) yield; }
  if (!g.done) { const l = {}; for (let k = 0; k < g.sim.mat.length; k++) if (g.sim.burn[k] > 0 || g.sim.glow[k] > 0) { const q = (g.sim.burn[k] > 0 ? "burn " : "glow ") + MATS[g.sim.mat[k]].n + " @" + (k % g.sim.w >> 3 << 3) + "," + (k / g.sim.w >> 3 << 3); l[q] = (l[q] || 0) + 1; } throw Error("left " + JSON.stringify(l) + " blanket " + g.uses.blanket + " hands " + g.hands); }
};
