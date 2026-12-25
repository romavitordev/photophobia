// Som em Web Audio nativo; a posição, as paredes e o eco ficam em espaco.js. Gravações CC0 do BigSoundBank, cortadas por tools/fetch-sounds.mjs,
// Nada é sintetizado: todo som do jogo é uma gravação, no máximo mudada de rotação ou filtrada.
import { Espaco } from './espaco.js';
const NAMES = 'tiro engatilha seco carregador1 carregador2 carregador3 capsula1 capsula2 capsula3 disparo1 disparo2 foco porta1 porta2 porta3 porta4 armario1 armario2 armario3 armario4 range1 range2 range3 metal1 metal2 passo1 passo2 passo3 passo4 passo5 passo6 gota1 gota2 gota3 cadeado1 cadeado2 golpe1 golpe2 golpe3 golpe4 golpe5 queda1 queda2 queda3 osso1 osso2 osso3 gongo prato zumbido drone interf1 interf2 interf3 tique1 tique2 tique3 tique4 encaixe tecla pano1 pano2 puxa1 puxa2 solta1 solta2 cordas coracao lampada sussurro1 sussurro2 folego vento tensao neon fita tosse gemido grito1 grito2 grito_velho velho1 velho2 velho3 velho4 velho5 mastiga1 mastiga2 mastiga3 bucho1 bucho2 arroto rugido bafo moscas lama1 lama2 lama3 trovao1 trovao2 trovao3 trovao4 estouro chuva rajada1 rajada2 dor berro'.split(' ');
const any = (...a) => a[Math.floor(Math.random() * a.length)];
export class Sound {
  // Baixa e decodifica durante o carregamento, antes do primeiro clique.
  async preload(base) { this.b = {}; const o = new OfflineAudioContext(1, 1, 44100); await Promise.all(NAMES.map(async (n) => { try { const r = await fetch(`${base}sounds/${n}.mp3`); if (r.ok) this.b[n] = await o.decodeAudioData(await r.arrayBuffer()); } catch (e) { console.warn('som', n, e); } })); }
  // Toca uma gravação. pos: ponto no mundo. Devolve null se não houver arquivo.
  play(name, { vol = 1, rate = 1, at = 0, wet = 0, pos, to, loop, ref = 1.8, roll, low, solto, lado } = {}) {
    const buf = this.b?.[name]; if (!this.c || !buf) return null; const c = this.c, s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; s.loop = !!loop; s.playbackRate.value = rate; g.gain.value = vol; let f, p;
    if (pos) { f = this.esp.fonte(pos, { ref, roll, wet: Math.max(wet, .25), low, solto }); s.connect(g).connect(f.entra); }
    else { let last = s; if (low) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = low; s.connect(q); last = q; } last.connect(g); let out = g; if (lado) { p = c.createStereoPanner(); p.pan.value = lado; out = g.connect(p); } out.connect(to || this.out); if (wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w).connect(this.rev); } }
    s.start(c.currentTime + at); s.onended = () => { g.disconnect(); p?.disconnect(); f && setTimeout(f.fim, 300); }; return { s, g, f, dur: buf.duration / rate };
  }
  start() {
    if (this.c) return; const c = this.c = new AudioContext(); this.out = c.createDynamicsCompressor(); this.master = c.createGain(); this.master.gain.value = .85; this.fundo = c.createGain(); this.out.connect(this.fundo).connect(this.master); this.sep = c.createChannelSplitter(2); this.jun = c.createChannelMerger(2); this.master.channelCount = 2; this.master.channelCountMode = 'explicit'; this.master.connect(this.sep); this.jun.connect(c.destination); this.lados(this.inv);
    this.out.threshold.value = -16; this.out.ratio.value = 6; this.out.attack.value = .004; this.out.release.value = .22; this.esp = new Espaco(c, this.out); this.esp.mundo = this.mundo; this.rev = this.esp.eco;
    // ambiente: vento abafado, o prédio zumbindo grave e a lâmpada do corredor
    this.play('vento', { loop: true, vol: .16, low: 900 }); this.play('zumbido', { loop: true, vol: .13, rate: .42, low: 260 }); this.play('drone', { loop: true, vol: .05, rate: .4, low: 420 }); this.air = this.play('folego', { loop: true, vol: 0 }); this.play('neon', { loop: true, vol: .1, pos: { x: 8, y: 2.8, z: 0 }, ref: 1, wet: .3 });
    this.pf = this.esp.fonte({ x: 27, y: 1.4, z: 0 }, { ref: 1.6, roll: 1.35, wet: .8 }); this.pan = this.pf.entra; // a presença: um ponto só, que anda com ela
    for (const [x, z, v, r] of [[33.4, -1.4, .55, 1], [40.6, -1.4, .55, .93], [8.5, 8.3, .3, .96]]) this.play('chuva', { loop: true, vol: v, rate: r, pos: { x, y: 1.9, z }, ref: 2.4, wet: .3 }); // a chuva entra pelas janelas
    this.play('chuva', { loop: true, vol: .05, rate: .8, low: 480 }); // e bate no telhado
    this.ent = c.createGain(); this.ent.gain.value = 0; this.ent.connect(this.pan);
    for (const [n, r] of [['sussurro1', .82], ['sussurro2', .7]]) this.play(n, { loop: true, vol: .8, rate: r, to: this.ent });
    this.play('folego', { loop: true, vol: .7, rate: .5, to: this.ent }); // alguém respira devagar demais
    this.ten = c.createGain(); this.ten.gain.value = 0; this.ten.connect(this.rev); this.ten.connect(this.out); this.play('tensao', { loop: true, vol: .5, rate: .8, to: this.ten });
  }
  // Troca os canais na saída, para fone, cabo ou aparelho que os entrega invertidos.
  lados(inv) { this.inv = !!inv; if (!this.sep) return; this.sep.disconnect(); this.sep.connect(this.jun, 0, this.inv ? 1 : 0); this.sep.connect(this.jun, 1, this.inv ? 0 : 1); }
  // Três passos de um lado do jogador (-1 esquerda, 1 direita), pelo mesmo caminho dos outros sons 3D.
  lado(k) { if (!this.c) return; const o = this.esp.ouvido, f = this.esp.frente; for (let i = 0; i < 3; i++) this.play(`passo${i + 1}`, { pos: { x: o.x - f.z * k * 1.3, y: o.y, z: o.z + f.x * k * 1.3 }, solto: true, vol: 1.6, at: i * .28 }); }
  volume(v) { this.master?.gain.setTargetAtTime(v, this.c.currentTime, .05); }
  // Peso no peito: a queda de um corpo em rotação bem baixa, só os graves.
  grave(vol, rate = .5, pos) { this.play('queda2', { vol: vol * 1.5, rate, low: 160, pos, ref: 3.5 }); }
  step(run) { this.pe = -(this.pe || 1); this.play(`passo${1 + Math.floor(Math.random() * 6)}`, { lado: this.pe * .16, vol: run ? .55 : .26, rate: (run ? 1.02 : .9) + Math.random() * .14, wet: .5 }); if (run && Math.random() < .5) this.pano(.07); }
  pano(vol = .2) { this.play(any('pano1', 'pano2'), { vol, rate: .85 + Math.random() * .25 }); }
  shutter() { this.play(any('disparo1', 'disparo2'), { vol: .75, wet: .3 }); }
  raise() { this.pano(.24); this.play('tecla', { vol: .1, at: .2, rate: 1.2 }); }
  focus() { this.play('foco', { vol: .16 }); }
  shot() { this.play('tiro', { vol: 1.25, rate: .94 + Math.random() * .06, wet: 1.5 }); this.grave(.7, .6); this.play(any('capsula1', 'capsula2', 'capsula3'), { vol: .3, at: .42 + Math.random() * .15, wet: .6 }); }
  // Ouvido colado no cadeado: o resto do mundo abaixa para o clique aparecer.
  atento(on) { this.fundo?.gain.setTargetAtTime(on ? .28 : 1, this.c.currentTime, on ? .5 : .15); }
  // Disco do cadeado. No número certo o clique é um pouco mais alto e mais cheio: é só pelo ouvido que se descobre a senha.
  disc(certo) { this.play(any('tique1', 'tique2', 'tique3', 'tique4'), { vol: certo ? .34 : .22, rate: .94 + Math.random() * .1, to: this.master }); if (certo) this.play('encaixe', { vol: .28, rate: .72, at: .012, to: this.master }); }
  dry() { this.play('seco', { vol: .5 }); }
  reload() { this.play('carregador1', { vol: .7 }); this.play('carregador2', { vol: .8, at: .55 }); this.play('engatilha', { vol: .8, at: .95, wet: .2 }); this.pano(.12); }
  punch(vol, pos, rate = .8) { this.play(any('golpe1', 'golpe2', 'golpe3', 'golpe4', 'golpe5'), { vol, pos, ref: 2.4, rate: rate + Math.random() * .16, wet: .2 }); }
  hit(pos) { this.punch(.9, pos); if (Math.random() < .5) this.play(any('lama1', 'lama2', 'lama3'), { pos, ref: 2.2, vol: .5, rate: 1.1 }); }
  hurt() { this.punch(1, null, .62); this.grave(.7, .6); this.play(any('solta1', 'solta2'), { vol: .7, rate: 1.15, at: .06 }); }
  // O jogador morre gritando: o golpe tira o ar, e o berro vem em seguida.
  die() { this.exert(0); this.play('dor', { vol: 1.2, rate: .84, wet: .4 }); this.play('berro', { vol: 1.35, rate: .76, at: .3, wet: .9 }); this.play('berro', { vol: .4, rate: .6, at: .36, wet: 1.2, low: 1800 }); }
  heart() { this.play('coracao', { vol: .8, low: 400 }); }
  // O corpo toma forma: um prato ao contrário cresce até o baque.
  materialize(pos) { const r = 1.9, d = 3.2 / r; this.play('prato', { pos, ref: 3.4, vol: .85, rate: r, wet: 1 }); this.play('gongo', { pos, ref: 3.4, vol: .8, rate: .5, at: d - .05, wet: 1 }); this.play(any('osso1', 'osso2'), { pos, ref: 2.6, vol: .7, rate: .7, at: d * .7 }); this.play('osso3', { pos, ref: 2.6, vol: .6, rate: .75, at: d * .88 }); }
  sting() { this.play('cordas', { vol: .85, rate: .94 + Math.random() * .12, wet: .9 }); this.play('gongo', { vol: .5, rate: .45, low: 900, wet: .5 }); this.grave(.8, .42); }
  thud(pos) { this.play(any('queda1', 'queda2', 'queda3'), { pos, ref: 3, vol: 1.1, rate: .78 + Math.random() * .12, wet: .9 }); this.grave(.6, .5, pos); }
  lock(ok) { this.play(ok ? 'cadeado2' : 'cadeado1', { vol: .8, wet: .3 }); }
  // Sons distantes: passos, metal, rangido, sussurro, gotas, porta.
  far(p, kind) {
    if (kind === 0) { for (let i = 0; i < 4 + Math.random() * 4; i++) this.play(`passo${1 + i % 6}`, { pos: p, ref: 4, vol: .7, rate: .82, wet: 1.2, low: 900, at: i * .62 + Math.random() * .08 }); return; }
    const rec = [0, ['metal1', 'metal2'], ['range1', 'range2', 'range3'], ['gemido'], ['gota1', 'gota2', 'gota3'], ['porta1', 'porta2', 'porta4']][kind];
    this.play(any(...rec), { pos: p, ref: kind === 3 ? 3 : 4, vol: [0, .75, .75, .4, .5, .75][kind], rate: .72 + Math.random() * .25, wet: 1.4, low: kind === 4 ? 6000 : 1800 });
  }
  slam(pos, kind) { const m = kind === 'armario'; this.play(m ? any('armario1', 'armario2', 'armario3', 'armario4') : any('porta1', 'porta2', 'porta3', 'porta4'), { pos, ref: 2.6, vol: m ? .9 : 1.15, rate: .88 + Math.random() * .2, wet: .9 }); }
  creak(pos, vol = .7) { this.play(any('range1', 'range2'), { pos, ref: 2.4, vol, rate: .9 + Math.random() * .2, wet: .7 }); }
  exert(k) { this.air?.g.gain.setTargetAtTime(k > .1 ? k * .5 : 0, this.c.currentTime, .3); return !!this.air; }
  // Fala posicionada. Devolve a duração, para a legenda acompanhar.
  voice(n, pos) { this.hush(); this.said = this.play(`velho${n}`, { pos, ref: 2.4, vol: 1.5, wet: .35 }); return this.said?.dur ?? 4.5; }
  hush() { try { this.said?.s.stop(); } catch { /* já terminou */ } this.said = null; }
  leap(pos) { this.hush(); this.play('grito_velho', { vol: 1.35, wet: .7 }); this.sting(); }
  regrab() { this.play('grito_velho', { vol: 1.05, rate: 1.08 + Math.random() * .14, wet: .7 }); this.pano(.4); }
  lastCry() { this.play('grito_velho', { vol: 1, rate: .74, wet: .9 }); }
  gore() { this.punch(.8, null, .6); this.play(any('lama1', 'lama2', 'lama3'), { vol: .8, rate: .8 }); this.play(any('osso1', 'osso2'), { vol: .6, rate: .85, at: .03 }); }
  eat(pos) { this.play(any('mastiga1', 'mastiga2', 'mastiga3'), { pos, ref: 2, vol: .95, rate: .62 + Math.random() * .14, wet: .5 }); if (Math.random() < .3) this.play(any('bucho1', 'bucho2', 'arroto', 'osso3'), { pos, ref: 2, vol: .7, rate: .7, wet: .5 }); }
  roar(pos, vol = 1) { this.play('bafo', { pos, ref: 3, vol: vol * 1.1, rate: .6, wet: .5 }); this.play('rugido', { pos, ref: 4, vol: vol * 1.5, rate: .86 + Math.random() * .12, wet: .9 }); this.grave(vol * .8, .45, pos); }
  // O glutão se espremendo na porta: o batente range, a carne raspa e ele geme de esforço, cada vez mais agudo.
  squeeze(pos, porta, k) { this.play(any('range1', 'range2', 'range3'), { pos: porta, ref: 2.8, vol: 1.1, rate: .55 + k * .2, wet: .7 }); this.play('gemido', { pos, ref: 2.8, vol: 1.2, rate: .62 + k * .22, wet: .5 }); for (let i = 0; i < 4; i++) this.play(any('lama1', 'lama2', 'lama3'), { pos: porta, ref: 2.4, vol: .85, rate: .5 + Math.random() * .2, wet: .4, at: .08 + i * .13 }); this.play(any('osso1', 'osso2', 'osso3'), { pos: porta, ref: 2.4, vol: .6, rate: .6, at: .3 }); this.grave(.5, .4, pos); }
  barefoot(pos) { this.play(any('lama1', 'lama2', 'lama3'), { pos, ref: 2.4, vol: .6, rate: .7, wet: .4 }); this.grave(.45, .85, pos); }
  // Passos de quem persegue: dá para saber de que lado e a que distância ela vem sem olhar para trás.
  chase(pos, run) { this.play(`passo${1 + Math.floor(Math.random() * 6)}`, { pos, ref: 2.8, vol: run ? 1.3 : .7, rate: .74 + Math.random() * .14, wet: .7 }); this.grave(run ? .5 : .25, .95, pos); }
  smear(pos) { this.play(any('lama1', 'lama2', 'lama3'), { pos, ref: 2.6, vol: .75, rate: 1.25 + Math.random() * .5, wet: .8 }); }
  // O trovão vem do lado em que o relâmpago aparece, e chega mais baixo e mais surdo em quem está longe das janelas. k: quanto dele entra (0 a 1).
  thunder(f, k = 1, atras) { const n = f > .85 ? 'trovao1' : any('trovao2', 'trovao3', 'trovao4'), r = .9 + Math.random() * .15, v = (.5 + f * .9) * (.35 + .65 * k), low = 500 + 9000 * k ** 2, pos = atras ? { x: 8 + (Math.random() - .5) * 24, y: 14, z: 46 } : { x: 34 + (Math.random() - .5) * 40, y: 14, z: -38 }; // na sala 3 as janelas dão para os fundos
    this.play(n, { vol: v * .3, rate: r, wet: .5, low, at: .03 }); this.play(n, { vol: v * 1.4, rate: r, pos, ref: 40, roll: .8, low, solto: true }); if (f > .85) this.grave(.6 * (.4 + .6 * k), .4); }
  crack() { this.hush(); this.play('estouro', { vol: 2.8, wet: .6 }); this.play('estouro', { vol: 1.6, rate: .55 }); this.grave(1.3, .35); }
  gust(pos, k) { this.play(any('rajada1', 'rajada2'), { pos, ref: 2.6, vol: 1.3 * k, rate: .9 + Math.random() * .25, wet: .4 }); }
  flies(on) { if (!this.c) return; if (on && !this.mosca) this.mosca = this.play('moscas', { loop: true, vol: 0, pos: { x: 41, y: 1.2, z: 5.7 }, ref: 1.6, wet: .3 }); if (this.mosca && this.moscaOn !== on) { this.moscaOn = on; this.mosca.g.gain.setTargetAtTime(on ? .55 : 0, this.c.currentTime, .8); } }
  cough(pos) { this.play('tosse', { pos, ref: 2, vol: .7, rate: .82, wet: .6 }); }
  breath(k) { this.play(any('puxa1', 'puxa2'), { vol: .14 + k * .3, rate: 1.1 + k * .25 }); this.play(any('solta1', 'solta2'), { vol: .12 + k * .28, rate: 1.1 + k * .25, at: .8 - k * .15 }); }
  scream() { this.play(any('grito1', 'grito2'), { to: this.pan, vol: 1.1, rate: .85 + Math.random() * .2 }); }
  // Tela inicial: fita gasta, transformador e falhas de sinal.
  menu(on) {
    if (!this.c) return; if (!this.tape) { this.tape = this.c.createGain(); this.tape.gain.value = 0; this.tape.connect(this.out); this.play('fita', { loop: true, vol: 1.8, rate: .7, to: this.tape }); this.play('zumbido', { loop: true, vol: 1.6, rate: .5, low: 500, to: this.tape }); this.play('drone', { loop: true, vol: 1.1, rate: .5, low: 900, to: this.tape }); }
    this.tape.gain.setTargetAtTime(on ? .085 : 0, this.c.currentTime, on ? .4 : .08);
  }
  glitch() { this.play(any('interf1', 'interf2', 'interf3'), { vol: .2 + Math.random() * .12, rate: .7 + Math.random() * .7 }); }
  pick(ok) { this.play('tecla', { vol: ok ? .4 : .12, rate: ok ? .7 : 1.15, wet: ok ? .5 : 0 }); }
  zap(p) { this.play('lampada', { pos: p, vol: .5, ref: 1.5 }); }
  listener(p, f, dt = .1) { if (this.c) this.esp.escuta(p, f, dt); }
  entity(p, vol, tension) { if (!this.c) return; const t = this.c.currentTime; this.pf.pos.set(p.x, p.y, p.z); this.ent.gain.setTargetAtTime(vol, t, .25); this.ten.gain.setTargetAtTime(tension, t, .5); }
}
