'use strict';
/* Controller. It triggers the same actions as the keyboard, moves through the menus and changes the button names in all texts.
   Buttons go by their place on the standard layout: 0 bottom, 1 right, 2 left, 3 top, 4/5 shoulder, 6/7 trigger, 8 view, 9 start, 12-15 D-pad. */
const KEYS = {
  keyboard: { use: 'E', fire: 'F', swap: 'Q', flow: 'R', lights: 'L', siren: 'K', horn: 'H' },
  xbox: { use: 'Y', fire: 'X', flow: 'B', jump: 'A', swap: 'RB', back: 'LB', trigger: 'RT', lights: 'X', siren: 'Y', horn: 'B' },
  playstation: { use: '△', fire: '□', flow: '○', jump: '✕', swap: 'R1', back: 'L1', trigger: 'R2', lights: '□', siren: '△', horn: '○' },
  nintendo: { use: 'X', fire: 'Y', flow: 'A', jump: 'B', swap: 'R', back: 'L', trigger: 'ZR', lights: 'Y', siren: 'X', horn: 'A' },
};
const PADMAP = {
  site: { 0: 'jump', 1: 'flow', 2: 'fire', 3: 'use', 4: 'swapBack', 5: 'swap', 7: 'fire', 12: 'up', 13: 'down', 14: 'left', 15: 'right' },
  drive: { 0: 'horn', 1: 'horn', 2: 'lights', 3: 'siren', 12: 'up', 13: 'down', 14: 'left', 15: 'right' },
};
/* name of the key or button for an action, on the device in use */
const key = a => KEYS[Pad.on ? Pad.kind : 'keyboard'][a] || '';
/* one of three texts: keyboard and mouse, touch, controller */
const byDevice = (keys, touch, pad) => Pad.on ? pad : Input.touch ? touch : keys;

const Pad = {
  on: false, kind: 'xbox', stick: { x: 0, y: 0 }, aim: null, off: null, blocked: false, found: '', was: {}, eat: {}, acts: new Set(), navT: 0, navD: '', last: null, gp: null,
  get() {
    try { const l = [...navigator.getGamepads()].filter(g => g && g.connected); this.blocked = false; return l.find(g => g.buttons.some(b => b.pressed)) || l.find(g => this.gp && g.index === this.gp.index) || l[0] || null; } catch (e) { this.blocked = true; return null; } // some pages do not allow controllers
  },
  setOn(on) {
    if (this.on === on) return; this.on = on; if (on) { Input.touch = false; Input.mouse.live = Input.mouse.moved = Input.mouse.down = false; } else { this.release(); this.aim = this.off = null; }
    $('app').classList.toggle('pad', on); UI.device();
  },
  release() { for (const a of this.acts) Input.release(a); this.acts.clear(); this.stick.x = this.stick.y = 0; },
  dead(x, y) { const l = Math.hypot(x, y), k = clamp((l - .2) / .7, 0, 1); return l < .2 ? [0, 0] : [x / l * k, y / l * k]; }, // small movements of a worn stick do nothing
  poll(dt) {
    const g = this.gp = this.get(); if (!g) { if (this.found) { this.found = ''; if (this.on) { this.setOn(false); if (UI.mode && !Game.paused) UI.pause(); } } return; }
    if (this.found !== g.id) { this.found = g.id; this.kind = /054c|playstation|dualsense|dualshock/i.test(g.id) ? 'playstation' : /057e|nintendo|joy-con|pro controller/i.test(g.id) ? 'nintendo' : 'xbox'; if (this.on) UI.device(); }
    const down = i => !!g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > .5), [x, y] = this.dead(g.axes[0] || 0, g.axes[1] || 0), [ax, ay] = this.dead(g.axes[2] || 0, g.axes[3] || 0), hit = {};
    let any = Math.hypot(x, y) > .4 || Math.hypot(ax, ay) > .4; for (let i = 0; i < g.buttons.length; i++) { const d = down(i); if (d) any = true; hit[i] = d && !this.was[i]; if (!d) this.eat[i] = false; this.was[i] = d; } if (any) { this.setOn(true); Sound.init(); } if (!this.on) return;
    if (UI.dlg || !$('panel').hidden) { this.release(); this.aim = null; for (const i in this.was) if (this.was[i]) this.eat[i] = true; this.menu(dt, hit, x, y, ay, down); return; }
    if (hit[9] && UI.mode) { this.eat[9] = true; this.release(); UI.pause(); return; } if (hit[8] && UI.mode) UI.togglePhone(); if (!UI.mode || Game.paused) { this.release(); return; }
    this.stick.x = x; this.stick.y = y; this.aim = Math.hypot(ax, ay) > .5 ? { x: ax, y: ay } : null; const map = PADMAP[UI.mode === 'p2' ? 'drive' : 'site'], now = new Set(); for (const i in map) if (this.was[i] && !this.eat[i]) now.add(map[i]);
    for (const a of now) if (!this.acts.has(a)) Input.press(a); for (const a of this.acts) if (!now.has(a)) Input.release(a); this.acts = now; // the right stick counts only when pushed far, so it does not spoil your aim when it snaps back
  },
  /* menus: stick or D-pad moves, bottom button chooses, right button goes back, shoulder buttons change the tab */
  menu(dt, hit, x, y, scroll, down) {
    if (UI.dlg) { if (hit[0] || hit[3]) UI.dlg(); else if (hit[1] && $('ds')) $('ds').click(); return; }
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
    const m = mid(cur); this.last = { sig, x: m[0], y: m[1] }; if (hit[0] || hit[3]) cur.click(); else if (hit[1]) { const b = ['oback', 'tclose', 'lback', 'pc', 'trList'].map($).find(e => e); if (b) b.click(); }
  },
  rumble(v) { const a = this.on && this.gp && this.gp.vibrationActuator; if (a && a.playEffect) try { const r = a.playEffect('dual-rumble', { duration: 90 + v * 20, strongMagnitude: clamp(v / 9, 0, 1), weakMagnitude: clamp(v / 5, 0, 1) }); if (r && r.catch) r.catch(() => { }); } catch (e) { /* not every controller can shake */ } },
  status() { this.get(); return this.blocked ? $t('Controller: this page does not allow it. It works in the downloaded game.') : this.found ? $t('Controller: {name}', { name: this.found.replace(/\s*\(.*$/, '').slice(0, 40) }) : $t('Controller: none found. Connect it and press a button.'); },
};
