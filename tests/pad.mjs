// Controller test: a pretend controller walks through the menus, a drive and a training level.
// Run: node tests/pad.mjs   (add a folder to save pictures there)
import { createRequire } from 'module'; import { fileURLToPath } from 'url'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright'), dir = path.dirname(fileURLToPath(import.meta.url)), out = process.argv[2];
const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1280, height: 720 } }); let bad = 0; page.on('pageerror', e => { bad++; console.log('ERROR', e.stack); });
await page.goto('file://' + path.join(dir, '../index.html'));
const ok = (v, s) => { const y = v === true; console.log(y ? 'ok  ' : 'FAIL', s, y ? '' : v); if (!y) bad++; }, shot = n => out && page.screenshot({ path: `${out}/pad-${n}.png` });
await page.evaluate(() => {
  Game.manual = true; UI.wipe = f => { Game.paused = false; f(); }; Save.data = Save.fresh(); window.gp = { id: 'Xbox Wireless Controller (STANDARD GAMEPAD)', index: 0, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), vibrationActuator: { playEffect: () => { window.buzz = (window.buzz || 0) + 1; return Promise.resolve(); } } };
  navigator.getGamepads = () => [null, window.gp]; const btn = (i, v) => { gp.buttons[i].pressed = v; gp.buttons[i].value = v ? 1 : 0; };
  window.go = n => { while (n--) { Pad.poll(1 / 60); UI.frame(1 / 60); if (!Game.paused) Game.tick(1 / 60); } Game.render(); };
  window.hold = (i, n) => { btn(i, true); go(n); btn(i, false); go(2); }; window.tap = i => hold(i, 3); window.axis = (i, v, n) => { gp.axes[i] = v; go(n); };
  window.aim = (x, y, n) => { gp.axes[2] = x; gp.axes[3] = y; go(n); }; window.level = id => { Game.setScene(new Phase3(Training.run(TRAINING.findIndex(t => t.id === id)))); go(2); return Game.scene; };
});
const ev = f => page.evaluate(f);
/* menus */
ok(await ev(() => { go(5); return !Pad.on; }), 'a controller lying around changes nothing');
ok(await ev(() => { hold(15, 3); return Pad.on && document.activeElement.id === 'topt'; }), 'the D-pad moves the focus on the title screen'); await shot('title');
ok(await ev(() => { if (document.activeElement.id !== 'topt') return false; tap(0); return !!document.getElementById('oback') && /Xbox/.test(document.getElementById('panel').textContent); }), 'A opens the options, which name the controller'); await shot('options');
ok(await ev(() => { const r = document.querySelector('#panel input[type=range]'); if (!r) return false; const n = 40; for (let i = 0; i < n && document.activeElement !== r; i++) tap(i < 12 ? 12 : 13); if (document.activeElement !== r) return false; const v = r.value; tap(+v > .5 ? 14 : 15); return r.value !== v; }), 'left and right move a slider');
ok(await ev(() => { tap(1); return !!document.getElementById('tplay') && !document.getElementById('oback'); }), 'B goes back');
ok(await ev(() => { Save.data.named = true; Game.setScene(new Hub()); go(3); const on = () => document.querySelector('.tabs .on').dataset.tab, a = on(); tap(5); const c = on(); tap(4); return a !== c && on() === a; }), 'LB and RB change the tab in the station'); await shot('hub');
/* on site */
ok(await ev(() => { level('hose'); const t = document.getElementById('panel').textContent; return /hold X \(or aim with the right stick and hold RT\)/i.test(t) && !/mouse|press E/.test(t); }), 'the briefing names the buttons'); await shot('brief');
ok(await ev(() => { document.getElementById('trGo').focus(); gp.buttons[0].pressed = true; go(12); const g = Game.scene, j = g.p.mode === 'walk' && g.p.ground; gp.buttons[0].pressed = false; go(3); return !document.getElementById('trGo') && j; }), 'A starts the level and does not jump by accident');
ok(await ev(() => { const g = Game.scene, q = g.sheet[0]; axis(0, q.x > g.p.x ? 1 : -1, 1); for (let i = 0; i < 300 && Math.abs(g.p.x - q.x) > 5; i++) go(1); axis(0, 0, 10); const l = document.querySelector('#prompt kbd'); if (!l || l.textContent !== 'Y') return false; tap(3); go(90); return g.hands.includes('hose'); }), 'left stick walks, Y picks up, the label says Y');
ok(await ev(() => { const g = Game.scene; axis(0, -1, 1); for (let i = 0; i < 300 && g.p.x > 103; i++) go(1); axis(0, 0, 10); if (g.hoseFrom) return false; tap(3); go(5); return g.hoseFrom === g.truckDev; }), 'Y connects the hose to the truck');
ok(await ev(() => { const g = Game.scene, a = g.flow; tap(1); return g.flow !== a; }), 'B changes the water strength');
ok(await ev(() => { const g = Game.scene; aim(.6, -.8, 5); const t = g.p.tilt; aim(.1, -.2, 1); aim(0, 0, 30); return t < -.6 && Math.abs(g.p.tilt - t) < .05; }), 'the right stick aims and the nozzle stays there');
ok(await ev(() => { const g = Game.scene, n = g.drops.length; gp.buttons[7].value = 1; go(20); const m = g.drops.length; gp.buttons[7].value = 0; go(180); const k = g.drops.length; gp.buttons[2].pressed = true; go(20); const x = g.drops.length; gp.buttons[2].pressed = false; go(180); return n === 0 && m > 3 && k === 0 && x > 3 && g.drops.length === 0 || [n, m, k, x, g.drops.length].join(); }), 'RT and X both spray, and stop when you let go');
ok(await ev(() => { const g = Game.scene; g.hands = ['hose', 'axe', 'foam'].slice(0, g.maxHands); g.cur = 0; tap(5); const a = g.cur; tap(4); const c = g.cur; tap(4); return a === 1 && c === 0 && g.cur === g.hands.length - 1; }), 'RB and LB switch tools in both directions'); await shot('site');
ok(await ev(() => { tap(9); const a = Game.paused && !!document.getElementById('pc') && /left stick/i.test(document.getElementById('panel').textContent); go(5); tap(9); return a && !Game.paused; }), 'Menu pauses and goes on'); 
ok(await ev(() => { const g = level('blanket'); document.getElementById('trGo').click(); go(3); g.hands = ['blanket']; g.p.x = 326; g.p.face = 1; aim(.9, -.3, 4); const q = g.plan('blanket'); aim(0, 0, 5); const r = g.plan('blanket'), n = 0; tap(2); go(90); return !q.why && Math.abs(q.x - r.x) < 2 && q.x > 340 && g.site.objectives[1].ok === true && g.cloths.length === 1 || [q.why, q.x, r.x, q.y, n, g.sim.burning, g.cloths.length, g.p.x, g.hands].join('|'); }), 'the right stick moves the preview, X drops the blanket'); await shot('blanket');
ok(await ev(() => { window.buzz = 0; Game.bump(4); return window.buzz === 1; }), 'the controller shakes with the picture');
ok(await ev(() => { dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD' })); return !Pad.on && key('fire') === 'F'; }), 'a key press changes back to the keyboard');
ok(await ev(() => { gp.id = 'DualSense Wireless Controller (Vendor: 054c)'; tap(12); const a = key('fire') === '□' && key('swap') === 'R1'; gp.id = 'Pro Controller (Vendor: 057e)'; go(2); return a && key('use') === 'X'; }), 'PlayStation and Nintendo controllers get their own names');
ok(await ev(() => { window.gp = null; go(3); return !Pad.on && Game.paused; }), 'the game pauses when the controller is lost');
ok(await ev(() => { navigator.getGamepads = () => { throw new DOMException('no', 'SecurityError'); }; go(3); return /does not allow/.test(Pad.status()); }), 'a page that forbids controllers does no harm');
await b.close(); console.log(bad ? `${bad} problems` : 'all ok'); process.exit(bad ? 1 : 0);
