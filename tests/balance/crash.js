BOT_SITE.crash = function* (g) {
  const V = window.V, W = s => B.wait(s), dr = () => g.vict[0], ot = () => g.vict[1], fl = g.site.find('fuelfire');
  const cones = function* () { yield* B.truck('cones'); yield* B.walk(576); for (let k = 0; k < 4 && g.hands.includes('cones'); k++) { while (!g.p.ground || g.p.inv > 0) yield; if (Math.abs(g.p.x - 576) > 4) yield* B.walk(576); yield* B.deploy('cones'); } };
  const carry = function* (i, re) { const v = g.vict[i]; for (let t = 0; t < 8 && !v.safe; t++) { try { yield* B.walk(v.x, { tol: 6 }); yield* B.use(re); yield* B.walk(g.tapeX - 24, { until: () => v.safe }); for (let n = 0; n < 60; n++) yield; } catch (e) { if (t > 5) throw e; for (let n = 0; n < 60; n++) yield; } } };
  const free = function* () { yield* B.truck('spreader'); yield* B.walk(418); yield* B.use(/Open the wreck/); };
  const fire = function* () { yield* B.truck('foam'); yield* B.walk(440); while (!fl.on) yield; yield* B.fight([440, 455, 420], { tool: 'foam', max: 40, done: () => !!fl.out }); };
  const binder = function* () { yield* B.truck('absorb'); for (let r = 0; r < 10 && g.sim.count(M.oil, true) > 2; r++) { const to = r % 2 ? 350 : 500; for (let n = 0; Math.abs(g.p.x - to) > 5 && n < 900; n++) { B.hold(to > g.p.x ? 'right' : 'left', 'fire'); yield; if (n % 3) { Input.release('right'); Input.release('left'); } yield; } } B.off(); };
  const foamoil = function* () { yield* B.truck('foam'); yield* B.fight([440, 400, 470, 370, 500, 350], { tool: 'foam', max: 60, soft: 1, filter: (i, j, q) => g.sim.mat[q] === M.oil && g.sim.foam[q] < .25, done: () => g.sim.count(M.oil, true) <= 2 && g.sim.burning === 0 }); };
  const slow = V === 'slow30' ? 10 : V === 'slow60' ? 20 : 0;
  if (V === 'drv') { /* naive: straight to the driver, cones when the game asks for them, fuel fire last */ yield* free(); yield* carry(0, /(Carry|Talk to) the driver/); yield* carry(1, /(Carry|Talk to) the other/); yield* cones(); yield* fire(); yield* binder(); return; }
  if (V === 'firelast') { yield* cones(); yield* free(); yield* carry(0, /(Carry|Talk to) the driver/); yield* carry(1, /(Carry|Talk to) the other/); yield* W(35); yield* fire(); yield* binder(); return; }
  if (V === 'nocones') { yield* free(); yield* carry(0, /(Carry|Talk to) the driver/); yield* carry(1, /(Carry|Talk to) the other/); yield* fire(); yield* binder(); yield* W(30); return; }
  if (V === 'radio') { yield* free(); yield* carry(0, /(Carry|Talk to) the driver/); g.callBackup('cones'); yield* carry(1, /(Carry|Talk to) the other/); yield* fire(); yield* binder(); while (!g.stock.includes('cones')) yield; yield* cones(); return; }
  if (V === 'first aid') { }
  if (V === 'idle') { yield* W(280); throw Error('idle done, burning ' + fl.on + ' out ' + fl.out + ' burning ' + g.sim.burning); }
  if (V === 'med1') { yield* cones(); yield* free(); yield* B.truck('medkit'); yield* B.walk(dr().x); yield* B.use(/first aid to the driver/); yield* B.truck(); for (let i = 0; i < 2; i++) { const v = g.vict[i]; yield* B.walk(v.x, { tol: 8 }); yield* B.use(new RegExp(v.name)); yield* B.walk(g.tapeX - 24, { until: () => v.safe }); for (let n = 0; n < 600 && !v.safe; n++) yield; } yield* fire(); yield* binder(); return; }
  yield* cones(); if (slow) yield* W(slow); yield* free(); if (slow) yield* W(slow);
  if (V === 'medkit') { yield* B.truck('medkit'); yield* B.walk(dr().x); yield* B.use(/first aid to the driver/); yield* B.walk(ot().x); yield* B.use(/first aid to the other/); }
  if (V === 'medkit') { for (let i = 0; i < 2; i++) { const v = g.vict[i]; yield* B.walk(v.x, { tol: 8 }); yield* B.use(new RegExp(v.name)); yield* B.walk(g.tapeX - 24, { until: () => v.safe }); for (let n = 0; n < 900 && !v.safe; n++) yield; } yield* fire(); yield* binder(); return; }
  yield* carry(0, /(Carry|Talk to) the driver/); if (slow) yield* W(slow); yield* fire(); yield* carry(1, /(Carry|Talk to) the other/);
  if (V === 'foamonly') yield* foamoil(); else yield* binder();
};
