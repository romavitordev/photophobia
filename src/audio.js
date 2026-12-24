// Todo o som é sintetizado em tempo real (Web Audio). Nenhum arquivo de áudio.
export class Sound {
  start() {
    if (this.c) return; const c = this.c = new AudioContext(); this.out = c.createDynamicsCompressor(); this.master = c.createGain(); this.master.gain.value = .85; this.out.connect(this.master).connect(c.destination);
    const n = c.sampleRate * 3; this.noise = c.createBuffer(1, n, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const ir = c.createBuffer(2, c.sampleRate * 2.6, c.sampleRate); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2); }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = .32; this.rev.connect(rg).connect(this.out);
    // ambiente: vento abafado + zumbido grave
    this.loop(260, 'lowpass', .05, .07); for (const f of [41, 43.7, 61.5]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.value = .035; o.connect(g).connect(this.out); o.start(); }
    this.pan = c.createPanner(); this.pan.panningModel = 'HRTF'; this.pan.distanceModel = 'exponential'; this.pan.refDistance = 1.6; this.pan.rolloffFactor = 1.5; this.pan.connect(this.out); this.pan.connect(this.rev);
    this.ent = c.createGain(); this.ent.gain.value = 0; this.ent.connect(this.pan);
    for (const [f, q, lf] of [[900, 7, 2.7], [1700, 9, 3.9], [420, 4, .8]]) { const s = this.src(true), b = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = .5; l.frequency.value = lf; lg.gain.value = .5; l.connect(lg).connect(g.gain); l.start(); s.connect(b).connect(g).connect(this.ent); s.start(); }
    this.ten = c.createGain(); this.ten.gain.value = 0; this.ten.connect(this.rev); this.ten.connect(this.out); for (const f of [233, 247, 261.5, 370]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const b = c.createBiquadFilter(); b.frequency.value = 700; const g = c.createGain(); g.gain.value = .03; o.connect(b).connect(g).connect(this.ten); o.start(); }
  }
  volume(v) { this.master?.gain.setTargetAtTime(v, this.c.currentTime, .05); }
  src(loop) { const s = this.c.createBufferSource(); s.buffer = this.noise; s.loop = !!loop; return s; }
  loop(f, type, vol, lfo) { const s = this.src(true), b = this.c.createBiquadFilter(), g = this.c.createGain(), l = this.c.createOscillator(), lg = this.c.createGain(); b.type = type; b.frequency.value = f; g.gain.value = vol; l.frequency.value = lfo; lg.gain.value = vol * .6; l.connect(lg).connect(g.gain); l.start(); s.connect(b).connect(g).connect(this.out); s.start(); }
  burst(f, q, vol, dur, { type = 'bandpass', at = 0, to = this.out, wet = 0, end } = {}) { if (!this.c) return; const t = this.c.currentTime + at, s = this.src(), b = this.c.createBiquadFilter(), g = this.c.createGain(); b.type = type; b.frequency.setValueAtTime(f, t); if (end) b.frequency.exponentialRampToValueAtTime(end, t + dur); b.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(b).connect(g); g.connect(to); if (wet) { const w = this.c.createGain(); w.gain.value = wet; g.connect(w).connect(this.rev); } s.start(t, Math.random() * 2); s.stop(t + dur + .02); }
  tone(f, f2, vol, dur, { type = 'sine', at = 0, wet = 0 } = {}) { if (!this.c) return; const t = this.c.currentTime + at, o = this.c.createOscillator(), g = this.c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.01, dur / 4)); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(this.out); if (wet) { const w = this.c.createGain(); w.gain.value = wet; g.connect(w).connect(this.rev); } o.start(t); o.stop(t + dur + .02); }
  step(run) { const p = .8 + Math.random() * .4; this.burst(170 * p, 1, run ? .5 : .24, .11, { type: 'lowpass', wet: .5 }); this.burst(2400 * p, .8, run ? .05 : .022, .07, { at: .02, wet: .4 }); }
  shutter() { this.burst(3200, 1.2, .5, .035, { wet: .3 }); this.burst(1400, 1.5, .4, .05, { at: .07, wet: .3 }); this.tone(1900, 7800, .012, 1.9, { at: .15 }); }
  raise() { this.burst(900, 1, .12, .09); this.tone(2300, 2300, .03, .05, { at: .2 }); }
  focus() { this.tone(2700, 2700, .05, .05); this.tone(2700, 2700, .05, .05, { at: .09 }); }
  shot() { this.burst(5200, .4, 1.1, .1, { type: 'lowpass', wet: 1.6 }); this.burst(900, .5, 1.2, .3, { type: 'lowpass', wet: 1.8, end: 90 }); this.tone(150, 38, .9, .22, { wet: .6 }); }
  dry() { this.burst(3800, 3, .22, .03); }
  reload() { this.burst(1900, 3, .25, .05); this.burst(1100, 3, .32, .07, { at: .62 }); this.burst(2600, 3, .32, .05, { at: 1.05 }); }
  hit() { this.burst(420, 1, .6, .16, { type: 'lowpass', to: this.pan || this.out }); }
  hurt() { this.burst(260, .7, .9, .4, { type: 'lowpass' }); this.tone(95, 45, .6, .6); }
  heart() { this.tone(62, 40, .5, .14); this.tone(55, 36, .36, .16, { at: .22 }); }
  materialize() { this.burst(300, 2, .8, 1.3, { end: 3600, wet: 1 }); this.tone(620, 58, .22, 1.5, { type: 'sawtooth', wet: 1 }); }
  sting() { for (const f of [311, 329, 466, 622]) this.tone(f, f * .94, .09, 1.7, { type: 'sawtooth', wet: 1.2 }); this.tone(70, 32, .8, 1.3); }
  thud() { this.tone(80, 34, .9, .7, { wet: 1 }); this.burst(200, .7, .6, .5, { type: 'lowpass', wet: 1.4 }); }
  lock(ok) { this.burst(ok ? 1500 : 2600, 4, .3, .06); if (ok) this.burst(500, 2, .4, .3, { at: .25, wet: .5 }); }
  far(p, kind) { // sons distantes posicionados no espaço
    if (!this.c) return; const n = this.c.createPanner(); n.panningModel = 'HRTF'; n.refDistance = 4; n.rolloffFactor = .8; n.positionX.value = p.x; n.positionY.value = p.y; n.positionZ.value = p.z; n.connect(this.out); n.connect(this.rev); setTimeout(() => n.disconnect(), 9000); const b = (f, q, v, d, o = {}) => this.burst(f, q, v, d, { ...o, to: n });
    if (kind === 0) for (let i = 0; i < 4 + Math.random() * 4; i++) b(130, 1, .8, .16, { type: 'lowpass', at: i * .62 + Math.random() * .08 }); // passos
    if (kind === 1) { b(340, 9, 1.4, 1.1); b(890, 14, .7, 1.6); b(90, 1, 1, .4, { type: 'lowpass' }); } // metal
    if (kind === 2) for (let i = 0; i < 9; i++) b(520 + i * 38 + Math.random() * 60, 22, .8, .16, { at: i * .13 + Math.random() * .05 }); // rangido
    if (kind === 3) for (let i = 0; i < 12; i++) b(1500 + Math.random() * 1700, 7, .16, .13, { at: i * .17 + Math.random() * .1 }); // sussurro
    if (kind === 4) for (let i = 0; i < 6; i++) b(2300 + Math.random() * 500, 26, .6, .07, { at: i * .9 + Math.random() * .3 }); // gotas
    if (kind === 5) { b(75, .8, 1.5, .9, { type: 'lowpass' }); b(210, 1, .6, .5, { at: .07 }); } // porta batendo
  }
  breath(k) { this.burst(620, 1.1, .1 + k * .16, .5, { end: 1300 }); this.burst(900, 1.1, .08 + k * .14, .62, { at: .62, end: 380 }); }
  scream(p) { this.burst(1250, 5, .9, 1.5, { end: 420, to: this.pan || this.out }); this.tone(540, 170, .28, 1.4, { type: 'sawtooth', wet: 1.4 }); this.tone(571, 160, .24, 1.5, { type: 'sawtooth', wet: 1.4 }); }
  // Tela inicial: chiado de fita, zumbido e falhas de sinal.
  menu(on) {
    if (!this.c) return; const t = this.c.currentTime; if (!this.tape) { this.tape = this.c.createGain(); this.tape.gain.value = 0; this.tape.connect(this.out); const s = this.src(true), b = this.c.createBiquadFilter(), g = this.c.createGain(); b.type = 'highpass'; b.frequency.value = 1900; g.gain.value = .5; s.connect(b).connect(g).connect(this.tape); s.start(); for (const [f, v] of [[60, .5], [180, .14], [33, .8], [34.3, .8]]) { const o = this.c.createOscillator(), q = this.c.createGain(); o.frequency.value = f; q.gain.value = v; o.connect(q).connect(this.tape); o.start(); } }
    this.tape.gain.setTargetAtTime(on ? .075 : 0, t, on ? .4 : .08);
  }
  glitch() { for (let i = 0; i < 3 + Math.random() * 4; i++) this.burst(700 + Math.random() * 5200, 2 + Math.random() * 8, .1 + Math.random() * .16, .03 + Math.random() * .06, { at: i * .05 }); this.tone(90 + Math.random() * 900, 40, .07, .16, { type: 'square' }); }
  pick(ok) { this.burst(ok ? 900 : 2600, 5, ok ? .22 : .05, ok ? .09 : .03, { wet: ok ? .6 : 0 }); }
  zap() { this.burst(4200, 6, .05, .05); }
  listener(p, f) { const l = this.c?.listener; if (!l) return; if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, 0, 1, 0); } }
  entity(p, vol, tension) { if (!this.c) return; const t = this.c.currentTime; if (this.pan.positionX) { this.pan.positionX.value = p.x; this.pan.positionY.value = p.y; this.pan.positionZ.value = p.z; } this.ent.gain.setTargetAtTime(vol, t, .25); this.ten.gain.setTargetAtTime(tension, t, .5); }
}
