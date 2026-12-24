// Som espacial em Web Audio nativo (HRTF + reverberação). Gravações CC0 do BigSoundBank, cortadas por tools/fetch-sounds.mjs,
// com camadas sintetizadas; se um arquivo não carregar, a versão sintetizada assume.
const NAMES = 'tiro engatilha seco carregador1 carregador2 carregador3 capsula1 capsula2 capsula3 disparo1 disparo2 foco porta1 porta2 porta3 porta4 armario1 armario2 armario3 armario4 range1 range2 range3 metal1 metal2 passo1 passo2 passo3 passo4 passo5 passo6 gota1 gota2 gota3 cadeado1 cadeado2 coracao lampada sussurro1 sussurro2 folego vento tensao neon fita tosse gemido grito1 grito2 grito_velho velho1 velho2 velho3 velho4 velho5 mastiga1 mastiga2 mastiga3 bucho1 bucho2 arroto rugido bafo moscas lama1 lama2 lama3 trovao1 trovao2 trovao3 trovao4 estouro chuva rajada1 rajada2'.split(' ');
const any = (...a) => a[Math.floor(Math.random() * a.length)];
export class Sound {
  // Baixa e decodifica durante o carregamento, antes do primeiro clique.
  async preload(base) { this.b = {}; const o = new OfflineAudioContext(1, 1, 44100); await Promise.all(NAMES.map(async (n) => { try { const r = await fetch(`${base}sounds/${n}.mp3`); if (r.ok) this.b[n] = await o.decodeAudioData(await r.arrayBuffer()); } catch (e) { console.warn('som', n, e); } })); }
  // Toca uma gravação. pos: ponto no mundo. Devolve null se não houver arquivo.
  play(name, { vol = 1, rate = 1, at = 0, wet = 0, pos, to, loop, ref = 1.8, low } = {}) {
    const buf = this.b?.[name]; if (!this.c || !buf) return null; const c = this.c, s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; s.loop = !!loop; s.playbackRate.value = rate; g.gain.value = vol; let last = s;
    if (low) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = low; s.connect(f); last = f; } last.connect(g); let out = to || this.out, n; if (pos) { n = c.createPanner(); n.panningModel = 'HRTF'; n.refDistance = ref; n.rolloffFactor = 1.1; n.positionX.value = pos.x; n.positionY.value = pos.y; n.positionZ.value = pos.z; n.connect(out); g.connect(n); } else g.connect(out);
    if (wet) { const w = c.createGain(); w.gain.value = wet; (n || g).connect(w).connect(this.rev); } s.start(c.currentTime + at); s.onended = () => { g.disconnect(); n?.disconnect(); }; return { s, g, n, dur: buf.duration / rate };
  }
  start() {
    if (this.c) return; const c = this.c = new AudioContext(); this.out = c.createDynamicsCompressor(); this.master = c.createGain(); this.master.gain.value = .85; this.out.connect(this.master).connect(c.destination);
    const n = c.sampleRate * 3; this.noise = c.createBuffer(1, n, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const ir = c.createBuffer(2, c.sampleRate * 2.6, c.sampleRate); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2); }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = .32; this.rev.connect(rg).connect(this.out);
    // ambiente: vento abafado + zumbido grave
    if (!this.play('vento', { loop: true, vol: .16, low: 900 })) this.loop(260, 'lowpass', .05, .07); this.air = this.play('folego', { loop: true, vol: 0 }); this.play('neon', { loop: true, vol: .1, pos: { x: 8, y: 2.8, z: 0 }, ref: 1 }); for (const f of [41, 43.7, 61.5]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.value = .035; o.connect(g).connect(this.out); o.start(); }
    this.pan = c.createPanner(); this.pan.panningModel = 'HRTF'; this.pan.distanceModel = 'exponential'; this.pan.refDistance = 1.6; this.pan.rolloffFactor = 1.5; this.pan.connect(this.out); this.pan.connect(this.rev);
    this.ent = c.createGain(); this.ent.gain.value = 0; this.ent.connect(this.pan);
    for (const [n, r] of [['sussurro1', .82], ['sussurro2', .7]]) this.play(n, { loop: true, vol: .8, rate: r, to: this.ent });
    for (const [f, q, lf] of [[900, 7, 2.7], [1700, 9, 3.9], [420, 4, .8]]) { const s = this.src(true), b = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = .5; l.frequency.value = lf; lg.gain.value = .5; l.connect(lg).connect(g.gain); l.start(); s.connect(b).connect(g).connect(this.ent); s.start(); }
    this.ten = c.createGain(); this.ten.gain.value = 0; this.ten.connect(this.rev); this.ten.connect(this.out); if (!this.play('tensao', { loop: true, vol: .5, rate: .8, to: this.ten })) for (const f of [233, 247, 261.5, 370]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const b = c.createBiquadFilter(); b.frequency.value = 700; const g = c.createGain(); g.gain.value = .03; o.connect(b).connect(g).connect(this.ten); o.start(); }
  }
  volume(v) { this.master?.gain.setTargetAtTime(v, this.c.currentTime, .05); }
  src(loop) { const s = this.c.createBufferSource(); s.buffer = this.noise; s.loop = !!loop; return s; }
  loop(f, type, vol, lfo) { const s = this.src(true), b = this.c.createBiquadFilter(), g = this.c.createGain(), l = this.c.createOscillator(), lg = this.c.createGain(); b.type = type; b.frequency.value = f; g.gain.value = vol; l.frequency.value = lfo; lg.gain.value = vol * .6; l.connect(lg).connect(g.gain); l.start(); s.connect(b).connect(g).connect(this.out); s.start(); }
  burst(f, q, vol, dur, { type = 'bandpass', at = 0, to = this.out, wet = 0, end } = {}) { if (!this.c) return; const t = this.c.currentTime + at, s = this.src(), b = this.c.createBiquadFilter(), g = this.c.createGain(); b.type = type; b.frequency.setValueAtTime(f, t); if (end) b.frequency.exponentialRampToValueAtTime(end, t + dur); b.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(b).connect(g); g.connect(to); if (wet) { const w = this.c.createGain(); w.gain.value = wet; g.connect(w).connect(this.rev); } s.start(t, Math.random() * 2); s.stop(t + dur + .02); }
  tone(f, f2, vol, dur, { type = 'sine', at = 0, wet = 0 } = {}) { if (!this.c) return; const t = this.c.currentTime + at, o = this.c.createOscillator(), g = this.c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.01, dur / 4)); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(this.out); if (wet) { const w = this.c.createGain(); w.gain.value = wet; g.connect(w).connect(this.rev); } o.start(t); o.stop(t + dur + .02); }
  step(run) { if (this.play(`passo${1 + Math.floor(Math.random() * 6)}`, { vol: run ? .55 : .26, rate: (run ? 1.02 : .9) + Math.random() * .14, wet: .5 })) return; const p = .8 + Math.random() * .4; this.burst(170 * p, 1, run ? .5 : .24, .11, { type: 'lowpass', wet: .5 }); this.burst(2400 * p, .8, run ? .05 : .022, .07, { at: .02, wet: .4 }); }
  shutter() { if (this.play(any('disparo1', 'disparo2'), { vol: .75, wet: .3 })) return this.tone(1900, 7800, .01, 1.9, { at: .15 }); this.burst(3200, 1.2, .5, .035, { wet: .3 }); this.burst(1400, 1.5, .4, .05, { at: .07, wet: .3 }); this.tone(1900, 7800, .012, 1.9, { at: .15 }); }
  raise() { this.burst(900, 1, .12, .09); this.tone(2300, 2300, .03, .05, { at: .2 }); }
  focus() { if (this.play('foco', { vol: .16 })) return; this.tone(2700, 2700, .05, .05); this.tone(2700, 2700, .05, .05, { at: .09 }); }
  shot() { if (this.play('tiro', { vol: 1.25, rate: .94 + Math.random() * .06, wet: 1.5 })) { this.tone(140, 36, .8, .2, { wet: .5 }); this.burst(5200, .4, .5, .06, { type: 'lowpass', wet: .8 }); return this.play(any('capsula1', 'capsula2', 'capsula3'), { vol: .3, at: .42 + Math.random() * .15, wet: .6 }); } this.burst(5200, .4, 1.1, .1, { type: 'lowpass', wet: 1.6 }); this.burst(900, .5, 1.2, .3, { type: 'lowpass', wet: 1.8, end: 90 }); this.tone(150, 38, .9, .22, { wet: .6 }); }
  // Tique do disco do cadeado. No número certo ele é só um pouco mais alto e mais cheio, para quem presta atenção.
  disc(certo) { const k = certo ? 1.75 : 1; this.burst((certo ? 1750 : 2100) + Math.random() * 500, 7, .16 * k, .022, { wet: .15 }); this.burst(certo ? 520 : 640, 4, .1 * k, certo ? .045 : .03); }
  dry() { if (this.play('seco', { vol: .5 })) return; this.burst(3800, 3, .22, .03); }
  reload() { if (this.play('carregador1', { vol: .7 })) { this.play('carregador2', { vol: .8, at: .55 }); return this.play('engatilha', { vol: .8, at: .95, wet: .2 }); } this.burst(1900, 3, .25, .05); this.burst(1100, 3, .32, .07, { at: .62 }); this.burst(2600, 3, .32, .05, { at: 1.05 }); }
  hit() { this.burst(420, 1, .6, .16, { type: 'lowpass', to: this.pan || this.out }); }
  hurt() { this.burst(260, .7, .9, .4, { type: 'lowpass' }); this.tone(95, 45, .6, .6); }
  heart() { if (this.play('coracao', { vol: .8, low: 400 })) return; this.tone(62, 40, .5, .14); this.tone(55, 36, .36, .16, { at: .22 }); }
  materialize() { this.burst(300, 2, .8, 1.3, { end: 3600, wet: 1 }); this.tone(620, 58, .22, 1.5, { type: 'sawtooth', wet: 1 }); }
  sting() { for (const f of [311, 329, 466, 622]) this.tone(f, f * .94, .09, 1.7, { type: 'sawtooth', wet: 1.2 }); this.tone(70, 32, .8, 1.3); }
  thud() { this.tone(80, 34, .9, .7, { wet: 1 }); this.burst(200, .7, .6, .5, { type: 'lowpass', wet: 1.4 }); }
  lock(ok) { if (this.play(ok ? 'cadeado2' : 'cadeado1', { vol: .8, wet: .3 })) return; this.burst(ok ? 1500 : 2600, 4, .3, .06); if (ok) this.burst(500, 2, .4, .3, { at: .25, wet: .5 }); }
  far(p, kind) { // sons distantes posicionados no espaço
    if (!this.c) return; const rec = { 1: ['metal1', 'metal2'], 2: ['range1', 'range2', 'range3'], 4: ['gota1', 'gota2', 'gota3'], 5: ['porta1', 'porta2', 'porta4'] }[kind];
    if (kind === 0 && this.b?.passo1) { for (let i = 0; i < 4 + Math.random() * 4; i++) this.play(`passo${1 + i % 6}`, { pos: p, ref: 4, vol: .7, rate: .82, wet: 1.2, low: 900, at: i * .62 + Math.random() * .08 }); return; }
    if (rec && this.play(any(...rec), { pos: p, ref: 4, vol: kind === 4 ? .5 : .75, rate: .72 + Math.random() * .25, wet: 1.4, low: kind === 4 ? 6000 : 1800 })) return;
    const n = this.c.createPanner(); n.panningModel = 'HRTF'; n.refDistance = 4; n.rolloffFactor = .8; n.positionX.value = p.x; n.positionY.value = p.y; n.positionZ.value = p.z; n.connect(this.out); n.connect(this.rev); setTimeout(() => n.disconnect(), 9000); const b = (f, q, v, d, o = {}) => this.burst(f, q, v, d, { ...o, to: n });
    if (kind === 0) for (let i = 0; i < 4 + Math.random() * 4; i++) b(130, 1, .8, .16, { type: 'lowpass', at: i * .62 + Math.random() * .08 }); // passos
    if (kind === 1) { b(340, 9, 1.4, 1.1); b(890, 14, .7, 1.6); b(90, 1, 1, .4, { type: 'lowpass' }); } // metal
    if (kind === 2) for (let i = 0; i < 9; i++) b(520 + i * 38 + Math.random() * 60, 22, .8, .16, { at: i * .13 + Math.random() * .05 }); // rangido
    if (kind === 3) for (let i = 0; i < 12; i++) b(1500 + Math.random() * 1700, 7, .16, .13, { at: i * .17 + Math.random() * .1 }); // sussurro
    if (kind === 4) for (let i = 0; i < 6; i++) b(2300 + Math.random() * 500, 26, .6, .07, { at: i * .9 + Math.random() * .3 }); // gotas
    if (kind === 5) { b(75, .8, 1.5, .9, { type: 'lowpass' }); b(210, 1, .6, .5, { at: .07 }); } // porta batendo
  }
  slam(pos, kind) { const m = kind === 'armario'; if (!this.play(m ? any('armario1', 'armario2', 'armario3', 'armario4') : any('porta1', 'porta2', 'porta3', 'porta4'), { pos, ref: 2.6, vol: m ? .9 : 1.15, rate: .88 + Math.random() * .2, wet: .9 })) this.thud(); }
  creak(pos, vol = .7) { this.play(any('range1', 'range2'), { pos, ref: 2.4, vol, rate: .9 + Math.random() * .2, wet: .7 }); }
  exert(k) { this.air?.g.gain.setTargetAtTime(k > .1 ? k * .5 : 0, this.c.currentTime, .3); return !!this.air; }
  // Fala posicionada. Devolve a duração, para a legenda acompanhar.
  voice(n, pos) { this.hush(); this.said = this.play(`velho${n}`, { pos, ref: 2.4, vol: 1.5, wet: .35 }); return this.said?.dur ?? 4.5; }
  hush() { try { this.said?.s.stop(); } catch { /* já terminou */ } this.said = null; }
  leap(pos) { this.hush(); this.play('grito_velho', { vol: 1.35, wet: .7 }); this.sting(); this.tone(60, 28, .9, 1.1); }
  gore() { this.burst(700, .8, .7, .22, { type: 'lowpass', end: 160 }); this.burst(2400, 1.5, .25, .12, { at: .03 }); }
  eat(pos) { if (this.play(any('mastiga1', 'mastiga2', 'mastiga3'), { pos, ref: 2, vol: .95, rate: .62 + Math.random() * .14, wet: .5 })) { if (Math.random() < .3) this.play(any('bucho1', 'bucho2', 'arroto'), { pos, ref: 2, vol: .7, rate: .7, wet: .5 }); return; } for (let i = 0; i < 4; i++) this.burst(500 + Math.random() * 900, 3, .25, .07, { at: i * .09, to: this.pan || this.out }); }
  roar(pos, vol = 1) { this.play('bafo', { pos, ref: 3, vol: vol * 1.1, rate: .6, wet: .5 }); if (!this.play('rugido', { pos, ref: 4, vol: vol * 1.5, rate: .86 + Math.random() * .12, wet: .9 })) this.scream(); this.tone(70, 30, vol * .7, 1.2); }
  barefoot(pos) { this.play(any('lama1', 'lama2', 'lama3'), { pos, ref: 2.4, vol: .6, rate: .7, wet: .4 }); this.burst(90, 1, .5, .14, { type: 'lowpass', wet: .5 }); }
  smear(pos) { if (this.play(any('lama1', 'lama2', 'lama3'), { pos, ref: 2.6, vol: .75, rate: 1.25 + Math.random() * .5, wet: .8 })) return; this.burst(800, 3, .2, .2, { wet: .5 }); }
  thunder(f) { const n = f > .85 ? 'trovao1' : any('trovao2', 'trovao3', 'trovao4'); if (!this.play(n, { vol: .5 + f * .9, rate: .9 + Math.random() * .15, wet: .5 })) { this.burst(120, .6, 1.1 * f, 3, { type: 'lowpass', end: 40, wet: 1 }); } if (f > .85) this.tone(48, 26, .6, 1.8); }
  crack() { this.hush(); this.burst(3800, .5, 1.6, .16, { type: 'highpass' }); this.burst(1500, .4, 1.8, .5, { type: 'lowpass', end: 200, wet: 1.2 }); this.play('estouro', { vol: 2.8, wet: .6 }); this.play('estouro', { vol: 1.6, rate: .55 }); this.tone(95, 24, 1.2, 1.6, { wet: .5 }); }
  gust(pos, k) { if (this.play(any('rajada1', 'rajada2'), { pos, ref: 2.6, vol: 1.3 * k, rate: .9 + Math.random() * .25, wet: .4 })) return; this.burst(500, .8, .5 * k, 2.4, { end: 1400 }); }
  rain(k) { if (!this.c) return; if (!this.wet && k > 0) this.wet = this.play('chuva', { loop: true, vol: 0, low: 5200 }) ?? {}; if (this.wetK === k) return; this.wetK = k; this.wet?.g?.gain.setTargetAtTime(k * .5, this.c.currentTime, .6); }
  cough(pos) { this.play('tosse', { pos, ref: 2, vol: .7, rate: .82, wet: .6 }); }
  breath(k) { this.burst(620, 1.1, .1 + k * .16, .5, { end: 1300 }); this.burst(900, 1.1, .08 + k * .14, .62, { at: .62, end: 380 }); }
  scream() { if (this.play(any('grito1', 'grito2'), { to: this.pan, vol: 1.1, rate: .85 + Math.random() * .2 })) return; this.burst(1250, 5, .9, 1.5, { end: 420, to: this.pan || this.out }); this.tone(540, 170, .28, 1.4, { type: 'sawtooth', wet: 1.4 }); this.tone(571, 160, .24, 1.5, { type: 'sawtooth', wet: 1.4 }); }
  // Tela inicial: chiado de fita, zumbido e falhas de sinal.
  menu(on) {
    if (!this.c) return; const t = this.c.currentTime; if (!this.tape) { this.tape = this.c.createGain(); this.tape.gain.value = 0; this.tape.connect(this.out); const s = this.src(true), b = this.c.createBiquadFilter(), g = this.c.createGain(); b.type = 'highpass'; b.frequency.value = 1900; g.gain.value = .35; this.play('fita', { loop: true, vol: 1.6, rate: .7, to: this.tape }); s.connect(b).connect(g).connect(this.tape); s.start(); for (const [f, v] of [[60, .5], [180, .14], [33, .8], [34.3, .8]]) { const o = this.c.createOscillator(), q = this.c.createGain(); o.frequency.value = f; q.gain.value = v; o.connect(q).connect(this.tape); o.start(); } }
    this.tape.gain.setTargetAtTime(on ? .075 : 0, t, on ? .4 : .08);
  }
  glitch() { for (let i = 0; i < 3 + Math.random() * 4; i++) this.burst(700 + Math.random() * 5200, 2 + Math.random() * 8, .1 + Math.random() * .16, .03 + Math.random() * .06, { at: i * .05 }); this.tone(90 + Math.random() * 900, 40, .07, .16, { type: 'square' }); }
  pick(ok) { this.burst(ok ? 900 : 2600, 5, ok ? .22 : .05, ok ? .09 : .03, { wet: ok ? .6 : 0 }); }
  zap(p) { if (this.play('lampada', { pos: p, vol: .5, ref: 1.5 })) return; this.burst(4200, 6, .05, .05); }
  listener(p, f) { const l = this.c?.listener; if (!l) return; if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, 0, 1, 0); } }
  entity(p, vol, tension) { if (!this.c) return; const t = this.c.currentTime; if (this.pan.positionX) { this.pan.positionX.value = p.x; this.pan.positionY.value = p.y; this.pan.positionZ.value = p.z; } this.ent.gain.setTargetAtTime(vol, t, .25); this.ten.gain.setTargetAtTime(tension, t, .5); }
}
