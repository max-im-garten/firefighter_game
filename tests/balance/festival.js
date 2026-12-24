/* CFG: order 'fire'|'rescue'|'power'|'stage', flow 0..2, hyd 0|1, gadget 'foam'|'monitor' */
window.TRACE = [];
BOT_SITE.festival = function* (g) {
  const C = window.CFG || {}, p = g.p, [M_, K, F] = g.vict, order = C.order || 'fire', has = id => g.stock.includes(id) || g.hands.includes(id) || !!g.worn[id], T = s => TRACE.push(`[bot] ${g.t.toFixed(0)}s ${s} burn ${g.sim.burning} glow ${g.sim.glowing} kept ${g.keepPct()} tank ${g.tank | 0} hp ${p.hp | 0} lungs ${p.lungs | 0} at ${p.x | 0},${p.y | 0}`);
  const hyd = C.hyd !== 0 && has('hydrant');
  if (has('scba')) { yield* B.truck('scba'); }
  if (hyd) { yield* B.truck('hydrant'); yield* B.walk(328); yield* B.use(/Set up the hydrant/); B.dry = true; yield* B.truck('hose'); B.dry = false; yield* B.walk(328); yield* B.use(/Connect the hose/); }
  else yield* B.truck('hose');
  T('water ready');
  const reach = hyd ? 980 : 668;
  if (C.gadget === 'foam' && has('foam')) { yield* B.truck(...(g.hands.includes('hose') ? ['hose', 'foam'] : ['foam'])); yield* B.walk(400); yield* B.sel('foam'); let a = null; for (let n = 0; n < 60 * 24 && g.uses.foam > 0; n++) { if (n % 7 === 0) a = B.aim(); if (a !== null) { const hx = p.x + (Math.cos(a) >= 0 ? 1 : -1) * 8, hy = p.y - 11; Input.mouse.x = hx + Math.cos(a) * 80 - g.cam; Input.mouse.y = hy + Math.sin(a) * 80; Input.mouse.down = Input.mouse.moved = true; yield; } else { Input.mouse.down = false; B.hold(p.x < 700 ? 'right' : 'left'); yield; B.hold(); } } B.off(); T('foam empty'); if (p.x > 200) yield* B.walk(200); yield* B.truck('hose'); }
  let mon = null;
  if (C.gadget === 'monitor' && has('monitor')) { const keep = g.hands.slice(); yield* B.truck('monitor'); yield* B.walk(420); p.face = 1; yield* B.deploy('monitor'); if (g.aimAt) { yield; yield; Input.tap('use'); yield; yield; } mon = g.placed.find(z => z.kind === 'monitor'); B.dry = true; yield* B.truck('hose'); B.dry = false; yield* B.walk(mon.x, { tol: 3 }); yield* B.use(/Connect the hose/); yield* B.walk(hyd ? 328 : 14, { tol: 4 }); yield* B.use(/Connect the hose/); T('monitor fed');
    for (let k = 0; k < 14 && g.sim.burning > 30; k++) { yield* B.cannon(); yield* B.wait(1.5); } T('monitor done'); if (!g.hands.includes('hose')) yield* B.truck('hose'); if (hyd && !g.hoseFrom) { yield* B.walk(328); yield* B.use(/Connect the hose/); } }
  const fight = function* (secs, ok, posts = [360, 440, 520, 600, 660, 760, 830]) {
    yield* B.sel('hose'); const fl = C.flow ?? (hyd ? 2 : 1); while (g.flow !== fl) { Input.tap('flow'); yield; yield; }
    let i = 0, idle = 0, a = null; const end = g.t + secs; posts = posts.filter(x => x < reach); posts.sort((a, b) => Math.abs(a - p.x) - Math.abs(b - p.x));
    while (g.t < end && !g.done) {
      if (ok && ok()) break; if (g.sim.burning + g.sim.glowing === 0) { B.off(); yield; continue; } if (g.tank < 2 && !g.endless) { B.off(); yield; continue; }
      if ((idle % 7) === 0) { B.only = (x, y) => g.sim.burn[g.sim.i(x, y)] > 0; a = B.aim(); B.only = null; if (a === null) a = B.aim(); }
      idle++;
      if (a !== null) { const low = g.inSmoke && !g.worn.scba; B.hold(...(low ? ['down'] : [])); const hx = p.x + (Math.cos(a) >= 0 ? 1 : -1) * (p.crouch ? 11 : 8), hy = p.y - (p.crouch ? 5 : 11); Input.mouse.x = hx + Math.cos(a) * 80 - g.cam; Input.mouse.y = hy + Math.sin(a) * 80; Input.mouse.down = g.hoseOn || (!Input.mouse.down && (g.endless || g.tank > 2)); Input.mouse.moved = true; if (g.heat > 90) Input.press(Math.cos(a) > 0 ? 'left' : 'right'); yield; if (idle % 7 === 0) continue; }
      else { B.off(); i = (i + 1) % posts.length; yield* B.walk(posts[i], { tol: 6, until: () => idle++ % 12 === 0 && (a = B.aim()) !== null }); idle = 0; yield; }
    }
    B.off();
  };
  const carry = function* (v, name) { yield* B.walk(v.x - 6); yield* B.use(new RegExp('(Carry|Talk to) ' + name)); yield* B.home3(v); T(name + ' safe'); };
  /* a hose from the truck ends at 674: lay its end down before going further */
  const drop = function* () { if (hyd || !g.hands.includes('hose')) return; B.dry = true; yield* B.truck(); B.dry = false; };
  const refit = function* () { if (!g.hands.includes('hose')) { if (p.x > g.sheetEnd()) {} yield* B.truck('hose'); } };
  const tower = function* () { yield* B.walk(882); yield* B.climb('up', 152); if (p.mode === 'climb') yield* B.off_('left'); yield* B.walk(854); yield* B.climb('up', 80); if (p.mode === 'climb') yield* B.off_('right'); yield* B.walk(866); yield* B.use(/festival power/); T('power off'); yield* B.walk(F.x - 6); yield* B.use(/(Carry|Talk to) Fritz/); yield* B.walk(854); yield* B.climb('down', 152); yield* B.walk(882); yield* B.climb('down', 232); yield* B.walk(g.tapeX - 24, { max: 40 }); for (let k = 0; k < 6 && !F.safe; k++) { /* he does not pass a fire: put it out, then he comes */ for (let n = 0; n < 60 * 8 && !F.safe && !F.why; n++) yield; if (!F.safe) { yield* refit(); yield* fight(20, () => F.safe || g.sim.burning < 1); yield* B.walk(g.tapeX - 24, { max: 40 }); } } if (!F.safe) throw Error('Fritz is left behind: ' + F.why); T('Fritz safe'); };
  if (order === 'fire') { yield* fight(C.first || 30, () => g.sim.burning < 12); T('first knockdown'); yield* drop(); yield* tower(); yield* carry(M_, 'the mayor'); yield* carry(K, 'Mia'); }
  if (order === 'split') { yield* fight(C.first || 14, () => g.sim.burning < 40); T('first knockdown'); yield* drop(); yield* carry(M_, 'the mayor'); yield* carry(K, 'Mia'); if (!g.hands.includes('hose')) yield* refit(); yield* fight(20, () => g.sim.burning < 8); T('second knockdown'); yield* drop(); yield* tower(); }
  if (order === 'rescue') { yield* drop(); yield* carry(M_, 'the mayor'); yield* carry(K, 'Mia'); yield* tower(); }
  if (order === 'power') { yield* drop(); yield* tower(); yield* refit(); yield* fight(25, () => g.sim.burning < 10); yield* drop(); yield* carry(M_, 'the mayor'); yield* carry(K, 'Mia'); }
  if (!g.done) { yield* refit(); T('mop up'); yield* fight(200); }
  T('end');
};
/* proposal checks (this page only, never the repo) */
if ((window.CFG || {}).spread || (window.CFG || {}).crit) { const orig = SITES.festival; SITES.festival = () => { const S = orig(), C = window.CFG; if (C.spread) S.sim.spread = C.spread; if (C.crit) S.critical = C.crit; return S; }; }
