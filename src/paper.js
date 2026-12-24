// Documentos, quadro e manchas desenhados em canvas.
import * as THREE from 'three';
import { rng } from './util.js';
import caveat from '@fontsource/caveat/files/caveat-latin-600-normal.woff2?url';
import elite from '@fontsource/special-elite/files/special-elite-latin-400-normal.woff2?url';
const HAND = 'Caveat,cursive', TYPE = '"Special Elite","Courier New",monospace';
export const loadFonts = () => Promise.all([['Caveat', caveat], ['Special Elite', elite]].map(async ([n, u]) => document.fonts.add(await new FontFace(n, `url(${u})`).load())));
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
export const toTex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

function sheet(w, h, seed, base = '#cfc4a6') {
  const [c, g] = mk(w, h), r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() < .5 ? '70,50,25' : '255,250,230'},${r() * .07})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2); }
  for (let i = 0; i < 5; i++) { const x = r() * w, y = r() * h, R = 60 + r() * 200, gr = g.createRadialGradient(x, y, R * .3, x, y, R); gr.addColorStop(0, 'rgba(95,65,25,.05)'); gr.addColorStop(.9, 'rgba(85,55,20,.18)'); gr.addColorStop(1, 'rgba(85,55,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
  g.strokeStyle = 'rgba(60,40,20,.18)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, h * .5); g.lineTo(w, h * .502); g.stroke();
  return [c, g];
}
const wrap = (g, text, x, y, w, lh) => { for (const para of text.split('\n')) { let line = ''; for (const word of para.split(' ')) { if (g.measureText(line + word).width > w) { g.fillText(line, x, y); y += lh; line = ''; } line += word + ' '; } g.fillText(line, x, y); y += lh; } return y; };
const redact = (g, x, y, w) => { g.fillStyle = '#17130f'; g.fillRect(x, y - 20, w, 25); g.fillStyle = '#231d17'; };

// Tarjas = decisões narrativas ainda em aberto. Não preencher sem passar por docs/DECISOES.md.
export function docArquivamento() {
  const [c, g] = sheet(1024, 1448, 7); g.fillStyle = '#231d17';
  g.font = `bold 34px ${TYPE}`; g.textAlign = 'center'; g.fillText('SOLICITAÇÃO DE ENCERRAMENTO', 512, 150);
  g.textAlign = 'left'; g.font = `25px ${TYPE}`;
  g.fillText('Procedimento nº', 100, 240); redact(g, 345, 240, 210);
  g.fillText('Data:', 100, 285); redact(g, 190, 285, 260);
  g.fillText('Local: unidade escolar (interditada)', 100, 330);
  let y = wrap(g, 'Considerando suficientemente esclarecida a autoria do atentado, solicito o encerramento definitivo do caso e a dispensa de novas diligências.', 100, 430, 820, 44);
  g.fillText('Apontado como autor:', 100, y + 24); redact(g, 425, y + 24, 330);
  y = wrap(g, 'Informo não haver necessidade de revisão por outra equipe. A interferência de terceiros apenas atrasaria uma conclusão que já é evidente.', 100, y + 110, 820, 44);
  g.fillText('Investigador responsável:', 100, y + 90);
  g.strokeStyle = '#1b2a55'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(480, y + 100);
  for (let i = 0; i < 46; i++) g.lineTo(480 + i * 7.6, y + 82 + Math.sin(i * 1.25) * (34 - i * .5) + Math.cos(i * .6) * 9); g.stroke();
  g.beginPath(); g.moveTo(470, y + 122); g.lineTo(840, y + 108); g.stroke();
  // Anotação minúscula: só é legível ampliando a foto.
  g.save(); g.translate(610, 1372); g.rotate(-.035); g.font = `27px ${HAND}`; g.fillStyle = '#6d1712'; g.fillText('Ainda havia diligências pendentes.', 0, 0); g.fillText('Ele não quis esperar.', 0, 25); g.restore();
  g.save(); g.translate(765, 235); g.rotate(-.2); g.strokeStyle = g.fillStyle = 'rgba(130,25,20,.62)'; g.lineWidth = 6; g.strokeRect(-130, -42, 260, 74); g.font = `bold 40px ${TYPE}`; g.textAlign = 'center'; g.fillText('ENCERRADO', 0, 10); g.restore();
  return toTex(c);
}
export function docAviso() {
  const [c, g] = sheet(1024, 1300, 19, '#d6d0bb'); g.fillStyle = '#1c1a18';
  g.font = `bold 50px ${TYPE}`; g.fillText('AVISO INTERNO', 110, 170); g.font = `33px ${TYPE}`;
  wrap(g, 'O segredo do cadeado da diretoria foi trocado.\n\nQuem precisar entrar: está anotado no quadro da sala 3.\n\nPor favor, APAGUEM depois de usar.', 110, 290, 800, 56);
  g.font = `52px ${HAND}`; g.fillStyle = '#22315f'; g.save(); g.translate(330, 1020); g.rotate(-.06); g.fillText('já apaguei!', 0, 0); g.restore();
  return toTex(c);
}
export function chalk(code) { // resíduo de giz: invisível a olho nu, revelado pelo flash
  const [c, g] = mk(1024, 512), r = rng(3);
  g.font = `250px ${HAND}`; g.textAlign = 'center';
  for (let k = 0; k < 7; k++) { g.fillStyle = 'rgba(215,222,216,.13)'; g.fillText(code.split('').join(' '), 512 + r() * 12, 330 + r() * 12); }
  g.font = `84px ${HAND}`; g.fillStyle = 'rgba(215,222,216,.5)'; g.fillText('diretoria', 480, 100); for (let i = 0; i < 9; i++) { const x = r() * 900, y = 120 + r() * 260; const q = g.createLinearGradient(x, y, x + 260, y); q.addColorStop(0, 'rgba(200,210,204,0)'); q.addColorStop(.5, 'rgba(200,210,204,.09)'); q.addColorStop(1, 'rgba(200,210,204,0)'); g.fillStyle = q; g.fillRect(x, y, 260, 60); }
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 26000; i++) { g.fillStyle = `rgba(0,0,0,${r() * .8})`; g.fillRect(r() * 1024, r() * 512, 1 + r() * 4, 1 + r() * 3); }
  return toTex(c);
}
export function smears() {
  const [c, g] = mk(2048, 768), r = rng(11);
  g.fillStyle = '#1d2b25'; g.fillRect(0, 0, 2048, 768); g.lineCap = 'round';
  for (let i = 0; i < 110; i++) { g.strokeStyle = `rgba(190,205,195,${.012 + r() * .03})`; g.lineWidth = 30 + r() * 70; g.beginPath(); const x = r() * 2048, y = r() * 768; g.moveTo(x, y); g.quadraticCurveTo(x + r() * 300, y - 100 + r() * 200, x + 200 + r() * 400, y + r() * 120 - 60); g.stroke(); }
  return toTex(c);
}
export function stain(seed) {
  const [c, g] = mk(512, 512), r = rng(seed);
  for (let i = 0; i < 26; i++) { const x = 130 + r() * 250, y = 60 + r() * 160, h = 80 + r() * 260, w = 14 + r() * 60; const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, 'rgba(24,17,9,.2)'); q.addColorStop(1, 'rgba(24,17,9,0)'); g.fillStyle = q; g.beginPath(); g.ellipse(x, y + h / 2, w / 2, h / 2, 0, 0, 7); g.fill(); }
  const t = toTex(c); return t;
}
export function plate(text, w = 512, h = 160) {
  const [c, g] = mk(w, h); g.fillStyle = '#b9b7a8'; g.fillRect(0, 0, w, h); g.fillStyle = '#22241f'; g.textAlign = 'center'; g.font = `bold ${h * .42}px Arial,sans-serif`; g.fillText(text, w / 2, h * .65);
  const r = rng(text.length); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(60,42,22,${r() * .2})`; g.fillRect(r() * w, r() * h, r() * 9, r() * 4); } return toTex(c);
}
export function tape() { const [c, g] = mk(1024, 64), r = rng(9); g.fillStyle = '#b89a2c'; g.fillRect(0, 0, 1024, 64); g.fillStyle = '#15130f'; g.fillRect(0, 0, 1024, 5); g.fillRect(0, 59, 1024, 5); g.font = 'bold 38px Arial,sans-serif'; g.fillText('ÁREA INTERDITADA   •   NÃO ULTRAPASSE   •', 12, 46); for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(40,28,14,${r() * .3})`; g.fillRect(r() * 1024, r() * 64, r() * 14, r() * 4); } return toTex(c); }
export function marker(n) { const [c, g] = mk(128, 152), r = rng(n); g.fillStyle = '#c2a22a'; g.fillRect(0, 0, 128, 152); g.fillStyle = '#12110e'; g.font = 'bold 104px Arial,sans-serif'; g.textAlign = 'center'; g.fillText(n, 64, 108); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(45,32,16,${r() * .3})`; g.fillRect(r() * 128, r() * 152, r() * 7, r() * 4); } return toTex(c); }
export function puddle(seed) { const [c, g] = mk(256, 256), r = rng(seed); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); g.filter = 'blur(7px)'; g.fillStyle = '#fff'; for (let i = 0; i < 11; i++) { g.beginPath(); g.ellipse(128 + (r() - .5) * 110, 128 + (r() - .5) * 90, 18 + r() * 44, 12 + r() * 32, r() * 3, 0, 7); g.fill(); } return new THREE.CanvasTexture(c); }
export function cookie() { // facho de lanterna com anéis e imperfeições
  const [c, g] = mk(512, 512), r = rng(5); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512);
  const q = g.createRadialGradient(256, 256, 0, 256, 256, 250);
  [[0, 255], [.16, 235], [.24, 165], [.3, 180], [.55, 90], [.8, 38], [1, 0]].forEach(([s, v]) => q.addColorStop(s, `rgb(${v},${v},${v})`));
  g.fillStyle = q; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(0,0,0,${r() * .12})`; g.lineWidth = 1 + r() * 9; g.beginPath(); g.arc(256 + r() * 14, 256 + r() * 14, 20 + r() * 220, r() * 6, r() * 6 + 2); g.stroke(); }
  const t = new THREE.CanvasTexture(c); return t;
}
export function ammoBox() { // rótulo sem marca: tampa em cima, lateral na faixa de baixo
  const [c, g] = mk(1024, 724), r = rng(77); g.fillStyle = '#7d2f22'; g.fillRect(0, 0, 1024, 724); g.fillStyle = '#c9bd9c'; g.fillRect(0, 70, 1024, 330); g.fillRect(0, 548, 1024, 128); g.fillStyle = '#1d1a16'; g.textAlign = 'center';
  g.font = 'bold 190px "Arial Narrow",Arial,sans-serif'; g.fillText('9 mm', 512, 270); g.font = 'bold 54px "Arial Narrow",Arial,sans-serif'; g.fillText('50 CARTUCHOS', 512, 350); g.font = 'bold 92px "Arial Narrow",Arial,sans-serif'; g.fillText('9 mm  ·  50 CARTUCHOS', 512, 645);
  for (let i = 0; i < 2600; i++) { g.fillStyle = r() < .5 ? `rgba(30,20,12,${r() * .3})` : `rgba(210,195,160,${r() * .18})`; g.fillRect(r() * 1024, r() * 724, r() * 26, r() * 5); } return toTex(c);
}
