/* storm strategies. CFG: plan 'fire'|'rescue', flow 0|1|2, ladder 0|1, radio 0|1, saw 0|1 */
window.TRACE = [];
BOT_SITE.storm = function* (g) {
  const C = window.CFG || {}, plan = C.plan || 'fire', p = g.p, has = id => g.stock.includes(id) || g.hands.includes(id), [J, W] = g.vict, T = s => TRACE.push(`[bot] ${g.t.toFixed(0)}s ${s} burn ${g.sim.burning} glow ${g.sim.glowing} tank ${g.tank | 0} hp ${p.hp | 0} lungs ${p.lungs|0}`);
  const up = () => p.y < 200;
  const go = function* (fl, x) { if (fl === 1 && !up()) yield* B.stairs(434, 490, 184); if (fl === 0 && up()) yield* B.stairs(490, 434, 232); yield* B.walk(x, { max: 20, tol: 4 }); };
  const sawTo = function* (dir, x) { yield* B.sel('saw'); for (let n = 0; (dir > 0 ? p.x < x : p.x > x) && n < 60 * 20; n++) { B.hold(dir > 0 ? 'right' : 'left', 'fire'); yield; } B.off(); if (dir > 0 ? p.x < x - 1 : p.x > x + 1) throw Error('saw: blocked at ' + (p.x | 0) + ',' + (p.y|0) + ' going to ' + x); };
  const openDoor = function* () { yield* B.use(/Open the door/, { maybe: 1 }); };
  const window_ = function* () { const d = g.site.doors.find(q => q.window); if (d && !d.broken) { if (Math.abs(p.x - 386) > 4) yield* B.walk(386); yield* B.use(/window/); } };
  const fight = function* (posts, secs, ok) {
    yield* B.sel('hose'); let i = 0, idle = 0, a = null; const end = g.t + secs, fl = C.flow ?? 1; while (g.flow !== fl) { Input.tap('flow'); yield; yield; }
    for (let n = 0; g.t < end; n++) {
      if (ok ? ok() : g.sim.burning + g.sim.glowing === 0) { B.off(); return true; }
      if (g.tank < 2 && !g.endless) { B.off(); return false; }
      if (n % 7 === 0) { B.only = (x, y) => g.sim.burn[g.sim.i(x, y)] > 0; a = B.aim(); B.only = null; if (a === null) a = B.aim(); }
      if (a !== null) { idle = 0; const crouch = g.inSmoke; B.hold(...(crouch && !up() ? ['down'] : [])); const hx = p.x + (Math.cos(a) >= 0 ? 1 : -1) * (p.crouch ? 11 : 8), hy = p.y - (p.crouch ? 5 : 11); Input.mouse.x = hx + Math.cos(a) * 80 - g.cam; Input.mouse.y = hy + Math.sin(a) * 80; Input.mouse.down = g.hoseOn || (!Input.mouse.down && g.tank > 2); Input.mouse.moved = true; if (g.heat > 90) Input.press(Math.cos(a) > 0 ? 'left' : 'right'); yield; }
      else { B.off(); if (++idle > 8) { idle = 0; i = (i + 1) % posts.length; yield* go(...posts[i]); yield* B.sel('hose'); } yield; }
    }
    B.off(); return false;
  };
  yield* B.walk(252); yield* B.use(/power line/); T('power off');
  const waffle = function* () {
    if (C.ladder !== 0 && has('ladder')) { yield* B.truck('ladder'); yield* B.walk(338); p.face = 1; yield* B.deploy('ladder'); yield* B.walk(345); yield* B.climb('up', 180); yield* B.off_('right'); yield* B.walk(W.x - 5); yield* B.use(/Pick up Waffle/); yield* B.walk(345, { until: () => p.mode === 'climb' }); yield* B.climb('down', 232); }
    else { /* from inside: upstairs window onto the porch roof */ yield* go(1, 402); yield* window_(); yield* hop(W.x + 5); yield* B.use(/Pick up Waffle/); }
    yield* B.home3(W); T('Waffle safe');
  };
  const jonas = function* () {
    yield* go(1, 488);
    if (g.hands.includes('saw')) yield* sawTo(1, J.x - 12);
    yield* B.walk(J.x - 6); yield* B.use(/(Carry|Talk to) Jonas/); T('got Jonas'); yield* go(0, g.tapeX - 24); yield* B.home3(J); T('Jonas safe');
  };
  const hop = function* (tx) { for (let n = 0; Math.abs(p.x - tx) > 4 && n < 900; n++) { B.hold(tx > p.x ? 'right' : 'left'); if (p.ground && n % 14 === 0) Input.tap('jump'); yield; } B.off(); for (let n = 0; n < 40 && !p.ground; n++) yield; T('hop to ' + tx + ' ended ' + (p.x|0) + ',' + (p.y|0)); };
  const cutDoor = function* () { if (g.hands.includes('saw')) { if (p.x < 340) yield* B.walk(340); yield* sawTo(1, 386); yield* openDoor(); } else { /* over the fallen tree onto the porch, in through the window */ yield* B.walk(330); yield* hop(372); for (let n = 0; p.y > 182 && n < 600; n++) { B.off(); if (p.ground && n % 20 === 0) Input.tap('jump'); yield; } if (!W.safe) { yield* B.use(/Pick up Waffle/); yield* B.home3(W); T('Waffle safe'); yield* B.walk(330); yield* hop(372); for (let n = 0; p.y > 182 && n < 600; n++) { B.off(); if (p.ground && n % 20 === 0) Input.tap('jump'); yield; } } yield* window_(); yield* hop(420); yield* go(0, 430); } };
  const POSTS = [[0, 430], [0, 470], [0, 520], [0, 560], [1, 488], [1, 450], [1, 420], [0, 340], [0, 300]];
  const radio = function* () { if (!has('hose')) { g.callBackup('hose'); for (let n = 0; n < 60 * 30 && !g.stock.includes('hose'); n++) yield; T('hose arrived'); } };
  if (plan === 'fire') {
    if (!has('hose')) yield* radio();
    const kit = has('saw') ? ['saw', 'hose'] : ['hose'];
    yield* B.truck(...kit); T('equipped'); yield* cutDoor(); T('inside');
    yield* go(0, 470);
    yield* fight([[0, 470], [0, 520], [0, 430], [0, 560], [1,488]], C.first || 25, () => g.sim.burning === 0 && g.sim.glowing < (C.leave ?? 1)); T('fire fought');
    yield* jonas();
    yield* waffle();
    if (g.sim.burning + g.sim.glowing) { yield* B.truck('hose'); yield* fight(POSTS, 90); T('second fight'); }
  } else if (plan === 'wait') {
    /* rescue with what is there, never a drop of water, then wait */
    if (has('saw')) yield* B.truck('saw'); if (C.ladder !== 0 && has('ladder')) yield* waffle(); if (has('saw')) yield* B.truck('saw'); yield* cutDoor(); if (!W.safe) yield* waffle(); yield* jonas(); T('both rescued, waiting'); for (let n = 0; n < 60 * 380 && !g.done; n++) yield; return;
  } else if (plan === 'co2') {
    yield* B.truck('saw', 'co2'); yield* cutDoor(); yield* go(0, 540); T('at fire'); yield* B.sel('co2');
    for (let n = 0; n < 60 * 25 && g.uses.co2 > 0 && g.sim.burning; n++) { if (n % 7 === 0) var a = B.aim(); if (a !== null) { const hx = p.x + (Math.cos(a) >= 0 ? 1 : -1) * 8, hy = p.y - 11; Input.mouse.x = hx + Math.cos(a) * 80 - g.cam; Input.mouse.y = hy + Math.sin(a) * 80; Input.mouse.down = Input.mouse.moved = true; } else { Input.mouse.down = false; B.hold(p.x < 560 ? 'right' : 'left'); } yield; B.hold(); }
    B.off(); T('co2 empty or out, co2 left ' + (g.uses.co2 | 0)); return;
  } else if (plan === 'jonas') {
    if (!has('hose')) yield* radio();
    yield* B.truck('saw', 'hose'); yield* cutDoor(); yield* go(1, 488); yield* sawTo(1, 560); T('trunk cut'); yield* go(1, 488); yield* fight([[1,488],[0,470],[0,520],[0,430]], 30, () => g.sim.burning === 0 && g.sim.glowing < 1); T('fire fought'); yield* go(1, 488); yield* sawTo(1, J.x - 12); yield* B.walk(J.x - 6); yield* B.use(/(Carry|Talk to) Jonas/); yield* go(0, g.tapeX - 24); yield* B.home3(J); T('Jonas safe'); yield* waffle(); yield* go(0, 300); yield* B.truck('hose'); yield* fight(POSTS, 90);
  } else {
    if (has('saw')) yield* B.truck('saw');
    if (C.ladder !== 0 && has('ladder')) yield* waffle(); 
    if (has('saw')) { yield* B.truck(...(has('hose') ? ['saw', 'hose'] : ['saw'])); }
    yield* cutDoor();
    if (!W.safe) yield* waffle();
    yield* jonas(); T('both rescued');
    if (!has('hose') && !g.hands.includes('hose')) yield* radio();
    yield* go(0, 300); yield* B.truck('hose'); yield* fight(POSTS, 100); T('fight done');
  }
  for (let k = 0; k < 8 && !g.done; k++) { if (g.sim.burning + g.sim.glowing === 0) { yield* B.wait(1); continue; } if (g.tank < 5) { yield* B.wait(8); } yield* go(0, 300); yield* B.truck('hose'); yield* fight(POSTS, 25); }
  T('end'); for (let n = 0; n < 60 * 5 && !g.done; n++) yield;
};
/* proposal checks (this page only, never the repo) */
if ((window.CFG || {}).gap || (window.CFG || {}).crit) { const orig = SITES.storm; SITES.storm = () => { const S = orig(), C = window.CFG; if (C.gap) for (let y = 43; y < 46; y++) for (let x = 127; x < 139; x++) if (S.sim.mat[S.sim.i(x, y)] === M.log) S.sim.set(x, y, M.air); if (C.crit) S.critical = C.crit; return S; }; }
