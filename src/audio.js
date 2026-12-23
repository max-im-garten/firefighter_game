'use strict';
/* All sound is synthesised with WebAudio – there are no audio files. */
const Sound = {
  ac: null, master: null, sfx: null, mus: null, loops: {}, song: null, step: 0, nextT: 0,
  init() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    try {
      this.ac = new A(); this.master = this.ac.createDynamicsCompressor(); this.master.connect(this.ac.destination);
      this.sfx = this.ac.createGain(); this.mus = this.ac.createGain(); this.sfx.connect(this.master); this.mus.connect(this.master);
      const n = this.ac.createBuffer(1, this.ac.sampleRate * 2, this.ac.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noiseBuf = n;
      this.volumes(); setInterval(() => this.sched(), 40);
    } catch (e) { this.ac = null; }
  },
  volumes() { if (!this.ac) return; const o = Save.data.opt; this.sfx.gain.value = o.sound * .8; this.mus.gain.value = o.music * .35; },
  tone(f, dur, type = 'square', vol = .15, slide = 0, delay = 0, out = null) {
    if (!this.ac) return; const t = this.ac.currentTime + delay, o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g); g.connect(out || this.sfx); o.start(t); o.stop(t + dur + .02);
  },
  noise(dur, freq = 1200, vol = .2, q = .8, delay = 0, type = 'bandpass', out = null) {
    if (!this.ac) return; const t = this.ac.currentTime + delay, s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), g = this.ac.createGain();
    s.buffer = this.noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    s.connect(f); f.connect(g); g.connect(out || this.sfx); s.start(t, Math.random()); s.stop(t + dur + .02);
  },
  play(id) {
    switch (id) {
      case 'click': this.tone(660, .06, 'square', .07); break;
      case 'step': this.noise(.04, 500, .05); break;
      case 'pager': for (let i = 0; i < 3; i++) { this.tone(1320, .09, 'square', .16, 0, i * .22); this.tone(990, .09, 'square', .16, 0, i * .22 + .1); } break;
      case 'alarm': for (let i = 0; i < 4; i++) this.tone(i % 2 ? 660 : 880, .15, 'square', .12, 0, i * .17); break;
      case 'msg': this.tone(880, .07, 'triangle', .16); this.tone(1175, .1, 'triangle', .16, 0, .08); break;
      case 'gear': this.noise(.12, 900, .2); this.tone(520, .08, 'square', .09, 160, .05); this.tone(780, .1, 'square', .09, 0, .12); break;
      case 'load': this.tone(140, .1, 'triangle', .3, -40); this.noise(.07, 700, .2); break;
      case 'door': this.noise(.08, 300, .25); break;
      case 'ok': [523, 659, 784].forEach((f, i) => this.tone(f, .12, 'square', .09, 0, i * .07)); break;
      case 'win': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, .2, 'square', .1, 0, i * .11)); break;
      case 'bad': this.tone(220, .2, 'sawtooth', .12, -90); break;
      case 'hurt': this.tone(330, .12, 'square', .12, -180); break;
      case 'horn': this.tone(185, .5, 'sawtooth', .16); this.tone(233, .5, 'sawtooth', .13); break;
      case 'beep': this.tone(310, .16, 'square', .06); break;
      case 'crash': this.noise(.3, 300, .5); this.tone(90, .25, 'square', .2, -40); break;
      case 'glass': for (let i = 0; i < 5; i++) this.tone(1800 + Math.random() * 2400, .09, 'triangle', .09, 0, i * .03); this.noise(.12, 5000, .2); break;
      case 'thud': this.noise(.12, 260, .4); this.tone(82, .14, 'sine', .3, -34); break;
      case 'chop': this.noise(.08, 600, .35); this.tone(120, .08, 'square', .18, -40); break;
      case 'boom': this.noise(.7, 180, .8, .5, 0, 'lowpass'); this.tone(80, .5, 'sine', .5, -45); break;
      case 'meow': this.tone(620, .16, 'sawtooth', .06, 330); this.tone(930, .26, 'sawtooth', .06, -430, .15); break;
      case 'quack': this.tone(420, .09, 'sawtooth', .12, -120); this.tone(400, .1, 'sawtooth', .12, -140, .12); break;
      case 'zap': this.tone(80, .25, 'sawtooth', .3, 900); this.noise(.2, 4000, .3); break;
      case 'steam': this.noise(.15, 5200, .05, .4, 0, 'highpass'); break;
      case 'coin': this.tone(988, .07, 'square', .09); this.tone(1319, .16, 'square', .09, 0, .07); break;
      case 'jump': this.tone(260, .1, 'square', .06, 160); break;
      case 'cough': this.noise(.09, 750, .4); this.tone(210, .09, 'sawtooth', .1, -90); this.noise(.13, 600, .45, .7, .17); this.tone(180, .12, 'sawtooth', .1, -80, .17); break;
      case 'splash': this.noise(.25, 900, .25); break;
    }
  },
  /* continuous loops: siren, fire, spray, engine, saw, pump. level 0 stops */
  loop(id, level, param = 0) {
    if (!this.ac) return; let L = this.loops[id]; const t = this.ac.currentTime;
    if (!L) {
      if (level <= 0) return; const g = this.ac.createGain(); g.gain.value = 0; g.connect(this.sfx); L = { g, nodes: [] };
      if (id === 'fire' || id === 'spray') { const s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(); s.buffer = this.noiseBuf; s.loop = true; f.type = id === 'fire' ? 'lowpass' : 'bandpass'; f.frequency.value = id === 'fire' ? 520 : 2400; f.Q.value = .5; s.connect(f); f.connect(g); s.start(); L.nodes.push(s); }
      else { const o = this.ac.createOscillator(), f = this.ac.createBiquadFilter(); o.type = id === 'siren' ? 'square' : 'sawtooth'; f.type = 'lowpass'; f.frequency.value = id === 'siren' ? 1500 : id === 'saw' ? 1800 : 300; o.connect(f); f.connect(g); o.start(); L.nodes.push(o); L.o = o; }
      this.loops[id] = L;
    }
    const vol = { fire: .5, spray: .22, siren: .07, engine: .16, saw: .1, pump: .12 }[id] || .1;
    L.g.gain.setTargetAtTime(level * vol, t, .05);
    if (L.o) { let f = 100; if (id === 'siren') f = Math.floor(t / .55) % 2 ? 440 : 587; else if (id === 'engine') f = 38 + param * 60; else if (id === 'saw') f = 90 + Math.sin(t * 40) * 12; else if (id === 'pump') f = 48 + Math.sin(t * 18) * 5; L.o.frequency.setTargetAtTime(f, t, .01); }
  },
  stopLoops() { for (const k in this.loops) { const L = this.loops[k]; L.nodes.forEach(n => { try { n.stop(this.ac.currentTime + .1); } catch (e) { } }); L.g.gain.setTargetAtTime(0, this.ac.currentTime, .02); } this.loops = {}; },
  /* tiny step sequencer; '.' = rest, digits/letters index into the scale */
  SONGS: {
    hub: { bpm: 104, root: 262, scale: [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19], lead: '4.6.7.6.4.2.0.2.3.5.7.5.4...2...', bass: '0...4...0...4...3...0...4...4...', drum: 'x..hx.h.x..hx.h.x..hx.h.x..hxhh.' },
    calm: { bpm: 92, root: 294, scale: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21], lead: '4...5.4.2...1...2...4.2.1.......', bass: '0.......3.......1.......2.......', drum: '................................' },
    rush: { bpm: 158, root: 220, scale: [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17, 19], lead: '7.7.9.7.6.7.4...5.5.7.5.4.2.4...', bass: '0.0.0.0.5.5.5.5.3.3.3.3.4.4.4.4.', drum: 'x.h.s.h.x.x.s.h.x.h.s.h.x.x.s.hh' },
    drive: { bpm: 168, root: 247, scale: [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17, 19], lead: '0.4.7.4.0.4.8.7.0.4.7.9.8.7.4.2.', bass: '0.00..0.5.55..5.3.33..3.4.44..4.', drum: 'x.hhs.h.x.xhs.h.x.hhs.h.x.xhs.sh' },
    site: { bpm: 126, root: 196, scale: [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17, 19], lead: '4.....2.4...5.4.2.....0.2...1...', bass: '0..0..0.3..3..3.5..5..5.4..4..4.', drum: 'x...s...x.h.s...x...s...x.h.s.h.' },
  },
  music(name) { if (this.song === name) return; this.song = name; this.step = 0; if (this.ac) this.nextT = this.ac.currentTime + .1; },
  sched() {
    if (!this.ac || !this.song || this.ac.state !== 'running' || Save.data.opt.music <= 0 || document.hidden) { if (this.ac) this.nextT = this.ac.currentTime + .1; return; }
    const S = this.SONGS[this.song]; if (!S) return; const sp = 60 / S.bpm / 2;
    if (this.nextT < this.ac.currentTime - .3) this.nextT = this.ac.currentTime + .05;
    while (this.nextT < this.ac.currentTime + .12) {
      const i = this.step % 32, dl = Math.max(0, this.nextT - this.ac.currentTime), note = (ch, oct) => S.root * Math.pow(2, S.scale[parseInt(ch, 16)] / 12 + oct);
      if (S.lead[i] !== '.') this.tone(note(S.lead[i], this.step % 64 > 31 ? 1 : 0), sp * 1.7, 'square', .1, 0, dl, this.mus);
      if (S.bass[i] !== '.') this.tone(note(S.bass[i], -2), sp * 1.8, 'triangle', .4, 0, dl, this.mus);
      const d = S.drum[i]; if (d === 'x') this.tone(120, .1, 'sine', .55, -80, dl, this.mus); else if (d === 's') this.noise(.09, 1800, .22, .6, dl, 'bandpass', this.mus); else if (d === 'h') this.noise(.03, 7000, .1, .6, dl, 'highpass', this.mus);
      this.nextT += sp; this.step++;
    }
  },
};
