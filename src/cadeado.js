// Cadeado antigo de tambor: quatro discos de 0 a 9 que giram de verdade. Abre sozinho quando a senha se alinha com a marca.
import * as THREE from 'three';
import { clamp, damp, v3 } from './util.js';
import { GRADE } from './post.js';
const $ = (s) => document.querySelector(s), R = .5, W = .4, GAP = .035, STEP = Math.PI / 5, X = (i) => (i - 1.5) * (W + GAP);

// Latão gasto: cor, relevo e brilho saem do mesmo desenho.
function faces() {
  const w = 320, h = 3200, mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }, [c, g] = mk(), [b, k] = mk(), rnd = (n) => Math.random() * n;
  g.fillStyle = '#8a6d3b'; g.fillRect(0, 0, w, h); k.fillStyle = '#b4b4b4'; k.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { const x = rnd(w), y = rnd(h), r = 4 + rnd(46), q = g.createRadialGradient(x, y, 0, x, y, r), t = ['60,44,24', '150,122,70', '52,66,50', '30,22,14'][i % 4]; q.addColorStop(0, `rgba(${t},${.05 + rnd(.16)})`); q.addColorStop(1, `rgba(${t},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 700; i++) { const x = rnd(w), y = rnd(h), l = 8 + rnd(70); for (const [q, s] of [[g, `rgba(205,178,120,${rnd(.35)})`], [k, `rgba(70,70,70,${rnd(.4)})`]]) { q.strokeStyle = s; q.lineWidth = .6 + (i % 3) * .5; q.beginPath(); q.moveTo(x, y); q.lineTo(x + (i % 5 - 2) * 3, y + (i % 2 ? l : -l)); q.stroke(); } }
  for (let d = 0; d < 10; d++) { const y = h - (d + .5) * h / 10; for (const [q, s, bl] of [[g, 'rgba(20,14,8,.9)', 5], [g, '#120d08', 0], [k, '#101010', 3]]) { q.save(); q.font = '400 235px "Special Elite",serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = s; q.shadowColor = s; q.shadowBlur = bl; q.translate(w / 2, y + 14); q.scale(1.05, 1); q.fillText(d, 0, 0); q.restore(); } }
  const t = (q, srgb) => { const x = new THREE.CanvasTexture(q); if (srgb) x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; x.wrapT = THREE.RepeatWrapping; return x; }; return { map: t(c, true), bump: t(b) };
}
// Anel com quinas quebradas e dez entalhes para o dedo, entre os números.
function ring(w = W, notch = .03, r = R) {
  const xs = [[-.5, -.05], [-.5, -.03], [-.44, 0], [-.3, 0], [0, 0], [.3, 0], [.44, 0], [.5, -.03], [.5, -.05]], N = 240, p = [], uv = [], ix = [];
  for (let j = 0; j <= N; j++) for (const [x, d] of xs) { const a = j / N * Math.PI * 2, e = Math.abs(((a / STEP) % 1 + 1) % 1), n = notch * Math.exp(-Math.pow(Math.min(e, 1 - e) / .055, 2)), q = r + d - n; p.push(x * w, Math.sin(a) * q, Math.cos(a) * q); uv.push(x + .5, j / N); }
  const M = xs.length; for (let j = 0; j < N; j++) for (let i = 0; i < M - 1; i++) { const a = j * M + i, b = a + M; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
export function buildLock() {
  const { map, bump } = faces(), root = new THREE.Group(), brass = () => new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 5, metalness: .82, roughness: .43, side: THREE.DoubleSide }), iron = new THREE.MeshStandardMaterial({ color: 0x39342e, metalness: .8, roughness: .5 }), dark = new THREE.MeshStandardMaterial({ color: 0x0b0907, roughness: .9 });
  const add = (g, m, x = 0, y = 0, z = 0, to = root) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o; }, rg = ring(), dials = [0, 1, 2, 3].map((i) => add(rg, brass(), X(i)));
  const core = add(new THREE.CylinderGeometry(R - .06, R - .06, 4 * (W + GAP) + .1, 40), dark); core.rotation.z = Math.PI / 2;
  const end = 2 * (W + GAP) + .17, cap = [[0, -.17], [.47, -.17], [.525, -.13], [.535, -.02], [.535, .1], [.5, .155], [.36, .175], [.33, .15], [0, .15]].map(([x, y]) => new THREE.Vector2(x, y)), cg = new THREE.LatheGeometry(cap, 64), cm = new THREE.MeshStandardMaterial({ color: 0x7d6236, bumpMap: bump, bumpScale: 1.5, metalness: .85, roughness: .46, side: THREE.DoubleSide });
  for (const s of [-1, 1]) { const c = add(cg, cm, s * end); c.rotation.z = -s * Math.PI / 2; add(new THREE.CylinderGeometry(.15, .17, .34, 24), cm, s * end, .52); const m = add(new THREE.ConeGeometry(.045, .12, 3), new THREE.MeshStandardMaterial({ color: 0xa8301f, roughness: .7 }), s * (end - .09), 0, .535); m.rotation.set(0, 0, s * Math.PI / 2); }
  const sh = new THREE.Group(), pts = [[-1, -.45], [-1, .9], [-.86, 1.32], [-.45, 1.56], [0, 1.62], [.45, 1.56], [.86, 1.32], [1, .9], [1, 0]].map(([x, y]) => v3((x + 1) * end, y, 0)); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 90, .095, 18), iron, 0, 0, 0, sh); sh.position.set(-end, .42, 0); root.add(sh); root.userData = { dials, shackle: sh }; return root;
}

export class Cadeado {
  // on: { abrir(), som(nome) }
  constructor(renderer, env, on) {
    this.r = renderer; this.on = on; this.n = [0, 1, 2, 3].map(() => Math.floor(Math.random() * 10)); this.a = this.n.map((d) => (d + .5) * STEP); this.goal = this.a.slice(); this.sel = 0; this.t = 0; this.open = 0; this.scene = new THREE.Scene(); this.scene.environment = env; this.scene.environmentIntensity = .16; this.cam = new THREE.PerspectiveCamera(30, 1, .1, 30); this.cam.position.set(0, .5, 6.4); this.cam.lookAt(0, .5, 0); this.lock = buildLock(); this.scene.add(this.lock);
    const l = this.light = new THREE.SpotLight(0xffeccc, 95, 20, .5, .8, 2); l.position.set(1.8, 2.4, 4.6); l.target.position.set(0, .1, 0); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.0006; l.shadow.normalBias = .015; const f = new THREE.PointLight(0x7f97a0, 3.5, 12); f.position.set(-3, -.6, 3); this.scene.add(l, l.target, f);
    this.mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: { value: null } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `uniform sampler2D t;varying vec2 vUv;${GRADE} void main(){vec4 c=texture2D(t,vUv);vec3 g=grade(c.rgb/max(c.a,.001),1.35);g+=(hash(gl_FragCoord.xy)-.5)*.012;gl_FragColor=vec4(g*c.a,1.-(1.-c.a)*.3);}` });
    this.qs = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); q.frustumCulled = false; this.qs.add(q); this.qc = new THREE.Camera(); this.bind();
  }
  get code() { return this.n.join(''); }
  show(code) { this.want = code; this.t = 0; this.open = 0; this.done = false; this.ok = 0; this.on_ = true; $('#pad').hidden = false; $('#pad').focus(); this.say(); }
  hide() { this.on_ = false; this.drag = null; $('#pad').hidden = true; this.rt?.dispose(); this.rt = null; }
  say() { $('#pad-n').textContent = `Disco ${this.sel + 1} de 4 no número ${this.n[this.sel]}. Senha: ${this.n.join(' ')}`; }
  settle(i, a) { const k = Math.round(a / STEP - .5); this.goal[i] = (k + .5) * STEP; this.n[i] = ((k % 10) + 10) % 10; this.say(); }
  turn(i, d) { if (this.done) return; this.sel = i; this.settle(i, this.goal[i] + d * STEP); }
  key(e) { const d = { ArrowUp: 1, KeyW: 1, ArrowDown: -1, KeyS: -1 }[e.code], s = { ArrowRight: 1, KeyD: 1, ArrowLeft: -1, KeyA: -1 }[e.code], num = /^(Digit|Numpad)\d$/.test(e.code); if (d) this.turn(this.sel, d); if (s) { this.sel = (this.sel + s + 4) % 4; this.on.som('disco'); this.say(); } if (d || s || num) e.preventDefault(); }
  pick(e) { const p = v3(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2, .5).unproject(this.cam).sub(this.cam.position).normalize(), k = (R - this.cam.position.z) / p.z, x = this.cam.position.x + p.x * k, y = this.cam.position.y + p.y * k, i = Math.round(x / (W + GAP) + 1.5); return { i: Math.abs(y) < R * 1.25 && i >= 0 && i < 4 ? i : -1, y }; }
  bind() {
    const el = $('#pad'); el.addEventListener('pointerdown', (e) => { if (e.target.closest('button') || this.done) return; const h = this.pick(e); if (h.i < 0) return; this.sel = h.i; this.drag = { i: h.i, y: h.y, a: this.goal[h.i], m: 0 }; el.setPointerCapture(e.pointerId); this.say(); });
    el.addEventListener('pointermove', (e) => { const h = this.pick(e), d = this.drag; if (!d) { if (h.i >= 0) this.sel = h.i; el.style.cursor = h.i >= 0 ? 'ns-resize' : ''; return; } d.m = Math.max(d.m, Math.abs(h.y - d.y)); if (d.m > .04) this.goal[d.i] = d.a - (h.y - d.y) / R; });
    const up = () => { const d = this.drag; if (!d) return; this.drag = null; if (d.m <= .04) this.turn(d.i, d.y >= 0 ? 1 : -1); else this.settle(d.i, this.goal[d.i]); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', (e) => { e.preventDefault(); if (this.drag || performance.now() - (this.wt || 0) < 70) return; const h = this.pick(e); if (h.i < 0) return; this.wt = performance.now(); this.turn(h.i, e.deltaY < 0 ? 1 : -1); }, { passive: false });
  }
  update(dt) {
    this.t += dt; const { dials, shackle } = this.lock.userData; let still = !this.drag;
    this.a.forEach((a, i) => { const b = damp(a, this.goal[i], this.drag?.i === i ? 40 : 17, dt); if (Math.floor(a / STEP) !== Math.floor(b / STEP)) { const certo = ((Math.floor(b / STEP) % 10) + 10) % 10 === +this.want?.[i]; this.on.som('disco', certo); this.jolt = certo ? .03 : .02; } this.a[i] = b; if (Math.abs(b - this.goal[i]) > .03) still = false; dials[i].rotation.x = b; dials[i].material.emissive.setHex(0xffb060); dials[i].material.emissiveIntensity = damp(dials[i].material.emissiveIntensity, this.sel === i && !this.done ? .02 : 0, 12, dt); });
    this.jolt = damp(this.jolt || 0, 0, 10, dt); this.lock.rotation.set(.05 + Math.sin(this.t * .9) * .008 + this.jolt, Math.sin(this.t * .6) * .025, Math.sin(this.t * .7) * .01 - this.jolt * .6); this.lock.position.y = -1.6 * Math.exp(-this.t * 7);
    if (still && !this.done && this.code === this.want && (this.ok += dt) > .3) { this.done = true; this.open = 0; this.on.som('abre'); } else if (this.code !== this.want) this.ok = 0;
    if (this.done) { this.open += dt; const k = clamp(this.open / .16, 0, 1), q = clamp((this.open - .3) / .5, 0, 1); shackle.position.y = .42 + .32 * k; shackle.rotation.y = .75 * q * q; if (this.open > 1.05 && this.on_) this.on.abrir(); } else { shackle.position.y = .42; shackle.rotation.y = 0; }
  }
  render() { // por cima do quadro do jogo, já escurecido
    const r = this.r, s = r.getDrawingBufferSize(new THREE.Vector2()); if (!this.rt || this.rt.width !== s.x || this.rt.height !== s.y) { this.rt?.dispose(); this.rt = new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType, samples: 4 }); } this.cam.aspect = s.x / s.y; this.cam.fov = s.x / s.y < 1.2 ? 36 * 1.2 / (s.x / s.y) : 36; this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
    const c = r.getClearColor(new THREE.Color()), a = r.getClearAlpha(), ac = r.autoClear; r.setRenderTarget(this.rt); r.setClearColor(0, 0); r.clear(); r.render(this.scene, this.cam); r.setRenderTarget(null); this.mat.uniforms.t.value = this.rt.texture; r.autoClear = false; r.render(this.qs, this.qc); r.autoClear = ac; r.setClearColor(c, a);
  }
}
