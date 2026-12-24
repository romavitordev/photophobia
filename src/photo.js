// Câmera fotográfica: visor, foco, captura real da cena, leitura do que foi enquadrado e galeria.
import { pinca } from './entrada.js';
import * as THREE from 'three';
import { LAYER, clamp, damp, rayBoxes, v3 } from './util.js';
import { GRADE } from './post.js';
const PW = 1620, PH = 1080, FRAME = 0.84; // quadro 3:2 ocupa 84% da altura da tela
const $ = (s) => document.querySelector(s);

export class PhotoCamera {
  constructor(renderer, scene, cam, world, sound) {
    Object.assign(this, { r: renderer, scene, cam, W: world, snd: sound });
    this.photos = []; this.up = false; this.k = 0; this.dim = []; this.hidden = null; this.zoom = 1; this.zoomT = 1; this.charge = 1; this.lock = 0; this.flashT = 0;
    this.pc = new THREE.PerspectiveCamera(50, 1.5, .05, 60); for (const l of [LAYER.GHOST, LAYER.PHOTO]) this.pc.layers.enable(l);
    this.rt = new THREE.WebGLRenderTarget(PW, PH, { type: THREE.HalfFloatType, samples: 4 }); this.out = new THREE.WebGLRenderTarget(PW, PH);
    this.flash = new THREE.SpotLight(0xf3f6ff, 0, 22, .92, .7, 1.7); this.flash.castShadow = true; this.flash.shadow.mapSize.set(1024, 1024); this.flash.shadow.autoUpdate = false; this.flash.shadow.bias = -.0012; scene.add(this.flash, this.flash.target);
    this.qm = new THREE.ShaderMaterial({ depthTest: false, uniforms: { m: { value: this.rt.texture }, ex: { value: 1.2 }, s: { value: 0 }, old: { value: 0 } }, vertexShader: 'varying vec2 vUv;void main(){vUv=vec2(uv.x,1.-uv.y);gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `uniform sampler2D m;uniform float ex,s,old;varying vec2 vUv;${GRADE}void main(){vec3 c=grade(texture2D(m,vUv).rgb,ex);float l=dot(c,vec3(.3,.59,.11));c=mix(c,l*vec3(.98,.86,.68)*.92+.05,old);vec2 d=vUv-.5;c*=1.-dot(d,d)*.75;c+=(hash(gl_FragCoord.xy+s)-.5)*mix(.05,.09,old);gl_FragColor=vec4(c,1.);}` });
    // Fotômetro: reduz a cena já fotografada a uma grade pequena de luminância para acertar a exposição antes de revelar.
    this.mt = new THREE.WebGLRenderTarget(48, 32, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.mb = new Float32Array(48 * 32 * 4);
    this.mm = new THREE.ShaderMaterial({ depthTest: false, uniforms: { m: { value: this.rt.texture } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D m;varying vec2 vUv;void main(){float l=0.;for(int i=0;i<4;i++)for(int j=0;j<4;j++)l+=dot(min(texture2D(m,vUv+(vec2(float(i),float(j))-1.5)/vec2(192.,128.)).rgb,vec3(64.)),vec3(.2126,.7152,.0722));gl_FragColor=vec4(l/16.);}' });
    this.ms = new THREE.Scene().add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mm));
    this.qs = new THREE.Scene().add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.qm)); this.qc = new THREE.Camera();
    this.gallery = new Gallery(this);
  }
  raise(on) { if (on === this.up) return; this.up = on; this.lock = 0; this.snd.raise(); }
  aim(dir = v3()) { return this.cam.getWorldDirection(dir); }
  // Quão bem um ponto está enquadrado. null = fora do quadro/oculto.
  framed(pos, max, normal, skip) {
    this.syncCam(); const to = pos.clone().sub(this.cam.position), dist = to.length(); if (dist > max) return null; to.normalize();
    if (normal && normal.dot(to) > -.2) return null;
    const p = pos.clone().project(this.pc); if (Math.abs(p.x) > .92 || Math.abs(p.y) > .92 || p.z > 1) return null;
    if (rayBoxes(skip ? this.W.boxes.filter((b) => b !== skip) : this.W.boxes, this.cam.position, to, dist, true) < dist - .25) return null;
    return { x: p.x, y: p.y, dist };
  }
  syncCam() { this.pc.position.copy(this.cam.position); this.pc.quaternion.copy(this.cam.quaternion); this.pc.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(this.cam.fov) / 2) * FRAME)); this.pc.updateProjectionMatrix(); this.pc.updateMatrixWorld(true); }
  update(dt, ent) {
    this.k = damp(this.k, this.up ? 1 : 0, 13, dt); this.zoom = damp(this.zoom, this.up ? this.zoomT : 1, 10, dt); this.charge = Math.min(1, this.charge + dt / 2.3);
    const evf = this.k > .8; this.active = evf && this.up; if (this.active) this.cam.layers.enable(LAYER.GHOST); else this.cam.layers.disable(LAYER.GHOST);
    let hit = null; if (this.active && ent.photographable) { hit = this.framed(ent.focusPoint(), 9); if (hit && Math.hypot(hit.x * 1.5, hit.y) > .55) hit = null; }
    const was = this.lock; this.lock = clamp(this.lock + dt * (hit ? 1 / .85 : -1.6), 0, 1); if (was < 1 && this.lock === 1) this.snd.focus();
    this.flashT = Math.max(0, this.flashT - dt); this.flash.intensity = this.flashT > 0 ? 260 * Math.pow(this.flashT / .16, 2) : 0;
  }
  setFlash(on) { const d = this.aim(); this.flash.position.copy(this.cam.position).addScaledVector(v3(0, 1, 0), .09); this.flash.target.position.copy(this.cam.position).addScaledVector(d, 5); this.flash.target.updateMatrixWorld(); this.flash.updateMatrixWorld(); const L = rayBoxes(this.W.boxes, this.cam.position, d, 12, true), low = d.y < -.02 ? this.cam.position.y / -d.y : 12; this.flash.intensity = on ? clamp(9.5 * Math.pow(Math.min(L, low, this.subjectDist ?? 12), 1.9), 2.5, 600) : 0; // medição TTL
     this.flash.shadow.needsUpdate = true; }
  // Documento enquadrado: expõe para o papel ficar claro com a tinta legível. Resto: só segura o que estouraria.
  meter(doc) {
    const r = this.r, prev = r.getRenderTarget(); r.setRenderTarget(this.mt); r.render(this.ms, this.qc); r.readRenderTargetPixels(this.mt, 0, 0, 48, 32, this.mb); r.setRenderTarget(prev); const v = [];
    const hy = doc ? clamp(doc.size * .4 / (doc.dist * Math.tan(THREE.MathUtils.degToRad(this.pc.fov) / 2)), .04, 2) : 9, hx = doc ? hy / 1.5 : 9, cx = doc?.x ?? 0, cy = doc?.y ?? 0;
    for (let j = 0; j < 32; j++) for (let i = 0; i < 48; i++) if (Math.abs((i + .5) / 24 - 1 - cx) < Math.max(hx, .03) && Math.abs((j + .5) / 16 - 1 - cy) < Math.max(hy, .04)) v.push(this.mb[(j * 48 + i) * 4]);
    if (!v.length) return 1.2; v.sort((a, b) => a - b); const hi = Math.max(1e-4, v[Math.floor(v.length * (doc ? .8 : .97))]); return doc ? clamp(.95 / hi, .02, 12) : clamp(1.5 / hi, .25, 1.2);
  }
  async shoot(ent, hide = []) {
    if (!this.active || this.charge < 1) { this.snd.dry(); return null; }
    this.charge = 0; this.snd.shutter(); this.syncCam();
    const found = this.W.subjects.filter((s) => !s.off).map((s) => ({ s, f: this.framed(s.pos, s.max * (.6 + .4 * this.zoom), s.normal) })).filter((q) => q.f);
    const vulto = this.hidden?.photographable ? this.framed(this.hidden.focus, 4, null, this.W.chairBox) : null; if (vulto) for (const q of found.slice()) if (q.s.id === 'cadeira') found.splice(found.indexOf(q), 1);
    const e = ent.photographable || ent.fallen ? this.framed(ent.focusPoint(), 9) : null, locked = this.lock >= 1;
    this.subjectDist = vulto?.dist ?? e?.dist ?? Math.min(12, ...found.map((q) => q.f.dist + .3)); this.setFlash(true); const vis = hide.map((h) => [h, h.visible]); hide.forEach((h) => (h.visible = false)); ent.prePhoto?.(!!e); if (vulto) this.hidden.expose(true); const dims = this.dim.map((l) => l.intensity); this.dim.forEach((l) => (l.intensity *= .08)); // só o flash ilumina: sem a mancha da lanterna
    if (e && ent.fallen) { this.pc.lookAt(ent.pos.clone().setY(1.02)); this.pc.fov = clamp(THREE.MathUtils.radToDeg(2 * Math.atan(1.12 / e.dist)), 30, 95); this.pc.updateProjectionMatrix(); this.pc.updateMatrixWorld(true); } // a foto enquadra quem deveria estar em pé
    const d = found.find((q) => q.s.doc), blob = this.render(this.pc, 0, { size: d?.s.size, ...d?.f }); ent.postPhoto?.(); this.dim.forEach((l, i) => (l.intensity = dims[i])); if (vulto) this.hidden.expose(false); vis.forEach(([h, v]) => (h.visible = v));
    this.flashT = .16; this.lock = 0;
    const photo = { id: this.photos.length + 1, subjects: found.map((q) => ({ id: q.s.id, title: q.s.title, note: q.s.note })), kind: 'FOTO', url: null };
    if (e) photo.subjects.push({ id: ent.fallen ? 'registro' : 'presenca', title: ent.fallen ? 'Registro' : 'Presença', note: ent.fallen ? 'No visor havia um corpo destruído. Na foto há uma pessoa em pé.' : 'Não estava lá quando baixei a câmera.' });
    if (vulto) photo.subjects.push({ id: 'zelador', title: 'O velho na cadeira', note: 'Uniforme de zelador, mancha escura na cintura. A cadeira estava vazia quando levantei a câmera.' });
    this.photos.push(photo); photo.ready = blob.then((b) => { photo.url = URL.createObjectURL(b); this.gallery.refresh(); });
    return { photo, entity: e, locked, vulto };
  }
  render(cam, old, doc) { // síncrono na GPU, assíncrono na leitura
    const r = this.r, prev = r.getRenderTarget(); r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, cam);
    this.qm.uniforms.s.value = Math.random() * 100; this.qm.uniforms.old.value = old; this.qm.uniforms.ex.value = old ? 1.2 : this.meter(doc?.size ? doc : null); r.setRenderTarget(this.out); r.render(this.qs, this.qc); r.setRenderTarget(prev);
    const buf = new Uint8Array(PW * PH * 4);
    return r.readRenderTargetPixelsAsync(this.out, 0, 0, PW, PH, buf).then(() => { const c = document.createElement('canvas'); c.width = PW; c.height = PH; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(buf.buffer), PW, PH), 0, 0); this.lastCanvas = c; return new Promise((ok) => c.toBlob(ok, 'image/jpeg', .9)); });
  }
  // Foto do arquivo policial: a mesma sala, em outra época.
  async archive() {
    const c = new THREE.PerspectiveCamera(58, 1.5, .05, 60); c.position.set(5, 1.75, 7.4); c.lookAt(12.6, 1.5, 4.2); c.updateMatrixWorld(true);
    const h = new THREE.HemisphereLight(0xffffff, 0x99907f, 2.6), W = this.W, w = [W.archiveClock.visible, W.clockMark.visible]; this.scene.add(h); const fog = this.scene.fog; this.scene.fog = null; W.archiveClock.visible = true; W.clockMark.visible = false;
    const b = this.render(c, 1); this.scene.remove(h); this.scene.fog = fog; [W.archiveClock.visible, W.clockMark.visible] = w;
    this.archiveUrl = URL.createObjectURL(await b); const t = new THREE.CanvasTexture(this.lastCanvas); t.colorSpace = THREE.SRGBColorSpace; W.archivePrint.material.map = t; W.archivePrint.material.needsUpdate = true;
  }
  addArchive() { this.photos.push({ id: this.photos.length + 1, kind: 'ARQUIVO', url: this.archiveUrl, subjects: [{ id: 'arquivo', title: 'Sala 3 — fotografia do inquérito', note: 'Fui eu que anexei esta. Compare com a sala como está hoje.' }] }); this.gallery.refresh(); }
}

class Gallery {
  constructor(pc) {
    this.pc = pc; this.sel = -1; this.cmp = null; this.view = { z: 1, x: 0, y: 0 }; const st = $('#g-stage');
    st.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2); }, { passive: false });
    pinca(st, (k) => this.zoom(k)); st.addEventListener('pointerdown', (e) => { if (!e.isPrimary) return; this.drag = [e.clientX, e.clientY]; st.setPointerCapture(e.pointerId); });
    st.addEventListener('pointermove', (e) => { if (!this.drag || !e.isPrimary) return; this.view.x += e.clientX - this.drag[0]; this.view.y += e.clientY - this.drag[1]; this.drag = [e.clientX, e.clientY]; this.apply(); });
    st.addEventListener('pointerup', () => (this.drag = null));
    $('#g-in').onclick = () => this.zoom(1.4); $('#g-out').onclick = () => this.zoom(1 / 1.4);
    $('#g-cmp').onclick = () => { this.cmp = this.cmp === null ? -1 : null; this.refresh(); };
  }
  zoom(f) { this.view.z = clamp(this.view.z * f, 1, 8); if (this.view.z === 1) this.view.x = this.view.y = 0; this.apply(); }
  apply() { const v = this.view, s = $('#g-stage').getBoundingClientRect(), mx = s.width * (v.z - 1) / 2, my = s.height * (v.z - 1) / 2; v.x = clamp(v.x, -mx, mx); v.y = clamp(v.y, -my, my); document.querySelectorAll('#g-stage img').forEach((i) => (i.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.z})`)); $('#g-zoom').textContent = v.z.toFixed(1) + '×'; }
  open(on) { this.isOpen = on; $('#gallery').hidden = !on; if (on) { if (this.sel < 0) this.sel = this.pc.photos.length - 1; this.refresh(); $('#g-close').focus(); } }
  anda(d) { const n = this.pc.photos.length; if (!n) return; const i = this.cmp !== null && this.cmp >= 0 ? this.cmp : this.sel; this.pick(clamp(i + d, 0, n - 1)); $('#g-strip .on:last-of-type')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  pick(i) { if (this.cmp !== null && i !== this.sel) this.cmp = i; else { this.sel = i; this.view = { z: 1, x: 0, y: 0 }; } this.refresh(); }
  refresh() {
    if (!this.isOpen) return; const P = this.pc.photos, st = $('#g-stage'), cur = P[this.sel], tag = (p) => `${p.kind} ${String(p.id).padStart(3, '0')}`;
    $('#g-strip').replaceChildren(...P.map((p, i) => { const b = document.createElement('button'); b.className = i === this.sel || i === this.cmp ? 'on' : ''; b.setAttribute('aria-label', `Abrir ${tag(p)}`); if (p.url) { const m = new Image(); m.src = p.url; m.alt = ''; b.append(m); } b.append(tag(p)); b.onclick = () => this.pick(i); return b; }));
    st.replaceChildren(); const show = [cur, this.cmp !== null && P[this.cmp]].filter(Boolean); st.classList.toggle('two', show.length === 2);
    for (const p of show) { const d = document.createElement('div'); if (p.url) { p.vista = true; const m = new Image(); m.src = p.url; m.alt = p.subjects.map((s) => s.title).join(', ') || 'Fotografia sem registro identificado'; m.draggable = false; d.append(m); } const t = document.createElement('span'); t.textContent = tag(p); d.append(t); st.append(d); }
    if (!P.length) st.textContent = 'O cartão está vazio. Levante a câmera e fotografe.';
    const info = $('#g-info'); info.replaceChildren(); for (const p of show) { if (!p.subjects.length) { const e = document.createElement('p'); e.textContent = `${tag(p)}: nada que eu reconheça. Ainda.`; info.append(e); } for (const s of p.subjects) { const h = document.createElement('h3'), e = document.createElement('p'); h.textContent = s.title; e.textContent = s.note; info.append(h, e); } }
    const c = $('#g-cmp'); c.setAttribute('aria-pressed', this.cmp !== null); c.textContent = this.cmp === -1 ? 'Escolha a segunda foto' : this.cmp !== null ? 'Sair da comparação' : 'Comparar'; c.disabled = P.length < 2;
    const dl = $('#g-dl'); dl.hidden = !cur?.url; if (cur?.url) { dl.href = cur.url; dl.download = `photophobia-${cur.id}.jpg`; } this.apply();
  }
}
