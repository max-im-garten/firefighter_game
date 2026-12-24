BOT_SITE.lab = function* (g) {
  const V = window.V, W = s => B.wait(s), f = g.site.flags, v = g.vict[0], has = id => g.run.load.includes(id);
  const slow = V === 'slow30' ? 10 : V === 'slow60' ? 20 : 0;
  const open = function* () { yield* B.walk(312); yield* B.use(/Open the door/); };
  const shut = function* () { yield* B.walk(478); yield* B.use(/leaking barrel/); };
  const fritz = function* () { for (let t = 0; t < 4 && !v.safe; t++) { yield* B.walk(v.x - 6, { max: 30 }); yield* B.use(/Fritz/); yield* B.walk(g.tapeX - 24, { until: () => v.safe }); for (let n = 0; n < 600 && !v.safe; n++) yield; } };
  const binder = function* () { yield* B.truck('absorb'); for (let r = 0; r < 14 && g.objs[1].tx; r++) { const to = r % 2 ? 380 : 580; for (let n = 0; Math.abs(g.p.x - to) > 5 && n < 1200; n++) { B.hold(to > g.p.x ? 'right' : 'left', 'fire'); yield; Input.release('right'); Input.release('left'); yield; yield; } } B.off(); };
  const spray = function* (tool) { yield* B.truck(tool); yield* B.fight([460, 500, 420, 540, 380, 580], { tool, max: 90, soft: 1, filter: (i, j, q) => g.sim.mat[q] === M.chem && g.sim.foam[q] < .25, done: () => f.n === 0 }); };
  const flames = function* () { if (g.sim.burning && has('foam')) { yield* B.truck('foam'); yield* B.walk(480); yield* B.fight([500, 530], { tool: 'foam' }); } };
  if (V === 'idle') { yield* W(285); throw Error('idle done: spots ' + g.site.sim.count(M.chem, true) + ' short ' + f.short + ' burning ' + g.sim.burning); }
  if (V === 'crouch' || V === 'crouchsuit') { if (V === 'crouchsuit') yield* B.truck('hazmat'); yield* open(); yield* B.walk(478, { crouch: 1 }); yield* B.use(/leaking barrel/); yield* B.walk(v.x - 6, { crouch: 1 }); for (let n = 0; n < 60 * 4; n++) { B.hold('down'); yield; } B.off(); throw Error('crouched; lungs ' + (g.p.lungs | 0)); }
  const gear = has('hazmat') ? ['hazmat'] : [];
  if (gear.length) yield* B.truck(...gear);
  if (slow) yield* W(slow);
  yield* open(); if (slow) yield* W(slow);
  if (V === 'fritzfirst') { yield* fritz(); yield* shut(); } else if (V === 'noshut') { yield* fritz(); } else { yield* shut(); yield* fritz(); }
  if (slow) yield* W(slow);
  if (V === 'water') { yield* spray('hose'); }
  if (has('foam') && (V === 'foamonly' || !has('absorb'))) yield* spray('foam'); else if (has('absorb')) yield* binder();
  for (let n = 0; n < 200 && !g.done; n++) yield; yield* flames();
};
