/* flood: fuse, CO2, valve, pump with hose end outside, carry both while it pumps. window flags via load only */
// a careful player never holds Down next to the top of the cellar stairs (Down there means: go down)
{ const h = Bot.hold; Bot.hold = function (...ks) { const g = Game.scene, p = g && g.p; if (p && p.mode === 'walk' && g.site.flags && p.y < 130 && p.x > 315 && p.x < 415 && (ks.includes('left') || ks.includes('right'))) ks = ks.filter(k => k !== 'down'); return h.apply(this, ks); }; }
Bot.track = g => { if (Bot.tr) return; Bot.tr = 1; const air = {}; let z = 0, told = 0; const f0 = Bot.onFrame; Bot.onFrame = n => { if (Game.scene === g) { for (const v of g.vict) air[v.name] = Math.min(air[v.name] ?? 100, v.air); if ((g.done || n % 600 === 599) ) { const t = `STAT min air ${g.vict.map(v => v.name + ' ' + (air[v.name] | 0)).join(', ')} | shocks ${g.shocks} left ${g.site.basin.left | 0} medkit ${g.uses.medkit} co2 ${g.uses.co2 | 0} treats ${g.uses.treats}`; if (g.done ? !told++ : true) g.objs.push({ ok: true, stick: 1, hidden: 1, hide: () => 1, test: () => 1, text: t }); } } f0 && f0(n); }; };
const down = () => B.stairs(338, 394, 200), up = () => B.stairs(394, 338, 120);
function* radio(g, id) { yield* B.walk(90); yield* B.use(/Radio/); document.querySelector(`[data-call="${id}"]`).click(); yield; document.getElementById('tclose').click(); for (let n = 0; n < 1800 && !g.stock.includes(id); n++) yield; }
function* go(g, x) { for (let t = 0; t < 3; t++) { try { if (g.p.y > 130) { yield* B.walk(394, { max: 15 }); yield* B.stairs(394, 338, 120); } if (g.p.x < 430 && x > 430) yield* B.walk(432, { max: 40 }); if (g.p.x > 430) yield* B.walk(Math.max(x, 432), { crouch: g.sim.smokeAt(g.p.x, g.p.y - 16) > .1 ? 1 : 0, max: 40 }); if (x < 430) yield* B.walk(x, { max: 40 }); return; } catch (e) { if (t === 2) throw e; B.off(); for (let n = 0; n < 120; n++) yield; } } }
/* crouched, back to fresh air when the lungs run low, CO2 refilled on the sheet */
function* putOut(g, tool) { for (let r = 0; r < 30 && g.sim.burning + g.sim.glowing; r++) { if (g.p.lungs < 45) { yield* go(g, 200); while (g.p.lungs < 95) yield; } if (tool === 'co2' && g.uses.co2 < 3) { yield* go(g, 200); yield* B.truck(); yield* B.truck('co2'); } yield* go(g, 520); const gen = B.fight([590, 560, 530, 500, 460], { tool, max: 8, soft: 1, lap: 2 }); for (let n = 0; n < 600; n++) { if (g.p.lungs < 40) break; if (g.fainting > 0) { while (g.fainting > 0) yield; break; } if (gen.next().done) break; yield; } B.off(); } }
BOT_SITE.flood = function* (g) {
  Bot.track(g); const [s, c] = g.vict, has = id => g.stock.includes(id) || g.hands.includes(id), f = g.site.basin;
  if (has('co2')) yield* B.truck('co2');
  yield* B.walk(280); yield* B.use(/Open the door/); if (has('co2')) yield* putOut(g, 'co2');
  yield* go(g, 584); yield* B.use(/main fuse/);
  if (has('co2')) yield* putOut(g, 'co2');
  else if (has('hose') || !Save.data.up.noradio) { if (!has('hose')) yield* radio(g, 'hose'); yield* B.truck('hose'); yield* putOut(g, 'hose'); yield* go(g, 150); if (g.hands.includes('hose')) { yield* B.truck(); } }
  if (!has('pump')) yield* radio(g, 'pump'); yield* B.truck(...(has('co2') ? ['pump', 'co2'] : ['pump']).slice(0, 1));
  yield* down(); const N = Save.data.up.noradio; if (N !== 2) { yield* B.walk(522); yield* B.use(/valve/); } yield* B.walk(440); while (!g.p.ground) yield; yield* B.deploy('pump'); yield* up(); yield* B.walk(292);
  if (N === 1 || N === 2) { for (let i = 0; i < 60 * 200; i++) yield; throw Error(`no hose: left ${f.left | 0} of 312 (${Math.round(f.left / 3.6)}%), student air ${g.vict[0].air | 0}, student y ${g.vict[0].y | 0}`); }
  if (!g.stock.includes('hose')) { for (let i = 0; i < 300; i++) yield; yield* radio(g, 'hose'); }
  if (N === 3) { yield* B.truck('hose'); yield* B.walk(300); yield* down(); yield* B.hook('pump'); const l0 = f.left, t0 = g.t; for (let i = 0; i < 60 * 60; i++) yield; throw Error(`truck-to-pump: left ${l0 | 0} -> ${f.left | 0} after ${g.t - t0 | 0}s, tank ${g.tank | 0}, hands ${g.hands}`); }
  B.dry = 1; yield* B.truck('hose'); B.dry = 0; yield* B.walk(300); yield* down(); yield* B.hook('pump'); yield* up(); yield* B.walk(250);
  for (let i = 0; i < 20; i++) yield; yield* B.use(/lay the end/); if (g.hands.includes('hose')) throw Error('end not laid: ' + UI.promptKey);
  /* student, then Peanut (stands on the shelf), jump over the rubble */
  yield* down(); const across = function* (x) { for (let n = 0; n < 900 && Math.abs(g.p.x - x) > 4; n++) { const d = x - g.p.x; B.hold(d > 0 ? 'right' : 'left'); const rx = d > 0 ? 448 : 472; if (g.p.ground && Math.abs(g.p.x - rx) < 9) Input.tap('jump'); yield; } B.off(); if (Math.abs(g.p.x - x) > 6) throw Error(`cannot cross to ${x}, at ${g.p.x | 0},${g.p.y | 0} carry ${!!g.carry} water ${g.site.basin.left | 0}`); };
  for (let n = 0; n < 900 && !(Math.abs(g.p.x - s.x) < 14 && Math.abs(g.p.y - s.y) < 14); n++) { B.hold(s.x > g.p.x ? 'right' : 'left'); if (g.p.ground && n % 20 === 0) Input.tap('jump'); yield; } B.off(); yield* B.use(/(Carry|Talk to) the student/); yield* across(394); yield* up(); yield* B.home3(s);
  yield* down(); yield* B.walk(434); for (let n = 0; n < 900 && (g.p.y > c.y + 6 || g.p.x < 486); n++) { B.hold('right'); if (n % 16 === 0) Input.tap('jump'); yield; } B.off(); yield* B.walk(c.x - 6); yield* B.use(/Pick up Peanut/);
  yield* across(394); yield* up(); yield* B.home3(c);
  if (g.sim.burning + g.sim.glowing) { const t = has('co2') ? 'co2' : 'hose'; yield* B.truck(t); yield* putOut(g, t); }
  for (let n = 0; n < 60 * 120 && !g.done; n++) yield;
};
