/* barn: pump at the pond (if loaded), knock the fire down, fetch the animals (sneak crouched, or treats), finish the fire.
   up=order:1 animals first, up=treat:1 use treats instead of sneaking, up=nofire:1 nobody fights the fire */
Bot.track = g => { const air = {}; let told = 0, low = 999; const lowT = () => low = Math.min(low, g.tank); const f0 = Bot.onFrame; Bot.onFrame = n => { if (Game.scene === g) { lowT(); for (const v of g.vict) air[v.name] = Math.min(air[v.name] ?? 100, v.air); if (g.done || n % 900 === 899) { if (g.done ? !told++ : true) g.objs.push({ ok: true, stick: 1, hidden: 1, hide: () => 1, test: () => 1, text: `STAT t${g.t | 0} min air ${g.vict.map(v => v.name.split(' ')[0] + ' ' + (air[v.name] | 0)).join(', ')} | treats left ${g.uses.treats} hp ${g.p.hp | 0} faints ${g.faints} animals out ${g.vict.filter(v => v.safe).length} min tank ${low | 0}` }); } } f0 && f0(n); }; };
const LOFT = 184, inLoft = g => g.p.y < 200;
function* floorUp(g) { yield* B.walk(522, { max: 40 }); yield* B.climb('up', LOFT); if (g.p.mode === 'climb') yield* B.off_('right'); }
function* floorDown(g) { yield* B.walk(521, { max: 20 }); yield* B.climb('down', 232); }
function* safeFaint(g, gen, secs) { for (let n = 0; n < secs * 60; n++) { if (g.fainting > 0) { while (g.fainting > 0) yield; return 'faint'; } if (g.p.lungs < 40 || g.p.hp < 30) return 'low'; let r; try { r = gen.next(); } catch (e) { B.off(); return 'err'; } if (r.done) return r.value; yield; } B.off(); return 'time'; }
function* breathe(g) { B.off(); if (inLoft(g)) yield* floorDown(g); yield* B.walk(340, { max: 30 }); for (let n = 0; n < 1800 && (g.p.lungs < 90 || g.p.hp < 40); n++) yield; }
function* spray(g, total) {
  const t0 = g.t; let lvl = 0, miss = 0; while (g.t - t0 < total && g.sim.burning + g.sim.glowing && !g.done) {
    if (g.p.lungs < 45 || g.p.hp < 30) yield* breathe(g);
    if (!g.endless && g.tank < 10 && !g.done) { B.off(); for (let i = 0; i < 300; i++) yield; continue; }
    if (lvl && !inLoft(g)) yield* floorUp(g); if (!lvl && inLoft(g)) yield* floorDown(g);
    const gen = B.fight(lvl ? [545, 575, 610, 645, 670] : [400, 450, 500, 560, 610, 650], { max: 12, soft: 1, lap: 1, crouch: 1 }); const r = yield* safeFaint(g, gen, 13); B.off(); if (r !== 'low') lvl ^= 1;
  }
}
/* crouched up to the animal: it only panics when you are closer than 12 px, E works from 18 px */
function* fetch_(g, v) {
  const treat = Save.data.up.treat; for (let n = 0; n < 60 * 45; n++) {
    if (g.fainting > 0) { while (g.fainting > 0) yield; }
    if (v.safe) return; if (g.p.lungs < 35) { yield* breathe(g); continue; }
    if (v.y < g.p.y - 30 && g.p.mode !== 'climb' && !inLoft(g)) { yield* floorUp(g); continue; } if (v.y > g.p.y + 30 && inLoft(g)) { yield* floorDown(g); continue; }
    if (/Pick up|on a leash/.test(UI.promptKey) && UI.promptKey.includes(v.name)) { B.off(); Input.tap('use'); yield; yield; if (g.carry === v || v.trail) return; continue; }
    const d = v.x - g.p.x;
    if (treat && g.hands.includes('treats') && !v.eat && !g.treats.length && g.uses.treats > 0 && Math.abs(d) < 110 && Math.abs(v.y - g.p.y) < 12) { B.off(); g.p.face = Math.sign(d); yield* B.sel('treats'); Input.press('fire'); yield; Input.release('fire'); for (let k = 0; k < 240 && !v.eat; k++) yield; continue; }
    if (v.flee && !v.eat && Math.abs(v.y - g.p.y) < 20) { B.hold(); for (let k = 0; k < 180 && v.flee; k++) { B.hold(v.x > g.p.x ? 'left' : 'right'); yield; if (Math.abs(g.p.x - v.x) > 100 || Math.abs(g.p.vx) < 3 && k > 30) break; } B.off(); for (let k = 0; k < 20; k++) yield; }
    const k = Math.abs(d) > 15 || (Math.abs(v.y - g.p.y) > 12 && Math.abs(d) > 4) ? [d > 0 ? 'right' : 'left'] : []; if (!v.eat && Math.abs(d) < 110 && !(inLoft(g) && Math.abs(g.p.x - 521) < 10)) k.push('down'); B.hold(...k); if (n % 24 === 23 && g.p.ground && Math.abs(g.p.vx) < 8) Input.tap('jump'); yield;
  } throw Error(`cannot catch ${v.name}: at ${v.x | 0},${v.y | 0} you ${g.p.x | 0},${g.p.y | 0}`);
}
function* rescue(g, v) { for (let t = 0; t < 4 && !v.safe; t++) { yield* fetch_(g, v); if (v.safe) break; if (inLoft(g)) yield* floorDown(g); yield* B.walk(g.tapeX - 24, { until: () => v.safe || !(g.carry || v.trail), max: 40 }); B.off(); for (let i = 0; i < (v.trail ? 300 : 20) && !v.safe; i++) yield; } if (!v.safe) throw Error('not delivered ' + v.name); }
BOT_SITE.barn = function* (g) {
  Bot.track(g); const has = id => g.stock.includes(id) || g.hands.includes(id), O = Save.data.up; if (!has('hose') && !O.nofire) { yield* B.walk(90); yield* B.use(/Radio/); document.querySelector('[data-call="hose"]').click(); yield; document.getElementById('tclose').click(); }
  const hose = has('hose') || !O.nofire, pump = has('pump');
  const water = function* () { if (!hose) return; for (let n = 0; n < 1800 && !has('hose'); n++) yield; if (pump) { yield* B.truck('pump'); yield* B.walk(266); while (!g.p.ground) yield; yield* B.deploy('pump'); B.dry = 1; yield* B.truck('hose'); B.dry = 0; yield* B.hook('pump'); } else yield* B.truck('hose'); };
  const animals = function* () { if (O.treat && has('treats')) yield* B.truck(...(hose ? ['hose', 'treats'] : ['treats'])); const [a, b, d] = g.vict; for (const v of O.first === 1 ? [a, b, d] : [d, a, b]) yield* rescue(g, v); };
  if (O.order) { yield* animals(); yield* water(); } else if (!g.stock.includes('hose')) { yield* animals(); yield* water(); } else { yield* water(); if (hose && !O.nofire) { yield* spray(g, O.spray === undefined ? 12 : O.spray); if (inLoft(g)) yield* floorDown(g); } yield* animals(); }
  if (hose && !O.nofire) { if (!g.hands.includes('hose')) yield* water(); yield* spray(g, 150); }
  for (let n = 0; n < 60 * 150 && !g.done; n++) yield;
};
