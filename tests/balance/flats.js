BOT_SITE.flats = function* (g) {
  const V = window.V, W = s => B.wait(s), f = g.site.find('smoke'), v = g.vict, has = id => g.run.load.includes(id);
  const slow = V === 'slow30' ? 6 : V === 'slow60' ? 12 : V === 'slow150' ? 30 : 0, nap = function* () { if (slow) yield* W(slow); };
  const down = function* () { yield* B.stairs(586, 538, 136); yield* B.stairs(538, 586, 184); yield* B.stairs(586, 538, 232); }, up = function* () { yield* B.stairs(538, 586, 184); yield* B.stairs(586, 538, 136); yield* B.stairs(538, 586, 88); };
  if (V === 'idle') { yield* W(290); throw Error('idle done; burning ' + g.sim.burning); }
  yield* B.truck(...['cushion', 'fan', 'scba'].filter(has).slice(0, 3));
  if (has('cushion')) { yield* B.truck('cushion'); yield* B.walk(322); g.p.face = 1; yield* B.deploy('cushion'); for (let n = 0; n < 60 * 9 && !(v[0].safe && v[1].safe); n++) yield; }
  yield* nap(); yield* B.walk(338); yield* B.use(/Open the door/);
  if (has('hose')) { yield* B.truck('hose', 'fan'); yield* B.walk(380); yield* B.fight([380, 410], { max: 40 }); } else { yield* B.truck('fan'); }
  yield* nap(); yield* up(); if (V !== 'novent') { yield* B.walk(592); yield* B.use(/smoke vent/); }
  yield* B.walk(528); yield* B.use(/Open the door/); if (V === 'fanfirst') { yield* B.walk(500); B.hold('left'); yield; yield; B.off(); yield* B.deploy('fan'); yield* B.walk(357, { crouch: !has('scba') }); yield* B.use(/Break the window/); yield* B.walk(540, { crouch: !has('scba') }); } else { if (V !== 'nowindow') { yield* B.walk(357); yield* B.use(/Break the window/); }
  yield* B.walk(500); B.hold('left'); yield; yield; B.off(); yield* B.deploy('fan'); } for (let n = 0; n < 60 * 60 && !f.clear; n++) yield; if (!f.clear) throw Error('flats: smoke stays in the top flat ' + f.flat);
  yield* nap(); yield* B.walk(v[4].x); yield* B.use(/(Carry|Talk to) little Pim/); yield* B.walk(528); yield* down(); yield* B.home3(v[4]); for (let n = 0; n < 60 * 20 && !v[3].safe; n++) yield;
  yield* nap(); yield* B.walk(538); yield* up(); yield* B.walk(490); yield* B.use(/pick up the smoke fan/); yield* B.walk(v[2].x); yield* B.use(/(Carry|Talk to) the caretaker/); yield* down(); yield* B.home3(v[2]);
  if (!has('cushion')) { for (const [i, fl] of [[3, 3], [0, 1], [1, 2]]) { yield* nap(); yield* B.walk(538); yield* B.stairs(538, 586, 184); if (fl >= 2) yield* B.stairs(586, 538, 136); if (fl === 3) yield* B.stairs(538, 586, 88); yield* B.walk(528); if (fl < 3) yield* B.use(/Open the door/, { maybe: 1 }); yield* B.walk(v[i].x + 6); yield* B.use(new RegExp(v[i].name)); yield* B.walk(528); if (fl === 3) yield* B.stairs(586, 538, 136); if (fl >= 2) yield* B.stairs(538, 586, 184); yield* B.stairs(586, 538, 232); yield* B.walk(g.tapeX - 24, { until: () => v[i].safe }); for (let n = 0; n < 60 * 20 && !v[i].safe; n++) yield; if (!v[i].safe) throw Error('not down: ' + v[i].name + ' why ' + v[i].why + ' at ' + (v[i].x | 0) + ',' + (v[i].y | 0)); } }
  yield* B.walk(370); B.hold('right'); yield; yield; B.off(); if (g.hands.includes('fan')) yield* B.deploy('fan'); for (let n = 0; n < 60 * 90 && !g.done; n++) yield;
};
