// Espaço sonoro: cada som sabe onde está, por onde chega ao ouvido e em que sala ecoa.
// Atrás de uma parede ele vem pela porta, abafado; de longe, chega mais eco do que som direto.
import { clamp, rayBoxes, v3 } from './util.js';
const ABERTO = 20000, ouvidos = 1 / 12; // o caminho até cada som é refeito 12 vezes por segundo

// Eco de uma sala: primeiras reflexões nas paredes e cauda que perde agudos com o tempo.
function impulso(c, [lx, ly, lz], t60, brilho) {
  const sr = c.sampleRate, n = Math.floor(sr * t60 * 1.15), ir = c.createBuffer(2, n, sr);
  // As primeiras reflexões chegam juntas aos dois ouvidos: se um lado saísse na frente, todo som pareceria vir dele
  const refl = [[lz, .8], [ly, .6], [lz * 2, .5], [lx, .55], [ly * 2, .35], [Math.hypot(lx, lz), .4], [lx * 2, .3]].map(([d, g]) => [Math.floor(sr * d * (.96 + Math.random() * .08) / 343), g * (Math.random() < .5 ? -1 : 1)]);
  for (let k = 0; k < 2; k++) {
    const q = ir.getChannelData(k); let y = 0; const pre = Math.floor(sr * Math.min(lx, lz) / 343);
    for (let i = pre; i < n; i++) { const t = i / sr, a = clamp(brilho * Math.exp(-t * 2.6 / t60), .02, 1); y += a * (Math.random() * 2 - 1 - y); q[i] = y * Math.exp(-6.9 * t / t60) / Math.sqrt(a) * .5; }
    for (const [i, g] of refl) if (i < n) q[i] += g;
  } return ir;
}
const SALAS = { corredor: [[30, 3.2, 3], 2.1, .5, .34], sala3: [[9, 3.2, 7], 1.05, .42, .3], diretoria: [[6, 3.2, 5.3], .55, .3, .24], ala: [[14, 3.2, 3], 1.7, .62, .34], refeitorio: [[12, 3.2, 8], 2.5, .72, .4] };

export class Espaco {
  constructor(c, saida) {
    this.c = c; this.saida = saida; this.vivos = new Set(); this.ouvido = v3(1.6, 1.6, 0); this.frente = v3(1, 0, 0); this.t = 0; this.mundo = null; this.eco = c.createGain(); this.ir = Object.fromEntries(Object.entries(SALAS).map(([k, [d, t, b]]) => [k, impulso(c, d, t, b)]));
    this.par = [0, 1].map(() => { const v = c.createConvolver(), g = c.createGain(); g.gain.value = 0; this.eco.connect(v).connect(g).connect(saida); return { v, g }; }); this.qual = 0; this.troca('corredor', .01);
  }
  // Dois ecos em paralelo: ao mudar de sala, um cede lugar ao outro.
  troca(k, t = .5) { if (k === this.sala) return; this.sala = k; const velho = this.par[this.qual], novo = this.par[this.qual ^= 1], T = this.c.currentTime; novo.v.buffer = this.ir[k]; novo.g.gain.setTargetAtTime(SALAS[k][3], T, t); velho.g.gain.setTargetAtTime(0, T, t); }
  onde(p) { const r = this.mundo?.salas.find((q) => p.x >= q.x0 && p.x <= q.x1 && p.z >= q.z0 && p.z <= q.z1); return r && r.id !== 'corredor' ? r : null; }
  // Por onde o som chega: direção aparente, distância percorrida, corte de agudos e força.
  caminho(p) {
    const o = this.ouvido, w = this.mundo, to = v3(p.x, p.y, p.z).sub(o), d = to.length(); if (!w || d < .6) return { p, d, fc: ABERTO, k: 1 }; const livre = rayBoxes(w.boxes, o, to.clone().divideScalar(d), d, true) > d - .5; if (livre) return { p, d, fc: ABERTO, k: 1, livre };
    const a = this.onde(o), b = this.onde(p); if (a === b) return { p, d, fc: 3800, k: .8 };
    let fc = 2600, k = .85, L = 0, de = o, primeiro = null; for (const r of [a, b]) { if (!r) continue; const q = v3(r.door.x, 1.5, r.door.z), s = q.distanceTo(de); if (!primeiro && s > .7) primeiro = q; L += s; de = q; if (!w.aberta(r.id)) { fc = Math.min(fc, 620); k *= .42; } } L += de.distanceTo(v3(p.x, p.y, p.z)); const dir = (primeiro ?? v3(p.x, p.y, p.z)).clone().sub(o).normalize(); return { p: o.clone().addScaledVector(dir, L), d: L, fc, k };
  }
  // Ponto de som. Tudo que se liga em `entra` sai posicionado. solto: não passa pelas paredes (o que está do lado de fora, por exemplo).
  fonte(pos, { ref = 1.8, roll = 1.1, wet = .4, solto, low = ABERTO } = {}) {
    const c = this.c, entra = c.createBiquadFilter(), g = c.createGain(), n = c.createPanner(), w = c.createGain(); entra.type = 'lowpass'; entra.Q.value = .3; n.panningModel = 'HRTF'; n.refDistance = ref; n.rolloffFactor = roll; n.maxDistance = 200; entra.connect(g).connect(n).connect(this.saida); g.connect(w).connect(this.eco);
    const f = { pos: v3(pos.x, pos.y, pos.z), entra, g, n, w, wet, ref, roll, solto, low, fim: () => { this.vivos.delete(f); g.disconnect(); n.disconnect(); w.disconnect(); } }; this.vivos.add(f); this.situa(f, true); return f;
  }
  situa(f, ja) {
    const q = f.solto ? { p: f.pos, d: f.pos.distanceTo(this.ouvido), fc: ABERTO, k: 1 } : this.caminho(f.pos), T = this.c.currentTime, vai = (a, v) => (ja ? (a.value = v) : a.setTargetAtTime(v, T, .07)); f.via = q;
    if (f.n.positionX) { vai(f.n.positionX, q.p.x); vai(f.n.positionY, q.p.y); vai(f.n.positionZ, q.p.z); } else f.n.setPosition(q.p.x, q.p.y, q.p.z);
    vai(f.entra.frequency, Math.max(180, Math.min(f.low, q.fc, ABERTO * Math.exp(-q.d / (f.solto ? 90 : 26))))); vai(f.g.gain, q.k); vai(f.w.gain, f.wet * f.ref / (f.ref + .4 * Math.max(0, q.d - f.ref))); // o eco cai mais devagar que o som direto: é isso que dá a sensação de distância
  }
  escuta(p, f, dt) {
    const l = this.c.listener, T = this.c.currentTime; this.ouvido.set(p.x, p.y, p.z); const h = Math.hypot(f.x, f.z); if (h > .01) this.frente.set(f.x / h, 0, f.z / h); if (l.positionX) for (const [a, v] of [[l.positionX, p.x], [l.positionY, p.y], [l.positionZ, p.z], [l.forwardX, f.x], [l.forwardY, f.y], [l.forwardZ, f.z]]) a.setTargetAtTime(v, T, .015); else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, 0, 1, 0); }
    if ((this.t -= dt) > 0) return; this.t = ouvidos; this.troca(this.onde(p)?.id ?? (p.x > 30 ? 'ala' : 'corredor')); for (const q of this.vivos) this.situa(q);
  }
}
