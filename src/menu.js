// Tela inicial e pausa: sinal de fita estragada. O chiado existe só aqui; no jogo a visão é natural.
import * as save from './save.js';
const $ = (s) => document.querySelector(s), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const time = (s) => `${Math.floor(s / 60)} min`;

export class Menu {
  // on: { novo, carregar(slot), salvar(slot), continuar, sair, podeSalvar() -> motivo|null, opcoes, som, objetivos }
  constructor(on) {
    this.on = on; this.root = $('#menu'); this.nav = $('#m-nav'); this.mode = 'menu'; this.soft = false; this.burst = 0; this.next = 1.2; this.hit = 0; this.urls = [];
    this.snow = $('#snow'); this.snow.width = 320; this.snow.height = 180; this.g = this.snow.getContext('2d'); this.img = this.g.createImageData(320, 180); this.sT = 0;
    this.root.addEventListener('keydown', (e) => this.key(e)); this.nav.addEventListener('mouseover', (e) => { const b = e.target.closest('button'); if (b && !b.disabled && b !== document.activeElement) b.focus(); }); this.nav.addEventListener('focusin', () => this.on.som('passa'));
  }
  async open(mode) { this.mode = mode; this.root.hidden = this.snow.hidden = false; this.root.dataset.mode = mode; await this.show('raiz'); }
  close() { this.root.hidden = this.snow.hidden = true; }
  get isOpen() { return !this.root.hidden; }
  move(d) { const bs = [...this.nav.querySelectorAll('button:not(:disabled),input')], i = bs.indexOf(document.activeElement); bs[(i + d + bs.length) % bs.length]?.focus(); }
  back() { if (this.view !== 'raiz') this.show('raiz'); else if (this.mode === 'pausa') this.on.continuar(); }
  key(e) {
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.code];
    if (d) { if (document.activeElement?.type === 'radio') return; e.preventDefault(); this.move(d); }
    if (e.code === 'Escape') { e.stopPropagation(); this.back(); }
  }
  item(label, fn, { off, note } = {}) { const b = el('button', 'item', label); b.dataset.t = label; b.disabled = !!off; if (note) b.append(el('small', '', note)); b.onclick = () => { this.on.som('escolhe'); this.kick(.22); fn(); }; return b; }
  async show(view, arg) {
    this.view = view; const n = this.nav, saves = await save.list(); if (this.view !== view) return; this.urls.forEach((u) => URL.revokeObjectURL(u)); this.urls = []; const pausa = this.mode === 'pausa', voltar = () => this.item('Voltar', () => this.show('raiz'));
    let out = [];
    if (view === 'raiz') {
      const last = saves.slice().sort((a, b) => b.when - a.when)[0], motivo = pausa && this.on.podeSalvar();
      out = pausa ? [this.item('Voltar ao jogo', this.on.continuar), this.item('Salvar jogo', () => this.show('salvar'), { off: motivo, note: motivo })] : [last && this.item('Continuar', () => this.on.carregar(last.slot), { note: this.on.objetivos[last.step] }), this.item('Novo jogo', () => (saves.some((s) => s.slot === 'auto') ? this.show('confirma', { t: 'Começar de novo substitui o salvamento automático. Os espaços 1, 2 e 3 continuam.', sim: 'Começar de novo', fn: this.on.novo }) : this.on.novo()))];
      if (pausa) out.push(this.item('Modo foto', this.on.foto));
      out.push(this.item('Carregar jogo', () => this.show('carregar'), { off: !saves.length }), this.item('Opções', () => this.show('opcoes')), this.item('Controles', () => this.show('controles')));
      if (pausa) out.push(this.item('Sair para a tela inicial', () => this.show('confirma', { t: 'O que você fez depois do último salvamento será perdido.', sim: 'Sair', fn: this.on.sair })));
    }
    if (view === 'confirma') out = [el('p', 'msg', arg.t), this.item(arg.sim, arg.fn), voltar()];
    if (view === 'carregar' || view === 'salvar') {
      out.push(el('h2', '', view === 'salvar' ? 'Salvar jogo' : 'Carregar jogo'));
      for (const slot of save.SLOTS) {
        if (view === 'salvar' && slot === 'auto') continue; const s = saves.find((q) => q.slot === slot), row = el('div', 'slot'), b = el('button', 'item'), th = el('span', 'th'), tx = el('span', 'tx'), ph = s?.photos.at(-1);
        if (ph) { const m = new Image(); this.urls.push(m.src = URL.createObjectURL(ph.blob)); m.alt = ''; th.append(m); }
        tx.append(el('b', '', slot === 'auto' ? 'Automático' : `Espaço ${slot}`), el('small', '', s ? this.on.objetivos[s.step] : 'Vazio')); if (s) tx.append(el('small', 'q', `${new Date(s.when).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })} · ${time(s.time)} · ${s.photos.length} foto${s.photos.length === 1 ? '' : 's'}`));
        b.append(th, tx); b.dataset.slot = slot; b.disabled = view === 'carregar' && !s; b.onclick = () => { this.on.som('escolhe'); this.kick(.22); const go = () => (view === 'carregar' ? this.on.carregar(slot) : this.on.salvar(slot)); if (view === 'salvar' && s) this.show('confirma', { t: `Substituir o que está no Espaço ${slot}?`, sim: 'Substituir', fn: go }); else if (view === 'carregar' && pausa) this.show('confirma', { t: 'O que você fez depois do último salvamento será perdido.', sim: 'Carregar', fn: go }); else go(); };
        row.append(b); if (s && view === 'carregar') { const x = el('button', 'x', 'Apagar'); x.setAttribute('aria-label', `Apagar ${slot === 'auto' ? 'salvamento automático' : `Espaço ${slot}`}`); x.onclick = () => this.show('confirma', { t: 'Apagar este salvamento? Não dá para desfazer.', sim: 'Apagar', fn: async () => { await save.erase(slot); this.show((await save.list()).length ? 'carregar' : 'raiz'); } }); row.append(x); }
        out.push(row);
      }
      out.push(voltar());
    }
    if (view === 'opcoes') out = [el('h2', '', 'Opções'), $('#t-opcoes').content.cloneNode(true), voltar()];
    if (view === 'controles') out = [el('h2', '', 'Controles'), $('#t-controles').content.cloneNode(true), voltar()];
    if (view === 'aviso') out = [el('p', 'msg', arg), voltar()];
    n.replaceChildren(...out.filter(Boolean)); if (view === 'opcoes') this.on.opcoes(n); n.querySelector('button:not(:disabled)')?.focus();
  }
  kick(d) { if (!this.soft) { this.burst = Math.max(this.burst, d); this.on.som('falha'); } }
  // Devolve o quanto o sinal está quebrado agora (0 a 1). Falhas espaçadas: nunca mais de três por segundo.
  update(dt) {
    this.next -= dt; if (this.next <= 0) { this.next = 2.4 + Math.random() * 4.6; this.kick(.16 + Math.random() * .34); }
    this.burst = this.soft ? 0 : Math.max(0, this.burst - dt); const on = this.burst > 0; if (on !== this.was) { this.was = on; this.root.classList.toggle('gl', on); this.root.style.setProperty('--gx', `${(Math.random() - .5) * 34}px`); this.root.style.setProperty('--gy', `${10 + Math.random() * 60}%`); }
    if ((this.sT -= dt) <= 0) { this.sT = this.soft ? .12 : .045; const d = this.img.data; for (let y = 0; y < 180; y++) { const streak = Math.random() < (on ? .1 : .012); for (let x = 0; x < 320; x++) { const i = (y * 320 + x) * 4, v = streak ? 150 + Math.random() * 105 : Math.random() * 190; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = streak ? 190 : 255; } } this.g.putImageData(this.img, 0, 0); this.snow.style.opacity = this.soft ? .05 : on ? .26 : .11; }
    return on ? 1 : 0;
  }
}
