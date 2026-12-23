'use strict';
/* HUD and panels. Everything with longer text is HTML on top of the canvas, so it stays sharp and readable. */
const $ = id => document.getElementById(id);
const img = (name, cls = 'ic') => `<img class="${cls}" src="${iconURL(name)}" alt="">`;
const portraitURL = (() => { const m = {}; return (who, mood = 'ok') => { const k = who + mood + (who === 'you' ? Save.data.look : ''); return m[k] || (m[k] = portrait(who, mood).cv.toDataURL()); }; })();
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

const UI = {
  mode: null, promptKey: '', toastT: 0, bannerT: 0, radioT: 0, phoneKey: '', objKey: '',
  hud(mode) {
    this.mode = mode; const app = $('app'); app.classList.toggle('p2', mode === 'p2'); app.classList.toggle('p3', mode === 'p3'); app.classList.toggle('ingame', !!mode); $('hud').hidden = !mode; $('panel').hidden = true; $('panel').innerHTML = ''; $('panel').className = '';
    for (const id of ['phone', 'obj', 'timer', 'gear', 'map', 'bars', 'tools', 'drive', 'mini', 'radio', 'banner']) $(id).hidden = true; $('toast').className = ''; this.prompt(null); this.toastT = this.bannerT = this.radioT = 0; this.phoneKey = this.objKey = this.barKey = this.toolKey = this.gearKey = '';
    if (mode === 'p1') $('gear').hidden = false; if (mode === 'p2') { $('map').hidden = false; $('drive').hidden = false; this.driveKey = ''; $('drive').innerHTML = [['lights', 'Lights', 'L'], ['siren', 'Siren', 'K'], ['horn', 'Horn', 'H']].map(b => `<button data-a="${b[0]}" class="${b[0]}">${b[1]}<small>${Input.touch ? '&nbsp;' : b[2]}</small></button>`).join(''); for (const b of $('drive').children) b.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); Input.tap(b.dataset.a); }; }
    if (mode === 'p3') { $('obj').hidden = false; $('bars').hidden = false; $('tools').hidden = false; } this.touchUI();
  },
  frame(dt) {
    if (this.toastT > 0 && (this.toastT -= dt) <= 0) $('toast').className = ''; if (this.bannerT > 0 && (this.bannerT -= dt) <= 0) $('banner').hidden = true; if (this.radioT > 0 && (this.radioT -= dt) <= 0) $('radio').hidden = true;
  },
  touchUI() {
    const on = Input.touch && !!this.mode; $('touch').hidden = !on; $('app').classList.toggle('touching', on); if (!on) return; const B = $('btns'), defs = { p1: [['use', 'Do it', 'main']], p2: [], p3: [['flow', 'Water', 'flowb'], ['jump', 'Jump'], ['use', 'Do it', 'main'], ['swap', 'Swap'], ['fire', 'Tool', 'main']] }[this.mode] || [];
    B.style.gridTemplateColumns = defs.length < 2 ? '84px' : ''; B.innerHTML = defs.map(d => `<button data-a="${d[0]}" class="${d[2] || ''}">${d[1]}</button>`).join(''); for (const b of B.children) { b.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); b.setPointerCapture(e.pointerId); Input.press(b.dataset.a); }; b.onpointerup = b.onpointercancel = () => Input.release(b.dataset.a); }
  },
  setTimer(t, par) { const e = $('timer'); if (t === null) { e.hidden = true; return; } e.hidden = false; const k = fmtTime(t) + '|' + par; if (k !== this.timerKey) { this.timerKey = k; e.innerHTML = fmtTime(t) + `<small>goal ${fmtTime(par)}</small>`; e.className = t > par ? 'late' : ''; } },
  toast(s, t = 2) { const e = $('toast'); e.textContent = s; e.className = 'on'; this.toastT = t; },
  banner(a, b, t = 2, alarm = false) { const e = $('banner'); e.hidden = false; e.className = alarm ? 'alarm' : ''; e.innerHTML = '<b></b><span></span>'; e.children[0].textContent = a; e.children[1].textContent = b; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; this.bannerT = t; },
  radio(who, s, t = 4) { const e = $('radio'); e.hidden = false; e.className = 'px'; e.innerHTML = `<img src="${portraitURL(who)}" alt=""><div><b>${NAMES[who]}</b><span></span></div>`; e.querySelector('span').textContent = s; this.radioT = t; Sound.play('msg'); },
  prompt(s, prog = null, info = false) {
    const e = $('prompt'), key = s ? s + (prog === null) + info : ''; if (key !== this.promptKey) { this.promptKey = key; e.hidden = !s; e.className = info ? 'info' : ''; if (s) { const d = s.includes('needs') || info || prog !== null ? '' : '<kbd>E</kbd>'; e.innerHTML = `<i style="width:0"></i><span>${d}</span>`; e.lastChild.append(s); } } if (s && prog !== null) e.firstChild.style.width = clamp(prog, 0, 1) * 100 + '%';
  },
  gear(g) { const k = JSON.stringify(g); if (k === this.gearKey) return; this.gearKey = k; $('gear').innerHTML = Object.keys(GEAR).map(q => `<span class="${g[q] ? 'on' : ''}" title="${GEAR[q].name}">${img(GEAR[q].icon, '')}</span>`).join(''); },
  phoneShow(ms, n, buzz) {
    const e = $('phone'); if (!e.hidden && this.phoneKey === ms.id + n) return; const first = e.hidden; this.phoneKey = ms.id + n; e.hidden = false; const small = this.mode !== 'p1' || (first ? false : e.classList.contains('small')); e.className = (small ? 'small' : '') + (buzz ? ' buzz' : ''); const list = ms.info.slice(0, n);
    e.innerHTML = `<header><span>FireAlert</span><span>${small && this.mode !== 'p1' ? 'Info' : '112'}</span></header><div class="b"><div class="code">${ms.code}</div><div class="addr">${ms.addr}</div>${list.map((i, k) => `<p class="${k === n - 1 && buzz ? 'new' : ''}">${i[1]}</p>`).join('')}${n < ms.info.length ? '<div class="typing">Dispatch is typing...</div>' : ''}</div>`; if (this.mode === 'p3') e.hidden = true;
  },
  phoneSmall() { const e = $('phone'); return e.hidden || e.classList.contains('small'); },
  togglePhone() { const e = $('phone'); if (!e.hidden) e.classList.toggle('small'); e.classList.remove('buzz'); },
  objectives(list) { const e = $('obj'); e.innerHTML = list.filter(o => !o.hidden && !(o.hide && o.hidden === undefined)).map(o => `<div class="${o.ok ? 'ok' : ''}"><i></i><span>${o.text}</span>${o.tx && !o.ok ? `<em>${o.tx}</em>` : ''}</div>`).join(''); },
  bars(g) {
    const p = g.p, rows = [[g.hurtBy === 'heat' ? 'Hot!' : 'Health', p.hp, p.hp < 35 ? '#ff0044' : '#e43b44', g.hurtBy === 'heat'], [g.choke ? { smoke: 'Smoke!', fumes: 'Fumes!', water: 'Water!' }[g.choke] : 'Lungs', p.lungs, p.lungs < 35 ? '#ff0044' : '#c0cbdc', !!g.choke]]; if (g.worn.scba) rows.push(['Air', g.air / g.airMax * 100, '#feae34']); if (g.hands.includes('hose') || g.placed.some(q => q.kind === 'monitor')) rows.push([g.endless ? 'Water ∞' : 'Water', g.endless ? 100 : g.tank / g.tankMax * 100, '#0099db']);
    const k = rows.map(r => r[0] + Math.round(r[1])).join(); if (k === this.barKey) return; this.barKey = k; $('bars').innerHTML = rows.map(r => `<div class="${r[3] ? 'warn' : ''}"><span>${r[0]}</span><b><u style="width:${clamp(r[1], 0, 100)}%;background:${r[2]}"></u></b></div>`).join('');
  },
  toolState(g) { const id = g.hands[g.cur], u = id && ['foam', 'co2', 'absorb'].includes(id) ? Math.max(0, Math.round(g.uses[id])) + '%' : id && ['blanket', 'medkit', 'treats'].includes(id) ? 'x' + g.uses[id] : id === 'hose' ? 'f' + g.flow : ''; if (u !== this.useKey) { this.useKey = u; this.tools(g); } },
  flowBars(g) { return `<span class="flow">${FLOW.map((_, i) => `<i${i <= g.flow ? ' class="on"' : ''}></i>`).join('')}</span>`; },
  tools(g) {
    const e = $('tools'), n = g.maxHands; let h = ''; for (let i = 0; i < n; i++) { const id = g.hands[i]; const u = id && ['foam', 'co2', 'absorb'].includes(id) ? Math.max(0, Math.round(g.uses[id])) + '%' : id && ['blanket', 'medkit', 'treats'].includes(id) ? 'x' + g.uses[id] : ''; h += id ? `<button data-i="${i}" class="${i === g.cur ? 'cur' : ''}" title="${ITEMS[id].name}">${img(id, '')}${u ? `<small>${u}</small>` : ''}${id === 'hose' ? this.flowBars(g) : ''}</button>` : '<button class="empty" tabindex="-1"></button>'; } for (const w of WORN) if (g.worn[w]) h += `<button class="worn" title="${ITEMS[w].name}">${img(w, '')}</button>`; e.innerHTML = h; for (const b of e.querySelectorAll('[data-i]')) b.onpointerdown = ev => { ev.preventDefault(); ev.stopPropagation(); const k = +b.dataset.i; if (k === g.cur && g.hands[k] === 'hose') { Input.tap('flow'); return; } g.cur = k; Sound.play('click'); this.tools(g); };
    const f = $('btns').querySelector('[data-a=fire]'); if (f) { const id = g.hands[g.cur]; f.innerHTML = id ? img(id, '') : 'Tool'; const w = $('btns').querySelector('[data-a=flow]'); w.hidden = id !== 'hose'; w.innerHTML = 'Water' + this.flowBars(g); }
  },
  mini(m) { const e = $('mini'); if (!m) { e.hidden = true; return; } e.hidden = false; if (e.dataset.n !== m.n + '|' + m.zone) { e.dataset.n = m.n + '|' + m.zone; e.innerHTML = `Press when the needle is in the green (${m.n}/${m.need})<div><u style="left:${(m.zone - m.w / 2) * 100}%;width:${m.w * 100}%"></u><s></s></div>`; } e.querySelector('s').style.left = m.pos * 100 + '%'; e.style.transform = m.shake > 0 ? `translateX(${Math.sin(m.shake * 60) * 5}px)` : ''; this.prompt('Squeeze!'); },
  siren(t) { const k = t.lights + '' + t.siren; if (k === this.driveKey) return; this.driveKey = k; const c = $('drive').children; c[0].classList.toggle('on', t.lights); c[1].classList.toggle('on', t.siren); },

  /* minimap: only a rough target area until the navigation upgrade is bought */
  minimap(g) {
    if (!g) return; const cv = $('map'), c = cv.getContext('2d'), K = 4; if (this.mapBase !== g) { this.mapBase = g; const [b, x] = mkCanvas(136, 96); for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) { const ch = CITY[j][i]; R(x, { R: '#dfe5ee', B: '#dfe5ee', w: '#0099db', f: '#265c42', p: '#63c74d', a: '#c9b04a', m: '#a3b94c', i: '#6f7b90', S: '#e43b44', q: '#d6cbb8' }[ch] || '#4b5570', i * K, j * K, K, K); } this.mapImg = b; const r = new RNG(9 + g.mi); this.mapOff = [r.range(-2, 2), r.range(-2, 2)]; }
    c.drawImage(this.mapImg, 0, 0); const gps = Save.up('gps'), d = g.dest; if (gps > 1) { const from = [clamp(Math.floor(g.tr.x / CS), 0, CW - 1), clamp(Math.floor(g.tr.y / CS), 0, CH - 1)]; if (isRoad(...from)) { const path = cityPath(from, d, g.closed); if (path) for (const [x, y] of path) R(c, '#f77622', x * K + 1, y * K + 1, 2, 2); } } if (gps) for (const k of g.closed) { const [x, y] = k.split(',').map(Number); R(c, '#feae34', x * K, y * K, K, K); }
    for (const o of g.obst) for (const k of o.cells) { const [x, y] = k.split(',').map(Number); R(c, o.kind === 'jam' ? '#e43b44' : '#f77622', x * K, y * K, K, K); }
    const bl = Math.sin(Game.time * 6) > 0; if (gps) { if (bl) R(c, '#ff0044', d[0] * K - 1, d[1] * K - 1, 6, 6); } else { c.fillStyle = bl ? 'rgba(255,0,68,.55)' : 'rgba(255,0,68,.32)'; const cx = (d[0] + .5 + this.mapOff[0]) * K, cy = (d[1] + .5 + this.mapOff[1]) * K, r = 13; for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y)); c.fillRect(cx - w | 0, cy + y | 0, w * 2, 1); } }
    const x = g.tr.x / CS * K, y = g.tr.y / CS * K; R(c, '#181425', x - 3, y - 3, 6, 6); R(c, bl && g.tr.lights ? '#2ce8f5' : '#ffffff', x - 2, y - 2, 4, 4); R(c, '#e43b44', x + Math.sin(g.tr.a) * 4 - 1, y - Math.cos(g.tr.a) * 4 - 1, 2, 2);
  },

  panel(html, cls = 'dim') { const p = $('panel'); p.hidden = false; p.className = cls; p.innerHTML = html; return p; },
  closePanel() { $('panel').hidden = true; $('panel').innerHTML = ''; },

  /* checking the load before driving off (phase 1) */
  openLoadout(g) {
    const miss = g.mi < 9 || Save.perk('hunch') ? g.ms.rec.filter(id => !g.load.includes(id) && !g.preload.includes(id)) : [], u = g.used(); let s = ''; for (let i = 0; i < g.capacity; i++) s += `<i class="${i < u ? 'f' : ''}"></i>`;
    const it = (id, fix) => `<button class="item on" ${fix ? 'disabled' : `data-id="${id}"`}>${img(id)}<b>${ITEMS[id].name}<small>${fix ? 'always on board' : 'tap to take it off'}</small></b></button>`;
    const p = this.panel(`<div class="card px" id="load"><div class="row"><h2 class="grow">On the truck</h2><div class="slots" id="slots">${s}</div></div><div class="items">${g.preload.map(i => it(i, 1)).join('')}${g.load.map(i => it(i)).join('') || (g.preload.length ? '' : '<p>Nothing yet. The equipment is in the station.</p>')}</div>${miss.length ? `<p class="desc">The chief would also take: ${miss.map(id => ITEMS[id].name).join(', ')}</p>` : ''}<div class="row end"><button class="btn plain" id="lback">Get more</button><button class="btn red" id="lgo">Drive off!</button></div></div>`, 'dim load');
    for (const b of p.querySelectorAll('[data-id]')) b.onclick = () => g.unload(b.dataset.id); $('lback').onclick = () => g.closeLoad(); $('lgo').onclick = () => g.depart();
  },
  closeLoadout() { if ($('load')) this.closePanel(); },

  /* radio for forgotten equipment (phase 3) */
  openTruck(g) {
    const have = g.stock.concat(g.hands, Object.keys(g.worn), g.placed.map(q => q.kind), g.backup.map(b => b.id)), rest = missionItems(g.mi).filter(id => !have.includes(id) && !(id === 'hydrant' && g.endless));
    const p = this.panel(`<div class="card px" id="truckp"><div class="row"><h2 class="grow">Forgot something?</h2><button class="btn red" id="tclose">Close</button></div><p>Radio for it. It takes about 20 seconds and costs 10 coins each.</p><div class="items">${rest.map(id => `<button class="item" data-call="${id}">${img(id)}<b>${ITEMS[id].name}</b></button>`).join('') || '<p>You have everything the station owns.</p>'}</div>${g.backup.length ? `<p class="desc">On its way: ${g.backup.map(b => ITEMS[b.id].name).join(', ')}</p>` : ''}<p class="desc" id="tdesc">Time runs slowly while you choose.</p></div>`, 'dim truck');
    for (const b of p.querySelectorAll('[data-call]')) { b.onclick = () => g.callBackup(b.dataset.call); b.onpointerenter = () => { $('tdesc').textContent = ITEMS[b.dataset.call].desc; }; } $('tclose').onclick = () => g.closeTruck();
  },
  closeTruck() { if ($('truckp')) this.closePanel(); },

  dialog(lines, done) {
    const e = $('dialog'); let i = 0, n = 0, timer = null; const fin = () => { clearInterval(timer); e.hidden = true; e.innerHTML = ''; this.dlg = null; done && done(); };
    const show = () => { const [who, mood, text] = lines[i]; n = 0; e.hidden = false; e.innerHTML = `<div class="px"><img src="${portraitURL(who, mood)}" alt=""><div class="grow"><b>${NAMES[who]}</b><p></p></div><div class="side"><button class="btn" id="dn">${i < lines.length - 1 ? 'Next' : 'OK'}</button>${lines.length > 1 && i < lines.length - 1 ? '<button class="btn plain" id="ds">Skip</button>' : ''}</div></div>`; const p = e.querySelector('p'); clearInterval(timer); timer = setInterval(() => { n += 2; p.textContent = text.slice(0, n); if (n % 6 === 0) Sound.tone(who === 'mayor' || who === 'farmer' ? 210 : who === 'mia' ? 620 : 380, .03, 'square', .025); if (n >= text.length) clearInterval(timer); }, 28); if (who === 'biscuit') Sound.play('meow'); e.firstChild.onclick = next; if ($('ds')) $('ds').onclick = ev => { ev.stopPropagation(); fin(); }; };
    const next = () => { const text = lines[i][2]; if (n < text.length) { n = text.length; e.querySelector('p').textContent = text; return; } Sound.play('click'); if (++i < lines.length) show(); else fin(); }; this.dlg = next; if (lines.length) show(); else fin();
  },
  wipe(fn) { if (this.wiping) return; this.wiping = true; const w = $('wipe'); clearTimeout(this.wipeT); w.className = 'in'; setTimeout(() => { Game.paused = false; this.wiping = false; fn(); w.className = 'out'; this.wipeT = setTimeout(() => { w.className = ''; }, 300); }, 320); },

  optionsHTML() { const o = Save.data.opt; return `<label class="opt">Sound effects<input type="range" min="0" max="1" step=".05" value="${o.sound}" id="oS"></label><label class="opt">Music<input type="range" min="0" max="1" step=".05" value="${o.music}" id="oM"></label><label class="opt">Relaxed mode<span class="row"><input type="checkbox" id="oR" ${o.relaxed ? 'checked' : ''}> Slower fires, less damage</span></label><label class="opt">Screen shake<input type="checkbox" id="oK" ${o.shake ? 'checked' : ''}></label><h3>Art style</h3><div class="mlist">${STYLES.map((s, i) => `<button data-st="${i}" class="${i === o.style ? 'cur' : ''}"><b>${s.name}</b><small>${s.note}</small></button>`).join('')}</div>`; },
  bindOptions(root) { const o = Save.data.opt, set = (id, ev, f) => { $(id)[ev] = e => { f(e.target); Save.store(); Sound.volumes(); }; }; set('oS', 'oninput', t => o.sound = +t.value); set('oM', 'oninput', t => o.music = +t.value); set('oR', 'onchange', t => o.relaxed = t.checked); set('oK', 'onchange', t => o.shake = t.checked); for (const b of root.querySelectorAll('[data-st]')) b.onclick = () => { o.style = +b.dataset.st; Save.store(); Game.render(); for (const q of root.querySelectorAll('[data-st]')) q.classList.toggle('cur', q === b); }; },
  pause() {
    if (!this.mode || this.wiping || Game.scene.trainOver) return; if (Game.paused) { this.resume(); return; } if (Game.scene.truckOpen) { Game.scene.closeTruck(); return; } if (Game.scene.loadOpen) { Game.scene.closeLoad(); return; } Game.paused = true; Sound.stopLoops(); Input.clear(); const keys = { p1: 'Move: WASD or arrows. E: do things. P: phone.', p2: 'Drive: WASD or arrows, in the direction you want to go. L: lights, K: siren, H: horn.', p3: 'Move: A/D. Climb: W/S. Crouch: S. Jump: Space. E: act. Mouse or F: use tool and aim. Q: swap tool. Mouse wheel or R: water strength.' }[this.mode], run = Game.scene.run || {}, tr = run.train;
    const p = this.panel(`<div class="card px"><h2>Paused</h2>${Input.touch ? '<p>Tap or drag on the picture to aim and use your tool.</p>' : `<p>${keys}</p>`}${tr ? `<h3>${tr.title}</h3>${Training.text(tr)}` : ''}${this.optionsHTML()}<div class="row end"><button class="btn plain" id="pq">${tr ? 'All levels' : 'Back to station'}</button><button class="btn plain" id="pr">Restart ${tr ? 'level' : 'mission'}</button><button class="btn red" id="pc">Continue</button></div></div>`); this.bindOptions(p); $('pc').onclick = () => this.resume(); $('pq').onclick = () => tr ? Training.list() : this.wipe(() => Game.setScene(new Hub())); $('pr').onclick = () => { if (tr) { Training.start(run.ti); return; } const m = Game.scene.mi; this.wipe(() => Game.setScene(new Phase1(m))); }; $('pc').focus({ preventScroll: true });
  },
  resume() { Game.paused = false; this.closePanel(); },
};
