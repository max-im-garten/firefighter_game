'use strict';
/* Controller. It triggers the same actions as the keyboard, moves through the menus and changes the button names in all texts.
   Buttons go by their place on the standard layout: 0 bottom, 1 right, 2 left, 3 top, 4/5 shoulder, 6/7 trigger, 8 view, 9 start, 12-15 D-pad. */
const KEYS = {
  keyboard: { use: 'E', fire: 'F', swap: 'Q', flow: 'R', lights: 'F', siren: 'E' },
  xbox: { use: 'Y', fire: 'X', flow: 'B', jump: 'A', swap: 'RB', back: 'LB', trigger: 'RT', lights: 'X', siren: 'Y', horn: 'A' },
  playstation: { use: '△', fire: '□', flow: '○', jump: '✕', swap: 'R1', back: 'L1', trigger: 'R2', lights: '□', siren: '△', horn: '✕' },
  nintendo: { use: 'X', fire: 'Y', flow: 'A', jump: 'B', swap: 'R', back: 'L', trigger: 'ZR', lights: 'Y', siren: 'X', horn: 'B' },
};
const PADMAP = {
  site: { 0: 'jump', 1: 'flow', 2: 'fire', 3: 'use', 4: 'swapBack', 5: 'swap', 7: 'fire', 12: 'up', 13: 'down', 14: 'left', 15: 'right' },
  drive: { 0: 'horn', 2: 'lights', 3: 'siren', 12: 'up', 13: 'down', 14: 'left', 15: 'right' },
};
/* name of the key or button for an action, on the device in use */
const key = a => a === 'horn' && !Pad.on ? $t('Space') : KEYS[Pad.on ? Pad.kind : 'keyboard'][a] || '';
/* button names by place, and the place of each action: for the small button pictures */
const BTN = { xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT'], playstation: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2'], nintendo: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR'] };
const PLACEOF = { jump: 0, flow: 1, fire: 2, use: 3, back: 4, swap: 5, trigger: 7, lights: 2, siren: 3, horn: 0 };
const btnPic = (i, cls = '') => `<kbd class="pb b${i} ${cls}">${BTN[Pad.kind][i]}</kbd>`;
const keyPic = (a, cls = '') => Pad.on && a in PLACEOF ? btnPic(PLACEOF[a], cls) : `<kbd class="${cls}">${key(a)}</kbd>`;
/* one of three texts: keyboard and mouse, touch, controller */
const byDevice = (keys, touch, pad) => Pad.on ? pad : Input.touch ? touch : keys;

const Pad = {
  on: false, kind: 'xbox', stick: { x: 0, y: 0 }, aim: null, off: null, blocked: false, found: '', was: {}, eat: {}, acts: new Set(), navT: 0, navD: '', last: null, gp: null, seen: {}, useT: -1e9,
  /* Buttons and sticks in the standard order. Some browsers pass on the raw order of the device. Then nobody says which axis is a stick and which is a trigger,
     but they rest differently: a stick in the middle (0), a trigger at -1. So watch where each axis rests and take the order that fits best */
  sony: id => /(^|[^0-9a-f])0?54c([^0-9a-f]|$)|playstation|dualsense|dualshock|^wireless controller/i.test(id),
  read(g, st) {
    const out = this.auto(g, st), c = Save.data && (Save.data.opt.pads || {})[g.id]; if (!c) return out;
    const V = this.axes(g), ax = q => clamp(((V[q.a] || 0) - q.rest) / (q.peak - q.rest), -1, 1); for (let i = 0; i < 10; i++) { const q = c[i]; if (q) out.b[i] = 'a' in q ? Math.max(0, ax(q)) : this.press(g, q.b); } // the order you showed the game yourself
    if (c.x) out.a[2] = ax(c.x); if (c.y) out.a[3] = ax(c.y); return out;
  },
  /* all moving parts: the axes, and from 100 on the buttons with their value from -1 to 1. A stick can hide in the values of the trigger buttons */
  axes(g) { const a = [...g.axes]; g.buttons.forEach((q, i) => { a[100 + i] = this.press(g, i) * 2 - 1; }); return a; },
  press(g, i) { const q = g.buttons[i]; return q ? Math.max(q.value || 0, q.pressed && !(q.value > 0) ? 1 : 0) : 0; },
  auto(g, st) {
    const b = i => this.press(g, i), std = g.mapping === 'standard' || g.mapping === undefined || g.axes.length < 6, sony = !std && this.sony(g.id), out = { b: [], a: [] };
    const v = !std ? i => g.axes[i] || 0 : i => i < 2 ? g.axes[i] || 0 : i === 2 || i === 5 ? b(i === 2 ? 6 : 7) * 2 - 1 : g.axes[i < 5 ? i - 1 : i] || 0; // a wrong "standard" list swaps the right stick and the triggers: watch them in the same way
    const E = st.rest = st.rest || {}; for (let i = 2; i < 8; i++) { const e = E[i] = E[i] || { mid: 0, low: 0, neg: false, moved: false }, x = v(i); if (x < -.5) e.neg = true; if (Math.abs(x) > .3) e.moved = true; if (x < -.95) e.low++; else if (Math.abs(x) < .2 ? x !== 0 || e.moved : x > .3 && !e.neg) e.mid++; }
    const raw = sony && !/linux/i.test(navigator.userAgent), score = o => o[0].concat(o[1]).reduce((n, i, k) => n + (E[i].mid - E[i].low) * (k < 2 ? 1 : -1), 0), all = [[[3, 4], [2, 5]], [[2, 5], [3, 4]], [[2, 3], [4, 5]], [[4, 5], [2, 3]]]; if (raw) all.unshift(all.splice(1, 1)[0]); /* sticks, triggers; the likely order first */
    let lay = all[0], top = score(lay) + 8; for (const o of all) if (score(o) > top) { top = score(o); lay = o; } const pull = i => E[i].low > 3 && E[i].low > E[i].mid ? (v(i) + 1) / 2 : 0;
    if (std) { for (let i = 0; i < 17; i++) out.b[i] = b(i); if (lay !== all[0]) { out.b[6] = Math.max(pull(lay[1][0]), pull(7)); out.b[7] = Math.max(pull(lay[1][1]), pull(6)); } /* Xbox over Bluetooth, Firefox on Linux: the triggers are axes 6 (right) and 7 (left) */ out.a = [v(0), v(1), v(lay[0][0]), v(lay[0][1])]; return out; }
    if (b(2) > .5 || b(5) > .5) st.gaps = false; const gaps = st.gaps !== false && !sony && lay !== all[0] && g.buttons.length >= 15 && /45e|xbox/i.test(g.id); // Xbox over Bluetooth leaves out some numbers
    const map = raw ? [1, 2, 0, 3, 4, 5, 6, 7, 8, 9, 10, 11] : sony ? [0, 1, 3, 2, 4, 5, 6, 7, 8, 9, 11, 12] : gaps ? [0, 1, 3, 4, 6, 7, -1, -1, 10, 11, 13, 14] : [0, 1, 2, 3, 4, 5, -1, -1, 6, 7, 9, 10];
    for (let i = 0; i < 17; i++) out.b[i] = map[i] >= 0 ? b(map[i]) : 0; out.b[6] = Math.max(out.b[6], pull(lay[1][0])); out.b[7] = Math.max(out.b[7], pull(lay[1][1])); out.a = [v(0), v(1), v(lay[0][0]), v(lay[0][1])];
    if (g.axes.length > 9) { const k = v(9) <= 1.01 && v(9) !== 0 ? Math.round((v(9) + 1) * 3.5) : -1; out.b[12] = +[7, 0, 1].includes(k); out.b[15] = +[1, 2, 3].includes(k); out.b[13] = +[3, 4, 5].includes(k); out.b[14] = +[5, 6, 7].includes(k); }
    else { out.b[14] = +(v(6) < -.5); out.b[15] = +(v(6) > .5); out.b[12] = +(v(7) < -.5); out.b[13] = +(v(7) > .5); } return out;
  },
  /* Setting up a controller by hand: the game asks for one button after the other and remembers what arrives */
  setup() {
    if (!this.gp) return; const n = BTN[this.kind], B = i => ({ button: n[i] });
    this.learn = { index: this.gp.index, id: this.gp.id, n: 0, cfg: {}, base: null, list: [['x', $t('Push the right stick to the right and let go')], ['y', $t('Push the right stick down and let go')], [7, $t('Pull the right trigger ({button}) all the way and let go', B(7))], [0, $t('Press the lower button ({button})', B(0))], [1, $t('Press the right button ({button})', B(1))], [2, $t('Press the left button ({button})', B(2))], [3, $t('Press the upper button ({button})', B(3))], [4, $t('Press the left shoulder button ({button})', B(4))], [5, $t('Press the right shoulder button ({button})', B(5))], [8, $t('Press the small button on the left')], [9, $t('Press the small button on the right')]] };
    this.release(); const e = document.createElement('div'); e.id = 'learn'; e.innerHTML = `<div class="card px"><h2>${$t('Set up the controller')}</h2><p id="lt"></p><p class="note" id="ln"></p><p class="note" id="lraw"></p><div class="row end"><button class="btn plain" id="lskip">${$t('Skip')}</button><button class="btn plain" id="lstd">${$t('Automatic setup')}</button><button class="btn red" id="lno">${$t('Cancel')}</button></div></div>`; $('app').append(e);
    $('lskip').onclick = () => this.learnt(null); $('lno').onclick = () => this.setupEnd(); $('lstd').onclick = () => { if (Save.data.opt.pads) delete Save.data.opt.pads[this.learn.id]; Save.store(); this.setupEnd(); }; this.learnText();
  },
  learnText(s = '') { const L = this.learn; $('lt').textContent = L.list[L.n][1]; $('ln').textContent = s || $t('Step {n} of {all}', { n: L.n + 1, all: L.list.length }); },
  setupEnd() { if (this.learn) delete this.seen[this.learn.index + this.learn.id]; this.learn = null; if ($('learn')) $('learn').remove(); },
  learnt(q) { const L = this.learn; if (q) { L.cfg[L.list[L.n][0]] = q; Sound.play('ok'); } L.base = null; if (++L.n < L.list.length) { this.learnText(); return; } const o = Save.data.opt; o.pads = { ...o.pads, [L.id]: L.cfg }; Save.store(); this.setupEnd(); },
  learnStep() {
    const L = this.learn; let g; try { g = navigator.getGamepads()[L.index] || [...navigator.getGamepads()].find(q => q && q.index === L.index); } catch (e) { /* gone */ } if (!g || !g.connected) { this.setupEnd(); return; }
    const A = this.axes(g), what = L.list[L.n][0], stick = what === 'x' || what === 'y', taken = (k, i) => Object.values(L.cfg).some(q => q[k] === i); L.still = L.old && A.every((x, i) => Math.abs(x - L.old[i]) < .03) ? L.still + 1 : 0; L.old = A;
    $('lraw').textContent = [g.id, g.mapping || 'raw', g.axes.map(x => x.toFixed(2)).join(' '), g.buttons.map((q, i) => this.press(g, i) > .02 ? i + ': ' + this.press(g, i).toFixed(2) : '').filter(x => x).join(', ')].join(' | '); // what really arrives
    if (!L.base) { if (L.still > 8) { L.base = A; L.lo = A.slice(); L.hi = A.slice(); L.pick = -1; } return; } // begin when nothing moves any more
    const dn = i => A[100 + i] > .5 && L.base[100 + i] < -.6; // a button that was up
    if (!stick) { if (L.pick < 0) L.pick = g.buttons.findIndex((q, i) => dn(i)); else if (!dn(L.pick)) { const i = L.pick; if (taken('b', i)) { L.base = null; this.learnText($t('You have used that button already.')); } else this.learnt({ b: i }); return; } if (L.pick >= 0) return; }
    if (!stick && what !== 7) return; let best = -1, span = 0; A.forEach((x, i) => { L.lo[i] = Math.min(L.lo[i], x); L.hi[i] = Math.max(L.hi[i], x); if (i > 1 && L.hi[i] <= 1.01 && !taken('a', i) && !(stick && i > 99 && Math.abs(x) > .3) && L.hi[i] - L.lo[i] > span) { span = L.hi[i] - L.lo[i]; best = i; } }); if (best < 0 || L.still < 8) return;
    const r = A[best], peak = r - L.lo[best] > L.hi[best] - r ? L.lo[best] : L.hi[best]; if (Math.abs(r) < .3 ? Math.abs(peak - r) > .6 : !stick && r < -.9 && peak - r > 1.4) this.learnt({ a: best, rest: r, peak });
  },
  /* The device you used last. A button counts only after it was seen up, a stick only after it was seen in the middle: a worn or strange device cannot spray all the time */
  get() {
    let l; try { l = [...navigator.getGamepads()].filter(g => g && g.connected); this.blocked = false; } catch (e) { this.blocked = true; return null; } // some pages do not allow controllers
    let best = null; this.used = false; for (const g of l) {
      const id = g.index + g.id, st = this.seen[id] = this.seen[id] || { up: {}, down: {}, mid: {} }, r = this.read(g, st), q = { g, index: g.index, id: g.id, b: [], a: r.a }; let fresh = false, used = false;
      for (let i = 0; i < 17; i++) { const d = r.b[i] > (st.down[i] ? .35 : .55); if (!d && st.down[i] && !st.up[i]) fresh = true; if (!d) st.up[i] = true; else if (st.up[i]) { used = true; if (!st.down[i]) fresh = true; } st.down[i] = d; q.b[i] = d && !!st.up[i]; }
      for (const k of [0, 2]) { const m = Math.hypot(r.a[k], r.a[k + 1]); if (m < .3) st.mid[k] = true; else if (!st.mid[k]) q.a[k] = q.a[k + 1] = 0; else if (m > .4) { used = true; if (!st.far) fresh = true; } } st.far = Math.max(Math.hypot(q.a[0], q.a[1]), Math.hypot(q.a[2], q.a[3])) > .4;
      if (fresh) { best = q; this.used = true; } else if (!best || (!this.used && this.gp && this.gp.index === g.index)) { best = q; this.used = false; q.used = used; } if (best === q && used) this.used = true;
    } return best;
  },
  setOn(on) {
    if (this.on === on) return; this.on = on; if (on) { Input.clear(); Input.touch = false; Input.mouse.live = Input.mouse.moved = false; } else { this.release(); this.aim = this.off = null; for (const e of document.querySelectorAll('.ph')) e.remove(); }
    $('app').classList.toggle('pad', on); $('app').dataset.pad = this.kind; UI.device();
  },
  release() { for (const a of this.acts) Input.release(a); this.acts.clear(); this.stick.x = this.stick.y = 0; },
  dead(x, y) { const l = Math.hypot(x, y), k = clamp((l - .2) / .7, 0, 1); return l < .2 ? [0, 0] : [x / l * k, y / l * k]; }, // small movements of a worn stick do nothing
  poll(dt) {
    if (this.learn) { this.learnStep(); return; }
    const g = this.gp = this.get(); if (!g) { if (this.found) { this.found = ''; if (this.on) { this.setOn(false); if (UI.mode && !Game.paused) UI.pause(); } } return; }
    if (this.found !== g.id) { this.found = g.id; this.kind = this.sony(g.id) ? 'playstation' : /(^|[^0-9a-f])0?57e([^0-9a-f]|$)|nintendo|joy-con|pro controller/i.test(g.id) ? 'nintendo' : 'xbox'; $('app').dataset.pad = this.kind; if (this.on) { for (const e of document.querySelectorAll('.ph')) e.remove(); UI.device(); } }
    const down = i => g.b[i], [x, y] = this.dead(g.a[0], g.a[1]), [ax, ay] = this.dead(g.a[2], g.a[3]), hit = {};
    for (let i = 0; i < 17; i++) { const d = down(i); hit[i] = d && !this.was[i]; if (!d) this.eat[i] = false; this.was[i] = d; } if (this.used) { this.useT = performance.now(); this.setOn(true); Sound.init(); } if (!this.on) return; Input.mouse.down = false;
    if (UI.dlg || !$('panel').hidden) { this.release(); this.aim = null; for (const i in this.was) if (this.was[i]) this.eat[i] = true; this.menu(dt, hit, x, y, ay, down); return; }
    if (hit[9] && UI.mode) { this.eat[9] = true; this.release(); UI.pause(); return; } if (hit[8] && UI.mode) UI.togglePhone(); if (!UI.mode || Game.paused) { this.release(); return; }
    this.stick.x = x; this.stick.y = y; this.aim = Math.hypot(ax, ay) > .5 ? { x: ax, y: ay } : null; const map = PADMAP[UI.mode === 'p2' ? 'drive' : 'site'], now = new Set(); for (const i in map) if (this.was[i] && !this.eat[i]) now.add(map[i]);
    for (const i in map) if (hit[i] && now.has(map[i])) { Input.held[map[i]] = false; Input.press(map[i]); } for (const a of now) if (!this.acts.has(a) && !Input.held[a]) Input.press(a); for (const a of this.acts) if (!now.has(a)) Input.release(a); this.acts = now; // the right stick counts only when pushed far, so it does not spoil your aim when it snaps back
  },
  /* menus: stick or D-pad moves, bottom button chooses, right button goes back, shoulder buttons change the tab */
  menu(dt, hit, x, y, scroll, down) {
    if ($('padT')) { $('oPad').hidden = false; const l = BTN[this.kind].concat('', '', '', '', '↑', '↓', '←', '→').filter((n, i) => n && this.was[i]), [rx, ry] = this.dead(this.gp.a[2], this.gp.a[3]); if (rx || ry) l.push($t('right stick {arrow}', { arrow: '→↘↓↙←↖↑↗'[Math.round(Math.atan2(ry, rx) / Math.PI * 4 + 8) % 8] })); const t = this.status() + (l.length ? ' ' + $t('Pressed: {buttons}', { buttons: l.join(' ') }) : ''); if ($('padT').textContent !== t) $('padT').textContent = t; }
    if (UI.dlg) { this.hint($('dn'), 0); this.hint($('ds'), 1); if (hit[0] || hit[3]) UI.dlg(); else if (hit[1] && $('ds')) $('ds').click(); return; }
    const p = $('panel'), list = [...p.querySelectorAll('button, input, select')].filter(e => !e.disabled && e.offsetWidth); if (!list.length) return; if (hit[9] && Game.paused && UI.mode && $('pc')) { UI.pause(); return; }
    const mid = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r]; }, sig = p.className + list.length; let cur = document.activeElement;
    if (!list.includes(cur)) { cur = null; if (this.last && this.last.sig === sig) { let bd = 1e9; for (const e of list) { const m = mid(e), d = dist(m[0], m[1], this.last.x, this.last.y); if (d < bd) { bd = d; cur = e; } } } cur = cur || p.querySelector('.btn.red:not(:disabled)') || list[0]; cur.focus({ preventScroll: true }); }
    if (scroll) p.firstChild.scrollTop += scroll * 500 * dt; const tabs = [...p.querySelectorAll('.tabs [data-tab]')], t = (hit[5] ? 1 : 0) - (hit[4] ? 1 : 0); if (tabs.length && t) { const i = tabs.findIndex(e => e.classList.contains('on')); tabs[(i + t + tabs.length) % tabs.length].click(); return; }
    const d = down(12) || y < -.5 ? 'up' : down(13) || y > .5 ? 'down' : down(14) || x < -.5 ? 'left' : down(15) || x > .5 ? 'right' : ''; if (d !== this.navD) { this.navD = d; this.navT = 0; } else if (d) this.navT -= dt;
    if (d && this.navT <= 0) {
      this.navT = this.navT === 0 ? .36 : .12; const s = d === 'right' ? 1 : -1, side = d === 'left' || d === 'right';
      if (side && cur.type === 'range') { cur.value = +cur.value + s * .1; cur.dispatchEvent(new Event('input', { bubbles: true })); } else if (side && cur.tagName === 'SELECT') { const n = cur.selectedIndex + s; if (cur.options[n]) { cur.selectedIndex = n; cur.dispatchEvent(new Event('change', { bubbles: true })); } }
      else { const [cx, cy, r] = mid(cur); let best = null, bd = 1e9; for (const e of list) { if (e === cur) continue; const [ex, ey, q] = mid(e), a = side ? (ex - cx) * s : (ey - cy) * (d === 'down' ? 1 : -1), gap = side ? Math.max(0, q.top - r.bottom, r.top - q.bottom) : Math.max(0, q.left - r.right, r.left - q.right), b = side ? Math.abs(ey - cy) : Math.abs(ex - cx); if (a < 4 || (side && gap > 0)) continue; const v = a + gap * 3 + b * .3; if (v < bd) { bd = v; best = e; } } if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest' }); Sound.play('step'); cur = best; } }
    }
    this.hints(p, cur, tabs); const m = mid(cur); this.last = { sig, x: m[0], y: m[1] }; if (hit[0] || hit[3]) cur.click(); else if (hit[1]) { const b = this.back(); if (b) b.click(); }
  },
  back() { return ['oback', 'tclose', 'lback', 'pc', 'trList'].map($).find(e => e); },
  /* small button pictures in the menus: on the button you would press, on the way back, next to the tabs, and a line that explains them */
  hint(e, i) { if (e && !e.querySelector('.ph.b' + i)) e.insertAdjacentHTML('beforeend', btnPic(i, 'ph')); },
  hints(p, cur, tabs) {
    const b = this.back(); for (const e of p.querySelectorAll('button .ph')) if (e.parentNode !== (e.classList.contains('b0') ? cur : b)) e.remove(); if (cur.tagName === 'BUTTON') this.hint(cur, 0); this.hint(b, 1);
    const row = tabs.length && tabs[0].parentNode; if (row && !row.querySelector(':scope > .ph')) { row.insertAdjacentHTML('afterbegin', btnPic(4, 'ph')); row.insertAdjacentHTML('beforeend', btnPic(5, 'ph')); }
    const k = this.kind + !!b + !!row, bar = $('padbar'); if (bar && bar.dataset.k === k) return; if (bar) bar.remove(); p.insertAdjacentHTML('beforeend', `<div id="padbar" class="ph"><span><kbd class="pb dp"></kbd>${$t('Move')}</span><span>${btnPic(0)}${$t('Choose')}</span>${b ? `<span>${btnPic(1)}${$t('Back')}</span>` : ''}${row ? `<span>${btnPic(4)}${btnPic(5)}${$t('Change tab')}</span>` : ''}</div>`); $('padbar').dataset.k = k;
  },
  rumble(v) { const a = this.on && this.gp && this.gp.g.vibrationActuator; if (a && a.playEffect) try { const r = a.playEffect('dual-rumble', { duration: 90 + v * 20, strongMagnitude: clamp(v / 9, 0, 1), weakMagnitude: clamp(v / 5, 0, 1) }); if (r && r.catch) r.catch(() => { }); } catch (e) { /* not every controller can shake */ } },
  status() { if (!this.found) this.get(); return this.blocked ? $t('Controller: this page does not allow it. It works in the downloaded game.') : this.found ? $t('Controller: {name}', { name: this.found.replace(/\s*\(.*$/, '').slice(0, 40) }) : $t('Controller: none found. Connect it and press a button.'); },
};
