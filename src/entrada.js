// Entrada por toque e por controle. Teclado e mouse ficam em main.js; as três chamam as mesmas ações.
import { clamp } from './util.js';
const $ = (s) => document.querySelector(s), nop = { preventDefault() {} };
const I = { // ícones 24×24
  fogo: '<circle cx="12" cy="12" r="4.2"/><path d="M12 1.8v5M12 17.2v5M1.8 12h5M17.2 12h5"/>', foto: '<circle cx="12" cy="12" r="9.2"/><circle cx="12" cy="12" r="5.6" fill="currentColor"/>', mira: '<path d="M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>',
  camera: '<path d="M2.5 7.5h4.6L9 4.5h6l1.9 3h4.6v12h-19z"/><circle cx="12" cy="13.2" r="3.8"/>', recarrega: '<path d="M20 12a8 8 0 1 1-2.6-5.9M20.5 2.5v5h-5"/>', usar: '<path d="M7.5 21.5 3.8 15l1.7-1 2.6 2.6V5.4a1.5 1.5 0 0 1 3 0V11V3.6a1.5 1.5 0 0 1 3 0V11V5a1.5 1.5 0 0 1 3 0v7V8a1.4 1.4 0 0 1 2.8 0v7.2c0 3.6-2 6.3-5 6.3z"/>',
  agacha: '<path d="M4 9l8 7 8-7M4 20.5h16"/>', lanterna: '<path d="M2.5 9.5h9l4-3.5v12l-4-3.5h-9zM18.5 12H22M18 7l2.6-1.8M18 17l2.6 1.8"/>', galeria: '<path d="M2.5 6.5h15v13h-15zM6.5 3h15v13M2.5 16l4.5-4 3.5 3 2.5-2 4.5 4"/>', pausa: '<path d="M8 4v16M16 4v16"/>', mais: '<path d="M12 4v16M4 12h16"/>', menos: '<path d="M4 12h16"/>',
};
const B = [['pausa', 'Pausar'], ['galeria', 'Galeria de fotos'], ['lanterna', 'Lanterna'], ['fogo', 'Atirar'], ['foto', 'Fotografar'], ['mira', 'Mirar'], ['camera', 'Levantar ou guardar a câmera'], ['recarrega', 'Recarregar'], ['usar', 'Interagir'], ['agacha', 'Agachar'], ['mais', 'Aproximar a lente'], ['menos', 'Afastar a lente']];

// Dois dedos: devolve a razão entre a distância atual e a anterior.
export function pinca(el, fn) {
  const P = new Map(); let d = 0; const D = () => { const [a, b] = [...P.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; };
  el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 2) d = D(); } });
  el.addEventListener('pointermove', (e) => { if (!P.has(e.pointerId)) return; P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 2) { const n = D(); fn(n / d); d = n; } });
  for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, (e) => P.delete(e.pointerId));
}
// Alavanca: move o miolo e devolve a direção (-1 a 1).
const R = 52; function alavanca(el, dx, dy) { const L = Math.hypot(dx, dy), k = L > R ? R / L : 1; el.firstElementChild.style.transform = `translate(${dx * k}px,${dy * k}px)`; el.classList.toggle('corre', L > R * 1.45); return [dx * k / R, dy * k / R, L > R * 1.45]; }
export function manche(el, fn) {
  let id = null, c; el.addEventListener('pointerdown', (e) => { if (id !== null) return; e.preventDefault(); e.stopPropagation(); id = e.pointerId; el.setPointerCapture(id); const b = el.getBoundingClientRect(); c = [b.left + b.width / 2, b.top + b.height / 2]; go(e); });
  const go = (e) => { if (e.pointerId === id) { const [x, y] = alavanca(el, e.clientX - c[0], e.clientY - c[1]); fn(x, y); } }, up = (e) => { if (e.pointerId !== id) return; id = null; alavanca(el, 0, 0); fn(0, 0); }; el.addEventListener('pointermove', go); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}

export class Entrada {
  // a: ações e consultas do jogo, montadas em main.js
  constructor(a) {
    this.a = a; this.an = { x: 0, y: 0, lx: 0, ly: 0, run: false, cr: false }; this.was = []; this.ps = false; this.emPe = false; this.dedos = new Map(); this.modo = ''; this.set(matchMedia('(pointer: coarse)').matches ? 'toque' : 'teclado');
    addEventListener('pointerdown', (e) => this.set(e.pointerType === 'touch' ? 'toque' : 'teclado'), true); addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && Math.abs(e.movementX) + Math.abs(e.movementY) > 3) this.set('teclado'); }, true); addEventListener('keydown', (e) => { if (e.isTrusted) this.set('teclado'); }, true);
    addEventListener('gamepaddisconnected', () => { if (this.modo === 'controle') { this.zera(); this.a.semControle(); } }); this.monta();
  }
  get toque() { return this.modo === 'toque'; }
  get deitar() { return this.toque && !this.emPe && innerHeight > innerWidth && ['jogo', 'foto', 'cadeado'].includes(this.a.estado()); } // pede para virar o aparelho
  set(m) { if (m === this.modo) return; this.modo = m; document.body.dataset.ent = m; this.zera(); this.a.mudou?.(m); }
  zera() { Object.assign(this.an, { x: 0, y: 0, lx: 0, ly: 0, run: false }); this.dedos?.clear(); this.corre = false; this.ltWas = this.rtWas = false; if (this.st) this.st.hidden = true; this.root?.querySelectorAll('.on').forEach((b) => b.classList.remove('on')); }
  // Textos do jogo são escritos para o teclado e trocados aqui conforme o que está na mão.
  texto(t) {
    if (this.modo === 'teclado') return t; const n = this.ps ? { v: 'Create', a: '✕', r: 'R1' } : { v: 'View', a: 'A', r: 'RB' }, q = this.toque;
    return t.replace(' (Tab)', q ? ' (botão de fotos, no alto)' : ` (${n.v})`).replace(' (Q)', q ? ' (botão da câmera)' :  ' (direcional para cima)').replace('Q levanta a câmera.', q ? 'O botão da câmera a levanta.' : 'Direcional para cima levanta a câmera.').replace('Tab abre o cartão, a roda amplia.', q ? 'O botão de fotos abre o cartão; dois dedos ampliam.' : `${n.v} abre o cartão, ${n.r} amplia.`).replace('[E] ', q ? '' : `[${n.a}] `);
  }
  dicas(cam, arma) { const p = this.ps, r = p ? 'R2' : 'RT', l = p ? 'L2' : 'LT'; return cam ? `${r}: fotografar · ${p ? 'L1 R1' : 'LB RB'}: zoom · ↑: guardar` : `${arma ? `${l}: mirar · ` : ''}↑: câmera · ${p ? '△' : 'Y'}: lanterna · ${p ? 'L1' : 'LB'}: correr`; }
  vibra(k, ms = 160) { if (!this.a.vibrar()) return; try { if (this.modo === 'controle') this.g?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: clamp(k, 0, 1), weakMagnitude: clamp(k * .7, 0, 1) })?.catch?.(() => {}); else if (this.toque) navigator.vibrate?.(Math.round(ms * clamp(k, .2, 1))); } catch { /* sem motor */ } }

  // --- Toque
  monta() {
    const r = this.root = document.createElement('div'); r.id = 'toque'; r.hidden = true; r.innerHTML = `<div class="manche" hidden><i></i></div>${B.map(([k, n]) => `<button type="button" tabindex="-1" data-b="${k}" aria-label="${n}"><svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg></button>`).join('')}`; document.body.append(r); this.st = r.firstElementChild; this.b = Object.fromEntries([...r.querySelectorAll('button')].map((x) => [x.dataset.b, x]));
    const v = this.vire = document.createElement('div'); v.id = 'vire'; v.hidden = true; v.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 2.5h7v12H7zM17.5 9.5h4v8h-12v-1"/></svg><p>Vire o aparelho de lado.</p><button type="button">Jogar em pé</button>'; document.body.append(v); v.querySelector('button').onclick = () => { this.emPe = true; };
    r.addEventListener('pointerdown', (e) => {
      e.preventDefault(); const b = e.target.closest('button')?.dataset.b; if (b) { this.b[b].classList.add('on'); this.aperta(b); this.dedos.set(e.pointerId, { t: 'b', b, x: e.clientX, y: e.clientY }); return; }
      if (e.clientX < innerWidth * .42 && ![...this.dedos.values()].some((d) => d.t === 'm')) { this.dedos.set(e.pointerId, { t: 'm', x: e.clientX, y: e.clientY }); this.st.hidden = false; this.st.style.left = e.clientX + 'px'; this.st.style.top = e.clientY + 'px'; alavanca(this.st, 0, 0); } else this.dedos.set(e.pointerId, { t: 'o', x: e.clientX, y: e.clientY });
    });
    r.addEventListener('pointermove', (e) => { const d = this.dedos.get(e.pointerId); if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (d.t === 'm') { const [x, y, c] = alavanca(this.st, dx, dy); Object.assign(this.an, { x, y: -y, run: c }); return; } d.x = e.clientX; d.y = e.clientY; this.a.olhar(dx * .0046, dy * .0046); }); // arrastar a partir de um botão também olha: dá para atirar e mirar com o mesmo dedo
    const up = (e) => { const d = this.dedos.get(e.pointerId); if (!d) return; this.dedos.delete(e.pointerId); if (d.t === 'm') { Object.assign(this.an, { x: 0, y: 0, run: false }); this.st.hidden = true; } if (d.t === 'b') this.b[d.b].classList.remove('on'); }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
    for (const q of [r, v]) q.addEventListener('touchstart', (e) => { if (!e.target.closest('#vire button')) e.preventDefault(); }, { passive: false });
  }
  aperta(b) { const a = this.a; ({ pausa: a.pausar, galeria: a.galeria, lanterna: a.lanterna, fogo: a.disparo, foto: a.disparo, mira: () => a.mirar(!a.mirando()), camera: a.camera, recarrega: a.recarregar, usar: a.interagir, agacha: () => { this.an.cr = !this.an.cr; }, mais: () => a.zoom(1.3), menos: () => a.zoom(1 / 1.3) })[b](); }
  // Mostra só os botões que servem agora.
  quadro() {
    const e = this.a.estado(), on = this.toque && e === 'jogo' && !this.deitar; if (this.root.hidden === on) { this.root.hidden = !on; if (!on) this.zera(); } if (this.vire.hidden === this.deitar) this.vire.hidden = !this.deitar; if (!on) return;
    const s = this.a.situacao(), q = (k, v) => { if (this.b[k].hidden === !!v) this.b[k].hidden = !v; }, only = !s.ataque; q('fogo', s.ataque || (s.arma && !s.camera)); q('foto', only && s.camera); q('mira', only && s.arma && !s.camera); q('recarrega', only && s.recarrega); q('usar', only && s.alvo); q('mais', only && s.camera); q('menos', only && s.camera); for (const k of ['camera', 'agacha', 'galeria', 'lanterna', 'pausa']) q(k, only);
    this.b.mira.setAttribute('aria-pressed', s.mirando); this.b.agacha.setAttribute('aria-pressed', this.an.cr); this.b.camera.setAttribute('aria-pressed', s.camera); this.root.classList.toggle('ataque', !!s.ataque);
  }

  // --- Controle (layout padrão dos navegadores: 0 A, 1 B, 2 X, 3 Y, 4/5 LB RB, 6/7 LT RT, 8 View, 9 Start, 10/11 analógicos, 12 a 15 direcional)
  controle(dt) {
    const g = this.g = [...(navigator.getGamepads?.() ?? [])].find((q) => q?.connected && q.buttons.length > 9); if (!g) return;
    const a = this.a, par = (i, z) => { const x = g.axes[i] || 0, y = g.axes[i + 1] || 0, m = Math.hypot(x, y), k = m < z ? 0 : Math.min(1, (m - z) / (.96 - z)) / m; return [x * k, y * k]; }, now = g.buttons.map((b) => b.pressed || b.value > .4), old = this.was, hit = (i) => now[i] && !old[i]; if (now.some((v, i) => v && !this.was[i]) || g.axes.slice(0, 4).some((v) => Math.abs(v) > .55)) { this.ps = /sony|dualsense|dualshock|playstation|054c/i.test(g.id); this.set('controle'); } if (this.modo !== 'controle') { this.was = now; return; }
    const [lx, ly] = par(0, .16), [rx, ry] = par(2, .11), dir = (h, v) => (Math.abs(h) > .6 ? 'x' + Math.sign(h) : Math.abs(v) > .6 ? 'y' + Math.sign(v) : ''), s = dir(lx, ly); this.rep = s && s === this.sWas ? (this.rep ?? 0) + dt : 0; const pulso = s && (s !== this.sWas || this.rep > .42); if (this.rep > .42) this.rep = .3; this.sWas = s; const mv = hit(13) ? 1 : hit(12) ? -1 : pulso && s[0] === 'y' ? +s.slice(1) : 0, mh = hit(15) ? 1 : hit(14) ? -1 : pulso && s[0] === 'x' ? +s.slice(1) : 0, e = a.estado(); this.was = now; const n = this.an;
    if (e === 'jogo') {
      const L = Math.hypot(lx, ly); if (hit(10)) this.corre = !this.corre; if (L < .3) this.corre = false; 
      // Olhar: inclinar pouco ajusta a mira; ir até o fim e segurar acelera, para virar de costas depressa. A saída é suavizada para não dar tranco.
      const M = Math.hypot(rx, ry), cv = M ? M ** 1.9 / M : 0; this.giro = M > .92 ? Math.min(1, (this.giro ?? 0) + dt * 2.6) : 0; const vx = rx * cv * (2.5 + 2.1 * this.giro), vy = ry * cv * 1.75 * (a.inverte?.() ? -1 : 1), s2 = 1 - Math.exp(-28 * dt); this.vx = M ? (this.vx ?? 0) + (vx - (this.vx ?? 0)) * s2 : 0; this.vy = M ? (this.vy ?? 0) + (vy - (this.vy ?? 0)) * s2 : 0;
      Object.assign(n, { x: lx, y: -ly, run: this.corre || (now[4] && !a.situacao().camera), lx: this.vx, ly: this.vy }); if (hit(1) || hit(11)) n.cr = !n.cr;
      if (now[6] !== !!this.ltWas) { this.ltWas = now[6]; a.mirar(now[6]); } if (now[7] && !this.rtWas) a.disparo(); this.rtWas = now[7]; if (a.estado() !== 'jogo') return; if (hit(0)) a.interagir(); if (hit(2)) a.recarregar(); if (hit(12)) a.camera(); if (hit(3)) a.lanterna(); if (hit(4)) a.zoom(1 / 1.3); if (hit(5)) a.zoom(1.3); if (hit(8) || hit(15)) a.galeria(); else if (hit(13)) a.modoFoto(); else if (hit(9)) a.pausar(); return;
    }
    Object.assign(n, { x: 0, y: 0, lx: 0, ly: 0, run: false }); this.corre = false; this.ltWas = now[6]; this.rtWas = now[7]; const f = document.activeElement, click = () => f?.click?.();
    if (e === 'galeria') { const G = a.album(); if (mh) G.anda(mh); if (hit(5)) G.zoom(1.4); if (hit(4)) G.zoom(1 / 1.4); if (rx || ry) { G.view.x -= rx * 700 * dt; G.view.y -= ry * 700 * dt; G.apply(); } if (hit(2) && !$('#g-cmp').disabled) $('#g-cmp').click(); if (hit(1) || hit(8) || hit(9)) a.voltar(); return; }
    if (e === 'cadeado') { const k = a.cadeado(); if (mv) k.turn(k.sel, -mv); if (mh) k.key({ code: mh < 0 ? 'ArrowLeft' : 'ArrowRight', ...nop }); if (hit(1) || hit(9)) a.voltar(); return; }
    if (e === 'boot') { if (hit(2)) $('#soft').click(); if ((hit(0) || hit(9)) && !$('#boot-ok').disabled) $('#boot-ok').click(); return; }
    if (['morte', 'fim'].includes(e)) { if (hit(0)) $('#again').click(); return; }
    const m = a.menu(); if (m.isOpen) { if (hit(9)) { if (e === 'pausa') a.continuar(); return; } if (mv) m.move(mv); if (mh && f?.type === 'range') ajusta(f, mh); if (hit(0) && f?.type !== 'range') click(); if (hit(1)) m.back(); }
  }
}
// Muda um controle deslizante ou uma lista sem mouse.
export function ajusta(f, d) { if (f.type === 'range') { const w = (f.max - f.min) / 24, st = +f.step || 1; f.value = +f.value + d * Math.max(st, Math.round(w / st) * st); f.dispatchEvent(new Event('input', { bubbles: true })); } else if (f.tagName === 'SELECT') { f.selectedIndex = clamp(f.selectedIndex + d, 0, f.options.length - 1); f.dispatchEvent(new Event('change', { bubbles: true })); } }
