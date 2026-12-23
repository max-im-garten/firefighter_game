/* Tank or pump, whatever is on the truck. window.SLOW: seconds to wait before fetching the hikers, window.START: seconds to wait before doing anything */
BOT_SITE.hill = function* (g) { if (window.START) yield* B.wait(window.START); const has = id => g.stock.includes(id) || g.hands.includes(id);
  if (has('hose')) { yield* B.truck(...(has('pump') ? ['hose', 'pump'] : ['hose'])); yield* B.walk(220); if (has('pump')) yield* B.deploy('pump'); yield* B.fight([270, 330, 400, 470, 540, 560], { max: 100, soft: 1 }); }
  if (window.SLOW) yield* B.wait(window.SLOW); yield* B.truck(); for (const v of g.vict) { yield* B.walk(v.x - 6, { max: 40 }); yield* B.use(new RegExp(v.name)); yield* B.home3(v); } if (g.sim.burning && has('hose')) { yield* B.truck('hose'); yield* B.fight([270, 400, 540]); } };
