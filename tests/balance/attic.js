/* AP: flow, first: 'elsa' | 'fire' */
var AP = window.AP || { flow: 1, first: 'elsa' };
BOT_SITE.attic = function* (g) {
  const [e, c] = g.vict, r1 = 46 * 4, r2 = 34 * 4, have = id => g.stock.includes(id) || g.hands.includes(id) || g.worn[id];
  const water = have('hose'), lad = have('ladder'), take = function* (...ids) { yield* B.truck(...ids.filter(have)); };
  const note = s => (window.NOTES = window.NOTES || []).push(Math.round(g.t) + 's ' + s);
  if (have('scba')) yield* take('scba', ...g.hands);
  if (have('hydrant')) { yield* take(...(water ? ['hydrant', 'hose'] : ['hydrant'])); yield* B.walk(216); yield* B.hydrant(); }
  let fm = 0;
  const down = function* () { if (Math.abs(g.p.y - r2) < 8) { yield* B.walk(534); yield* B.climb('down', r1); } };
  const fight = function* (xs, max) { if (!water || !g.hands.includes('hose')) return; g.setFlow(AP.flow); try { yield* B.fight(xs, { max, soft: 1, lap: 1, crouch: !g.worn.scba, done: () => g.p.hp < 35 || g.p.lungs < 25 || g.faints > fm || g.sim.burning + g.sim.glowing === 0 }); } catch (err) { if (!/faint|walk|climb/.test(err.message)) throw err; for (let n = 0; n < 120; n++) yield; } };
  const heal = function* () { if (g.p.hp >= 40 && (g.p.lungs >= 30) && (!g.worn.scba || g.air > 15)) return; yield* down(); if (g.p.y < 230) yield* toGround(); yield* B.walk(130); for (let n = 0; n < 1500 && (g.p.hp < 65 || g.p.lungs < 95 || (g.worn.scba && g.air < g.airMax * .8)); n++) yield; };
  /* from the ground to the first floor: the ladder at the window, else the stairs */
  let ladderUp = false;
  const up = function* () {
    if (g.p.y < 230) return;
    if (lad && !ladderUp) { if (!g.hands.includes('ladder')) yield* take('ladder', ...(g.hands.includes('hose') ? ['hose'] : have('axe') ? ['axe'] : [])); yield* B.walk(301, { tol: 1 }); g.p.face = 1; yield* B.deploy('ladder'); ladderUp = true; note('ladder up, parts ' + g.placed[0].seg.parts); }
    if (lad) { yield* B.walk(311); yield* B.climb('up', r1); const w = g.site.doors[1]; if (!w.broken) yield* B.use(/(Break|Smash) the window/); yield* B.off_('right'); }
    else { if (!g.site.doors[0].open && !g.site.doors[0].broken) { yield* B.walk(312); yield* B.use(/Open the door/); } yield* B.stairs(418, 474, r1); }
  };
  const toGround = function* () { yield* down(); if (g.p.y > 230) return; if (lad) { yield* B.walk(311, { until: () => g.p.mode === 'climb' }); yield* B.climb('down', 232); } else { yield* B.stairs(474, 418, 232); } };
  const elsa = function* () {
    for (let a = 0; a < 5 && !e.safe; a++) {
      yield* heal(); yield* up(); yield* B.walk(e.x - 8);
      if (!e.trail) yield* B.use(/(Talk to|Carry) Grandma/, { maybe: 1 }); note('at Elsa, air ' + Math.round(e.air) + (e.held ? ' carried' : ' follows ' + !!e.trail));
      if (!e.trail && !e.held) continue;
      yield* toGround(); yield* B.walk(g.tapeX - 24, { until: () => e.safe }); for (let n = 0; n < 60 * 6 && !e.safe && !e.why && !e.ko; n++) yield; if (!e.safe) note('Elsa stopped: ' + e.why + (e.ko ? ' ko' : '') + ' at ' + (e.x | 0) + ',' + (e.y | 0));
    }
  };
  const attic = function* () { if (Math.abs(g.p.y - r2) < 8) return; yield* up(); yield* B.walk(534); yield* B.climb('up', r2); if (g.p.mode === 'climb') yield* B.off_('left'); };
  const captain = function* () {
    for (let a = 0; a < 5 && !c.safe; a++) {
      yield* heal(); if (c.held) { } else { yield* up(); yield* fight([g.p.x, 440, 470], 6); yield* attic(); yield* B.walk(c.x + 6); yield* B.use(/Pick up Captain/, { maybe: 1 }); note('at Captain, air ' + Math.round(c.air) + ' held ' + !!c.held); }
      if (!c.held) continue; yield* toGround(); yield* B.walk(g.tapeX - 24, { until: () => c.safe }); for (let n = 0; n < 60; n++) yield;
    }
  };
  const firefight = function* (rounds) {
    for (let r = 0; r < rounds && !g.done; r++) {
      yield* heal(); if (g.p.y > 230 && g.hands.includes('ladder')) { } yield* take('hose', ...(have('axe') ? ['axe'] : [])); fm = g.faints; yield* up(); yield* B.sel('hose');
      yield* fight([360, 400, 440, 470, 520], 20); if (g.sim.burning + g.sim.glowing) { yield* attic(); yield* fight([520, 480, 430, 390, 360], 20); yield* down(); }
      for (let n = 0; n < 120 && !g.done && !g.sim.burning; n++) yield;
    }
  };
  if (AP.first === 'fire') { yield* take('ladder', 'hose'); yield* up(); yield* take('hose'); yield* up(); yield* B.sel('hose'); yield* fight([360, 400, 440, 470], 14); yield* attic(); yield* fight([520, 480, 430, 390], 14); yield* down(); yield* toGround(); yield* take(...(have('axe') ? ['axe'] : [])); yield* elsa(); }
  else { yield* take(...(lad ? ['ladder'] : []), ...(have('axe') ? ['axe'] : [])); yield* elsa(); }
  note('Elsa done ' + e.safe);
  yield* toGround(); yield* take('hose'); yield* captain(); note('Captain done ' + c.safe);
  yield* firefight(12);
  if (!g.done) { const l = {}; for (let k = 0; k < g.sim.mat.length; k++) if (g.sim.burn[k] > 0 || g.sim.glow[k] > 0) { const q = (g.sim.burn[k] > 0 ? "burn " : "glow ") + MATS[g.sim.mat[k]].n + " @" + (k % g.sim.w >> 3 << 3) + "," + (k / g.sim.w >> 3 << 3); l[q] = (l[q] || 0) + 1; } throw Error("left " + JSON.stringify(l) + ' safe ' + e.safe + c.safe); }
};
