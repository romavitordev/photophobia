// Modo foto: jogo congelado, câmera livre, luzes de estúdio e revelação própria. Separado da câmera do personagem.
// A imagem é a média de dezenas de renders. Cada um sorteia um ponto da lente, da luz e do tempo de exposição:
// daí saem de uma vez profundidade de campo, sombra suave, rastro de longa exposição e antisserrilhado.
import * as THREE from 'three';
import { clamp, pushOut, v3 } from './util.js';
import { GRADE } from './post.js';
const $ = (s) => document.querySelector(s), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
export const SHUTTER = [[1 / 1000, '1/1000'], [1 / 250, '1/250'], [1 / 60, '1/60'], [1 / 30, '1/30'], [1 / 15, '1/15'], [1 / 8, '1/8'], [1 / 4, '1/4'], [1 / 2, '1/2'], [1, '1 s'], [2, '2 s'], [4, '4 s']];
export const STOPS = [1.2, 1.4, 2, 2.8, 4, 5.6, 8, 11, 16, 22];
export const FILTERS = ['Nenhum', 'Preto e branco', 'Noir', 'Arquivo policial', 'Filme vencido', 'Prata retida', 'Instantânea', 'Cianótipo', 'Infravermelho', 'Fita VHS'];
export const GRIDS = ['Nenhuma', 'Terços', 'Proporção áurea', 'Espiral áurea', 'Diagonais', 'Triângulos', 'Centro', 'Quadriculado'];
const RATIOS = [['Tela', 0], ['16:9', 16 / 9], ['3:2', 1.5], ['4:3', 4 / 3], ['1:1', 1], ['4:5', .8], ['9:16', 9 / 16], ['2,39:1', 2.39]], MOVES = ['Tripé', 'Na mão', 'Panorâmica', 'Zoom'], KINDS = { ring: 'Ring light', soft: 'Softbox', spot: 'Refletor', bulb: 'Lâmpada' };
const DEF = { mm: 35, roll: 0, stop: 3, focus: 3, peak: false, shutter: 2, move: 0, ev: 0, contrast: 0, sat: 0, temp: 6500, tint: 0, vig: .25, grain: .15, ca: 0, filter: 0, mix: 1, fog: 1, torch: 1, grid: 1, ratio: 0 };
// Cor aproximada de um corpo negro, em linear.
export function kelvin(k) { const t = k / 100, c = new THREE.Color(), r = t <= 66 ? 255 : 329.7 * (t - 60) ** -.1332, g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * (t - 60) ** -.0755, b = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04; return c.setRGB(clamp(r, 0, 255) / 255, clamp(g, 0, 255) / 255, clamp(b, 0, 255) / 255, THREE.SRGBColorSpace); }

export class ModoFoto {
  // env: { renderer, scene, cam, W, torch, hide: [objetos], actors: () => [], onExit, high, soft, snd }
  constructor(env) {
    Object.assign(this, env); this.r = env.renderer; this.o = { ...DEF }; this.keys = {}; this.lights = []; this.sel = 0; this.tab = 'camera'; this.view = new THREE.PerspectiveCamera(50, 1, .03, 60); this.pos = v3(); this.yaw = this.pitch = 0; this.root = $('#foto');
    const qv = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fs = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms, vertexShader: qv, fragmentShader });
    this.mAdd = fs({ a: { value: null }, b: { value: null }, k: { value: 1 } }, 'uniform sampler2D a,b;uniform float k;varying vec2 vUv;void main(){vec3 s=min(texture2D(b,vUv).rgb,vec3(24.));gl_FragColor=vec4(mix(texture2D(a,vUv).rgb,s,k),1.);}');
    this.mZ = fs({ d: { value: null }, uv0: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2(.03, 60) } }, 'uniform sampler2D d;uniform vec2 uv0,nf;void main(){float z=texture2D(d,uv0).r*2.-1.;gl_FragColor=vec4(2.*nf.x*nf.y/(nf.y+nf.x-z*(nf.y-nf.x)));}');
    this.mOut = fs({ m: { value: null }, d: { value: null }, nf: { value: new THREE.Vector2(.03, 60) }, px: { value: new THREE.Vector2() }, wb: { value: v3(1, 1, 1) }, ex: { value: 1.5 }, contrast: { value: 0 }, sat: { value: 0 }, vig: { value: 0 }, grain: { value: 0 }, ca: { value: 0 }, mixk: { value: 1 }, filt: { value: 0 }, peak: { value: 0 }, focus: { value: 3 }, coc: { value: 0 }, seed: { value: 0 }, asp: { value: 1.5 }, flip: { value: 0 } }, `
      uniform sampler2D m,d;uniform vec2 nf,px;uniform vec3 wb;uniform float ex,contrast,sat,vig,grain,ca,mixk,peak,focus,coc,seed,asp,flip;uniform int filt;varying vec2 vUv;${GRADE}
      vec3 g(vec2 u){return grade(texture2D(m,u).rgb*wb,ex);} float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));} vec3 ov(vec3 a,vec3 b){return mix(2.*a*b,1.-2.*(1.-a)*(1.-b),step(.5,a));}
      vec3 look(vec3 c,vec2 u){float l=lum(c);
        if(filt==1)return vec3(l);
        if(filt==2){l=smoothstep(.06,.72,dot(c,vec3(.5,.4,.1)));return vec3(l)*vec3(.98,.99,1.);}
        if(filt==3)return mix(vec3(.11,.075,.045),vec3(.93,.84,.68),pow(l,.88));
        if(filt==4){c=mix(vec3(l),c,.72);c=pow(max(c,0.),vec3(.88,1.,1.12));return c*vec3(1.04,.98,.82)+vec3(.045,.012,.05)*(1.-l);}
        if(filt==5){vec3 b=mix(vec3(l),c,.38);return ov(b,vec3(l)*.55+.225);}
        if(filt==6){c=mix(vec3(l),c,.85);return mix(vec3(.09,.085,.11),vec3(.98,.95,.86),smoothstep(-.02,1.03,c));}
        if(filt==7)return mix(vec3(.015,.06,.17),vec3(.88,.95,.97),pow(l,.92));
        if(filt==8){float h=clamp(c.g*1.5-c.b*.35+c.r*.25,0.,1.);return mix(vec3(h),vec3(h,h*.62,h*.72),.35);}
        if(filt==9){float s=sin(u.y*900.)*.035;c=mix(vec3(l),c,.65)+vec3(.02,.0,.035);c+=(hash(vec2(floor(u.y*240.),floor(u.x*160.)+seed))-.5)*.09;return c-s;}
        return c;}
      void main(){vec2 u=vec2(vUv.x,mix(vUv.y,1.-vUv.y,flip)),q=u-.5; if(filt==9)u.x+=(hash(vec2(floor(u.y*240.),seed))-.5)*.0035*mixk+smoothstep(.03,0.,abs(u.y-.07))*(hash(vec2(floor(u.y*300.),seed+3.))-.5)*.05*mixk;
        float a=ca*.012+(filt==9?.0045*mixk:0.); vec3 c=vec3(g(u+q*a).r,g(u).g,g(u-q*a).b); c=(c-.42)*(1.+contrast*.9)+.42; float l=lum(c); c=mix(vec3(l),c,1.+sat); c=clamp(c,0.,1.); c=mix(c,clamp(look(c,u),0.,1.),mixk);
        float r=dot(q*vec2(asp,1.),q*vec2(asp,1.))/(.25*asp*asp+.25); c*=1.-vig*smoothstep(.12,1.05,r)*.95; float n=hash(gl_FragCoord.xy+seed*31.)+hash(gl_FragCoord.xy*.5+seed*17.)-1.; c+=n*grain*.2*(1.-.55*lum(c));
        if(peak>.5){float z0=texture2D(d,u).r*2.-1.,z=2.*nf.x*nf.y/(nf.y+nf.x-z0*(nf.y-nf.x)); float e=length(vec2(lum(g(u+vec2(px.x,0.)))-lum(g(u-vec2(px.x,0.))),lum(g(u+vec2(0.,px.y)))-lum(g(u-vec2(0.,px.y))))); float inF=1.-smoothstep(.6,1.6,abs(1.-focus/z)*coc); c=mix(c*.8,vec3(1.,.16,.08),inF*smoothstep(.035,.09,e)); }
        gl_FragColor=vec4(c,1.);}`);
    this.qs = new THREE.Scene(); this.qm = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mAdd); this.qm.frustumCulled = false; this.qs.add(this.qm); this.qc = new THREE.Camera(); this.z1 = new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType, depthBuffer: false });
    // Três luzes reservadas: criar na hora obrigaria a recompilar todos os materiais a cada clique.
    this.pool = [0, 1, 2].map(() => { const l = new THREE.SpotLight(0xffffff, 0, 30, 1, .9, 2); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.camera.near = .08; l.shadow.bias = -.0012; l.shadow.normalBias = .012; const g = new THREE.Group(); g.visible = l.visible = false; this.scene.add(l, l.target, g); return { l, g }; });
    this.bind();
  }
  quad(m, to) { this.qm.material = m; this.r.setRenderTarget(to); this.r.render(this.qs, this.qc); }
  alloc(w, h) {
    this.free(); const depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType); this.w = w; this.h = h; this.s = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthTexture }); const f = () => new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.A = f(); this.B = f(); this.n = 0;
    if (!this.r.extensions.has('OES_texture_float_linear')) for (const t of [this.A, this.B]) t.texture.minFilter = t.texture.magFilter = THREE.NearestFilter;
  }
  free() { for (const t of [this.s, this.A, this.B]) t?.dispose(); this.s?.depthTexture?.dispose(); this.s = this.A = this.B = null; }
  get ratio() { return RATIOS[this.o.ratio][1] || innerWidth / innerHeight; }
  // Quadro da foto dentro da janela, na proporção escolhida.
  layout() {
    const clean = this.root.classList.contains('limpo'), W = innerWidth - (clean ? 0 : this.root.querySelector('aside').offsetWidth), H = innerHeight, a = this.ratio, w = Math.min(W, H * a), h = w / a, f = $('#f-quadro'); f.style.left = `${W / 2}px`; f.style.width = `${w}px`; f.style.height = `${h}px`; const pr = this.r.getPixelRatio(); this.alloc(Math.max(2, Math.round(w * pr)), Math.max(2, Math.round(h * pr))); this.box = { x: Math.round((W - w) / 2), y: Math.round((H - h) / 2), w: Math.round(w), h: Math.round(h) }; this.drawGrid(); this.dirty();
  }
  clean(v = !this.root.classList.contains('limpo')) { this.root.classList.toggle('limpo', v); if (!this.busy) this.layout(); if (v) this.note('H mostra os controles de novo.', 3); }
  dirty() { this.n = 0; }

  async enter() {
    const c = this.cam; this.on = true; this.pos.copy(c.position); const e = new THREE.Euler().setFromQuaternion(c.quaternion, 'YXZ'); this.yaw = e.y; this.pitch = e.x; this.origin = this.pos.clone(); this.o.mm = Math.round(12 / Math.tan(THREE.MathUtils.degToRad(c.fov / 2))); this.o.roll = 0;
    this.was = { vis: this.hide.map((h) => h.visible), torch: this.torch.intensity, fog: this.scene.fog.density, act: this.actors().map((a) => ({ a, p: a.b.root.position.clone() })) }; this.hide.forEach((h) => (h.visible = false)); this.root.hidden = false; this.root.classList.remove('limpo'); this.note('Montando o estúdio…'); this.build();
    await new Promise((ok) => setTimeout(ok, 30)); this.pool.forEach((p) => (p.l.visible = true)); this.layout(); this.apply(); await this.r.compileAsync(this.scene, this.view); if (!this.on) return; this.note('Arraste para olhar. W A S D anda, E e Q sobem e descem.', 5); this.focusAt(.5, .5, true);
  }
  exit() { this.on = false; this.hide.forEach((h, i) => (h.visible = this.was.vis[i])); this.torch.intensity = this.was.torch; this.scene.fog.density = this.was.fog; for (const { a, p } of this.was.act) a.b.root.position.copy(p); this.pool.forEach((p) => { p.l.visible = p.g.visible = false; }); this.free(); this.root.hidden = true; this.keys = {}; this.r.setRenderTarget(null); this.r.setViewport(0, 0, innerWidth, innerHeight); this.r.setScissorTest(false); this.onExit(); }

  // --- Luzes
  addLight(kind) {
    if (this.lights.length >= 3) return this.note('No máximo três luzes.', 2.5); const d = this.dir(); const pt = this.pos.clone(); this.lights.push({ kind, pos: pt, aim: pt.clone().addScaledVector(d, Math.max(1, Math.min(this.o.focus, 6))), power: .45, size: kind === 'soft' ? .9 : kind === 'ring' ? .45 : kind === 'bulb' ? .06 : .12, k: kind === 'bulb' ? 2700 : 5600, color: '#ffffff', show: false }); this.sel = this.lights.length - 1; this.apply(); this.build(); this.note(`${KINDS[kind]} no lugar da câmera. Mova a câmera para ver o efeito.`, 4);
  }
  gear(p, q) { // equipamento visível na cena
    p.g.clear(); if (!q?.show) { p.g.visible = false; return; } const c = kelvin(q.k).multiply(new THREE.Color(q.color)), em = new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(1 + q.power * 4), side: THREE.DoubleSide, fog: false }), dk = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: .6 });
    if (q.kind === 'ring') { p.g.add(new THREE.Mesh(new THREE.TorusGeometry(q.size / 2, .022, 12, 64), em)); const b = new THREE.Mesh(new THREE.TorusGeometry(q.size / 2, .03, 12, 64), dk); b.position.z = -.016; p.g.add(b); } else if (q.kind === 'soft') { p.g.add(new THREE.Mesh(new THREE.PlaneGeometry(q.size, q.size * .7), em)); const b = new THREE.Mesh(new THREE.CylinderGeometry(q.size * .62, .07, .28, 4, 1, true), dk); b.material.side = THREE.DoubleSide; b.rotation.set(Math.PI / 2, Math.PI / 4, 0); b.scale.set(1, 1, .72); b.position.z = -.15; p.g.add(b); } else p.g.add(new THREE.Mesh(new THREE.SphereGeometry(Math.max(.03, q.size / 2), 20, 14), em));
    p.g.position.copy(q.pos); p.g.lookAt(q.aim); p.g.visible = true;
  }
  apply() { // opções -> cena
    this.pool.forEach((p, i) => { const q = this.lights[i]; if (!q) { p.l.intensity = 0; p.g.visible = false; return; } p.l.color.copy(kelvin(q.k)).multiply(new THREE.Color(q.color)); p.l.intensity = Math.pow(q.power, 2) * (q.kind === 'bulb' ? 60 : 130); p.l.angle = { ring: .95, soft: 1.05, spot: .32, bulb: 1.45 }[q.kind]; p.l.penumbra = q.kind === 'spot' ? .35 : 1; p.l.position.copy(q.pos); p.l.target.position.copy(q.aim); p.l.target.updateMatrixWorld(); this.gear(p, q); });
    this.torch.intensity = this.was.torch * this.o.torch; this.scene.fog.density = this.was.fog * this.o.fog; this.dirty();
  }

  // --- Câmera
  dir() { return v3(0, 0, -1).applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ')); }
  get lens() { return this.o.mm / 1000 / STOPS[this.o.stop] / 2 * 1.8; }
  pose(i, pinhole) { // posição da câmera na amostra i
    const v = this.view, o = this.o, T = SHUTTER[o.shutter][0], tau = halton(i + 1, 5) - .5, u = halton(i + 1, 2), w = halton(i + 1, 3); let mm = o.mm, y = this.yaw, p = this.pitch, r = THREE.MathUtils.degToRad(o.roll); const L = Math.min(1, T);
    if (o.move === 1) { const a = Math.min(.09, T * .055); y += Math.sin(tau * 5.1) * a; p += Math.sin(tau * 7.3 + 1) * a * .7 - Math.sin(1) * a * .7; r += Math.sin(tau * 4) * a * .5; } if (o.move === 2) y += tau * Math.min(.55, T * .5); if (o.move === 3) mm *= 1 + tau * L * .7;
    v.aspect = this.ratio; v.fov = THREE.MathUtils.radToDeg(2 * Math.atan(12 / mm)); v.updateProjectionMatrix(); v.position.copy(this.pos); v.rotation.set(p, y, r, 'YXZ'); v.updateMatrixWorld(); const R = pinhole ? 0 : this.lens * Math.sqrt(u), th = w * Math.PI * 2, dx = R * Math.cos(th), dy = R * Math.sin(th), P = v.projectionMatrix.elements;
    if (R) { const e = v.matrixWorld.elements; v.position.x += e[0] * dx + e[4] * dy; v.position.y += e[1] * dx + e[5] * dy; v.position.z += e[2] * dx + e[6] * dy; P[8] = -P[0] * dx / o.focus; P[9] = -P[5] * dy / o.focus; v.updateMatrixWorld(); }
    P[8] += (halton(i + 1, 7) - .5) * 2 / this.w; P[9] += (halton(i + 1, 11) - .5) * 2 / this.h; v.projectionMatrixInverse.copy(v.projectionMatrix).invert(); return { T, tau };
  }
  sample() {
    const i = this.n, { T, tau } = this.pose(i, false);
    // luz de área: cada amostra sai de um ponto do softbox ou do anel
    this.lights.forEach((q, k) => { const l = this.pool[k].l, a = halton(i + 1 + k * 13, 2), b = halton(i + 1 + k * 13, 3), d = q.aim.clone().sub(q.pos).normalize(), s = v3().crossVectors(d, Math.abs(d.y) > .95 ? v3(1, 0, 0) : v3(0, 1, 0)).normalize(), up = v3().crossVectors(s, d); let x, y; if (q.kind === 'soft') { x = (a - .5) * q.size; y = (b - .5) * q.size * .7; } else { const r = q.kind === 'ring' ? q.size / 2 : Math.sqrt(b) * q.size / 2; x = Math.cos(a * 6.2832) * r; y = Math.sin(a * 6.2832) * r; } l.position.copy(q.pos).addScaledVector(s, x).addScaledVector(up, y).addScaledVector(d, q.show ? .05 : 0); });
    // quem estava andando deixa rastro na longa exposição
    for (const { a, p } of this.was.act) if (a.speed > .05) { const s = a.speed * (tau + .5) * Math.min(T, 1.2); a.b.root.position.set(p.x + Math.sin(a.yaw) * s, p.y, p.z + Math.cos(a.yaw) * s); }
    const r = this.r; r.setRenderTarget(this.s); r.clear(); r.render(this.scene, this.view); this.mAdd.uniforms.a.value = this.A.texture; this.mAdd.uniforms.b.value = this.s.texture; this.mAdd.uniforms.k.value = 1 / (i + 1); this.quad(this.mAdd, this.B); [this.A, this.B] = [this.B, this.A]; this.n++;
  }
  develop(to, flip, clean) { // revelação: balanço de branco, filtro, grão
    const u = this.mOut.uniforms, o = this.o, k = kelvin(o.temp), ref = kelvin(6500), t = o.tint; u.m.value = this.A.texture; u.d.value = this.s.depthTexture; u.px.value.set(1.2 / this.w, 1.2 / this.h); // mais kelvin = foto mais quente, como na câmera
    u.wb.value.set(ref.r / k.r * (1 + t * .16), ref.g / k.g * (1 - t * .22), ref.b / Math.max(.04, k.b) * (1 + t * .16)); const m = u.wb.value.x * .2126 + u.wb.value.y * .7152 + u.wb.value.z * .0722; u.wb.value.divideScalar(m);
    u.ex.value = 1.5 * 2 ** o.ev; u.contrast.value = o.contrast; u.sat.value = o.sat; u.vig.value = o.vig; u.grain.value = o.grain; u.ca.value = o.ca; u.mixk.value = o.mix; u.filt.value = o.filter; u.peak.value = o.peak && !clean ? 1 : 0; u.focus.value = o.focus; u.coc.value = this.lens / o.focus * (o.mm / 24) * 620; u.seed.value = clean ? Math.random() * 90 : this.soft ? 1 : Math.floor(performance.now() / 90) % 90; u.asp.value = this.ratio; u.flip.value = flip ? 1 : 0; this.quad(this.mOut, to);
  }
  focusAt(x, y, quiet) { if (!this.s) return; this.pose(0, true); const r = this.r; r.setRenderTarget(this.s); r.clear(); r.render(this.scene, this.view); this.mZ.uniforms.d.value = this.s.depthTexture; this.mZ.uniforms.uv0.value.set(x, y); this.quad(this.mZ, this.z1); const b = new Float32Array(4); r.readRenderTargetPixels(this.z1, 0, 0, 1, 1, b); r.setRenderTarget(null); this.o.focus = clamp(b[0] || 3, .25, 25); this.dirty(); this.sync(); if (!quiet) { const m = $('#f-ponto'); m.style.left = `${x * 100}%`; m.style.top = `${(1 - y) * 100}%`; m.classList.remove('on'); void m.offsetWidth; m.classList.add('on'); this.snd?.focus(); } }
  frame(dt) {
    if (!this.A || this.busy) return; const k = this.keys, f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0), s = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0), u = (k.KeyE || k.Space ? 1 : 0) - (k.KeyQ || k.ControlLeft ? 1 : 0); this.walk(f, s, u, dt * (k.ShiftLeft ? 2.8 : 1)); this.pad(dt);
    const r = this.r, moving = this.n === 0; // a placa trabalha em fila: a quantidade por quadro segue o tempo real entre quadros
    this.per = clamp((this.per || 1) * (dt > .03 ? .6 : dt < .02 ? 1.15 : 1), 1, 10); if (this.n < 160) for (let i = moving ? Math.min(3, Math.floor(this.per)) : Math.floor(this.per); i > 0 && this.n < 160; i--) this.sample();
    r.setRenderTarget(null); r.setViewport(0, 0, innerWidth, innerHeight); r.setClearColor(0x000000, 1); r.clear(); r.setViewport(this.box.x, this.box.y, this.box.w, this.box.h); this.develop(null); r.setViewport(0, 0, innerWidth, innerHeight); $('#f-prog').style.transform = `scaleX(${Math.min(1, this.n / 160)})`;
    if (this.tn > 0 && (this.tn -= dt) <= 0) $('#f-nota').textContent = '';
  }
  walk(f, s, u, dt) { if (!f && !s && !u) return; const d = this.dir(), side = v3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)), p = this.pos; p.addScaledVector(d, f * dt * 1.5).addScaledVector(side, s * dt * 1.5); p.y = clamp(p.y + u * dt * 1.2, .1, 3.08); pushOut(this.W.boxes.filter((b) => b.y0 - .08 < p.y && b.y1 + .08 > p.y).map((b) => ({ ...b, y0: 0, y1: 2 })), p, .13); const o = p.clone().sub(this.origin); if (o.length() > 9) p.copy(this.origin).addScaledVector(o.normalize(), 9); p.x = clamp(p.x, .15, 29.85); this.dirty(); }
  pad(dt) { const g = navigator.getGamepads?.().find?.((q) => q?.connected); if (!g) return; const z = (v) => (Math.abs(v) > .16 ? v : 0), b = g.buttons.map((q) => q.pressed), a = g.axes, w = this.pb || []; this.walk(-z(a[1]), z(a[0]), (g.buttons[7]?.value || 0) - (g.buttons[6]?.value || 0), dt); if (z(a[2]) || z(a[3])) { this.yaw -= z(a[2]) * dt * 1.6; this.pitch = clamp(this.pitch - z(a[3]) * dt * 1.3, -1.5, 1.5); this.dirty(); } this.pb = b; if (b[0] && !w[0]) this.capture(); if (b[3] && !w[3]) this.clean(); if (b[2] && !w[2]) this.focusAt(.5, .5); if (b[1] && !w[1]) this.exit(); }

  // --- Fotografar: mais resolução, mais amostras, sem guias
  async capture() {
    if (this.busy) return; this.busy = true; const long = this.high() ? 2560 : 1920, a = this.ratio, w = Math.round(a >= 1 ? long : long * a), h = Math.round(a >= 1 ? long / a : long), N = this.shots || 96, px = new Float32Array(4); this.snd?.shutter();
    try {
      this.alloc(w, h); while (this.n < N) { for (let i = 0; i < 4 && this.n < N; i++) this.sample(); await this.r.readRenderTargetPixelsAsync(this.A, 0, 0, 1, 1, px); if (!this.on) return; this.note(`Revelando… ${Math.round(this.n / N * 100)}%`); $('#f-prog').style.transform = `scaleX(${this.n / N})`; }
      const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false }), buf = new Uint8Array(w * h * 4); this.develop(rt, true, true); await this.r.readRenderTargetPixelsAsync(rt, 0, 0, w, h, buf); rt.dispose(); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); for (let i = 3; i < buf.length; i += 4) buf[i] = 255; g.putImageData(new ImageData(new Uint8ClampedArray(buf.buffer), w, h), 0, 0);
      const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', .95)); this.last = { blob, w, h }; const url = URL.createObjectURL(blob), l = document.createElement('a'), th = $('#f-mini'); l.href = url; l.download = `photophobia-foto-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.jpg`; if (!this.test) l.click(); if (th.src) URL.revokeObjectURL(th.src); th.src = url; th.hidden = false; this.note(`Foto salva nos seus downloads (${w} × ${h}).`, 5);
    } catch (e) { console.error(e); this.note('Não foi possível salvar a foto.', 5); } finally { this.busy = false; if (this.on) this.layout(); }
  }

  // --- Interface
  note(t, s = 0) { $('#f-nota').textContent = t; this.tn = s; }
  bind() {
    const q = $('#f-quadro'); let d = null; q.addEventListener('pointerdown', (e) => { d = [e.clientX, e.clientY, 0]; q.setPointerCapture(e.pointerId); document.activeElement?.blur?.(); });
    q.addEventListener('pointermove', (e) => { if (!d) return; const x = e.clientX - d[0], y = e.clientY - d[1], s = .0032 * 35 / this.o.mm; d[2] += Math.abs(x) + Math.abs(y); d[0] = e.clientX; d[1] = e.clientY; if (d[2] < 5) return; this.yaw += x * s; this.pitch = clamp(this.pitch + y * s, -1.5, 1.5); this.dirty(); });
    q.addEventListener('pointerup', (e) => { if (d && d[2] < 5) { const b = q.getBoundingClientRect(); this.focusAt((e.clientX - b.left) / b.width, 1 - (e.clientY - b.top) / b.height); } d = null; }); q.addEventListener('wheel', (e) => { e.preventDefault(); this.o.mm = clamp(Math.round(this.o.mm * (e.deltaY < 0 ? 1.08 : 1 / 1.08)), 14, 200); this.sync(); this.dirty(); }, { passive: false });
    addEventListener('keydown', (e) => { if (!this.on) return; const typing = /INPUT|SELECT/.test(document.activeElement?.tagName); if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); return this.root.classList.contains('limpo') ? this.clean(false) : this.exit(); } if (typing && /Arrow|Space|Enter/.test(e.code)) return; if (e.code === 'KeyH' && !e.repeat) this.clean(); if (e.code === 'Enter' && document.activeElement?.tagName !== 'BUTTON') this.capture(); if (/^(Space|Arrow)/.test(e.code) && document.activeElement?.tagName !== 'BUTTON') e.preventDefault(); if (!e.ctrlKey || e.code === 'ControlLeft') this.keys[e.code] = true; }, true);
    addEventListener('keyup', (e) => { this.keys[e.code] = false; }); addEventListener('blur', () => { this.keys = {}; }); addEventListener('resize', () => { if (this.on && !this.busy) setTimeout(() => this.on && this.layout(), 60); });
    $('#f-sair').onclick = () => this.exit(); $('#f-tirar').onclick = () => this.capture(); $('#f-limpar').onclick = () => this.clean(true); $('#f-zerar').onclick = () => { const mm = this.o.mm; this.o = { ...DEF, mm }; this.lights = []; this.apply(); this.layout(); this.build(); };
    this.root.querySelectorAll('[data-aba]').forEach((b) => (b.onclick = () => { this.tab = b.dataset.aba; this.build(); }));
  }
  sync() { this.binds?.forEach((f) => f()); }
  range(label, key, min, max, step, fmt, { obj = this.o, on = () => {} } = {}) { const l = el('label', 'f-r'), t = el('span', '', label), v = el('output'), i = el('input'); i.type = 'range'; Object.assign(i, { min, max, step }); const up = () => { i.value = obj[key]; v.textContent = fmt(obj[key]); }; i.oninput = () => { obj[key] = +i.value; v.textContent = fmt(obj[key]); on(); }; l.ondblclick = () => { if (key in DEF && obj === this.o) { obj[key] = DEF[key]; up(); on(); } }; this.binds.push(up); up(); l.append(t, v, i); return l; }
  choice(label, key, opts, on = () => {}) { const l = el('label', 'f-c'), s = el('select'); opts.forEach((o, i) => { const q = el('option', '', o); q.value = i; s.append(q); }); s.value = this.o[key]; s.onchange = () => { this.o[key] = +s.value; on(); }; this.binds.push(() => (s.value = this.o[key])); l.append(el('span', '', label), s); return l; }
  check(label, obj, key, on = () => {}) { const l = el('label', 'f-k'), i = el('input'); i.type = 'checkbox'; i.checked = obj[key]; i.onchange = () => { obj[key] = i.checked; on(); }; l.append(i, label); return l; }
  build() {
    this.binds = []; this.root.querySelectorAll('[data-aba]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.aba === this.tab)); const p = $('#f-painel'), D = () => this.dirty(), A = () => this.apply(), pc = (v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}`, out = [];
    if (this.tab === 'camera') out.push(this.range('Lente', 'mm', 14, 200, 1, (v) => `${v} mm`, { on: D }), this.range('Abertura', 'stop', 0, STOPS.length - 1, 1, (v) => `f/${String(STOPS[v]).replace('.', ',')}`, { on: D }), this.range('Distância do foco', 'focus', .25, 25, .05, (v) => `${v.toFixed(2).replace('.', ',')} m`, { on: D }), this.check('Guia de foco (contorno vermelho no que está nítido)', this.o, 'peak'), el('p', 'f-dica', 'Clique na imagem para focar naquele ponto.'), this.range('Obturador', 'shutter', 0, SHUTTER.length - 1, 1, (v) => SHUTTER[v][1], { on: D }), this.choice('Movimento durante a exposição', 'move', MOVES, D), el('p', 'f-dica', 'Obturador lento borra o movimento. A claridade não muda: use Exposição, em Imagem.'), this.range('Inclinação', 'roll', -45, 45, 1, (v) => `${v}°`, { on: D }));
    if (this.tab === 'luz') {
      const add = el('div', 'f-add'); for (const [k, n] of Object.entries(KINDS)) { const b = el('button', '', `+ ${n}`); b.disabled = this.lights.length >= 3; b.onclick = () => this.addLight(k); add.append(b); } out.push(add);
      if (this.lights.length) { const tb = el('div', 'f-luzes'); this.lights.forEach((q, i) => { const b = el('button', '', `${i + 1}. ${KINDS[q.kind]}`); b.setAttribute('aria-pressed', i === this.sel); b.onclick = () => { this.sel = i; this.build(); }; tb.append(b); }); out.push(tb); const q = this.lights[this.sel], R = (l, k, a, b, s, f) => this.range(l, k, a, b, s, f, { obj: q, on: A });
        const c = el('label', 'f-c'), ci = el('input'); ci.type = 'color'; ci.value = q.color; ci.oninput = () => { q.color = ci.value; A(); }; c.append(el('span', '', 'Cor da luz'), ci); out.push(R('Potência', 'power', 0, 1, .01, (v) => `${Math.round(v * 100)}%`), R('Temperatura', 'k', 1800, 10000, 100, (v) => `${v} K`), c); if (q.kind !== 'bulb') out.push(R('Tamanho', 'size', .1, 2, .05, (v) => `${v.toFixed(2).replace('.', ',')} m`)); out.push(this.check('Mostrar o equipamento na foto', q, 'show', A));
        const ac = el('div', 'f-add'), m = el('button', '', 'Trazer para a câmera'), t = el('button', '', 'Apontar para o foco'), x = el('button', '', 'Remover'); m.onclick = () => { q.pos.copy(this.pos); q.aim.copy(this.pos).addScaledVector(this.dir(), Math.max(1, this.o.focus)); A(); this.note('Luz no lugar da câmera.', 2); }; t.onclick = () => { q.aim.copy(this.pos).addScaledVector(this.dir(), this.o.focus); A(); }; x.onclick = () => { this.lights.splice(this.sel, 1); this.sel = Math.max(0, this.sel - 1); A(); this.build(); }; ac.append(m, t, x); out.push(ac); } else out.push(el('p', 'f-dica', 'A luz nasce onde a câmera está, apontada para onde você olha. Depois mova a câmera e fotografe de outro ângulo.'));
      out.push(this.range('Lanterna do personagem', 'torch', 0, 2, .05, (v) => `${Math.round(v * 100)}%`, { on: A }), this.range('Névoa', 'fog', 0, 4, .1, (v) => `${Math.round(v * 100)}%`, { on: A }));
    }
    if (this.tab === 'imagem') out.push(this.choice('Filtro', 'filter', FILTERS), this.range('Força do filtro', 'mix', 0, 1, .01, (v) => `${Math.round(v * 100)}%`), this.range('Exposição', 'ev', -3, 5, .1, (v) => `${v > 0 ? '+' : ''}${v.toFixed(1).replace('.', ',')} EV`), this.range('Temperatura', 'temp', 2500, 12000, 100, (v) => `${v} K`), this.range('Matiz', 'tint', -1, 1, .01, (v) => (Math.abs(v) < .005 ? 'neutro' : `${Math.round(Math.abs(v) * 100)} ${v > 0 ? 'magenta' : 'verde'}`)), this.range('Contraste', 'contrast', -.6, .8, .01, pc), this.range('Saturação', 'sat', -1, 1, .01, pc), this.range('Vinheta', 'vig', 0, 1, .01, pc), this.range('Granulação', 'grain', 0, 1, .01, pc), this.range('Aberração cromática', 'ca', 0, 1, .01, pc));
    if (this.tab === 'quadro') out.push(this.choice('Grade', 'grid', GRIDS, () => this.drawGrid()), this.choice('Proporção', 'ratio', RATIOS.map((r) => r[0]), () => this.layout()), el('p', 'f-dica', 'A grade e o guia de foco não aparecem na foto salva.'));
    p.replaceChildren(...out);
  }
  drawGrid() {
    const s = $('#f-grade'), w = 1000, h = 1000 / this.ratio, L = (a, b, c, d) => `M${a} ${b}L${c} ${d}`, V = (x) => L(x * w, 0, x * w, h), H = (y) => L(0, y * h, w, y * h), g = .381966; s.setAttribute('viewBox', `0 0 ${w} ${h}`); let d = '';
    if (this.o.grid === 1) d = V(1 / 3) + V(2 / 3) + H(1 / 3) + H(2 / 3); if (this.o.grid === 2) d = V(g) + V(1 - g) + H(g) + H(1 - g);
    if (this.o.grid === 3) { let x = 0, y = 0, a = w, b = h; d = ''; for (let i = 0; i < 9; i++) { const k = i % 4, q = .618034; if (k === 0) { const s = a * q; d += `M${x} ${y + b}A${s} ${b} 0 0 1 ${x + s} ${y}${L(x + s, y, x + s, y + b)}`; x += s; a -= s; } else if (k === 1) { const s = b * q; d += `M${x} ${y}A${a} ${s} 0 0 1 ${x + a} ${y + s}${L(x, y + s, x + a, y + s)}`; y += s; b -= s; } else if (k === 2) { const s = a * q; d += `M${x + a} ${y}A${s} ${b} 0 0 1 ${x + a - s} ${y + b}${L(x + a - s, y, x + a - s, y + b)}`; a -= s; } else { const s = b * q; d += `M${x + a} ${y + b}A${a} ${s} 0 0 1 ${x} ${y + b - s}${L(x, y + b - s, x + a, y + b - s)}`; b -= s; } } }
    if (this.o.grid === 4) d = L(0, 0, h, h) + L(w, 0, w - h, h) + L(0, h, h, 0) + L(w, h, w - h, 0); if (this.o.grid === 5) { const t = w * h * h / (w * w + h * h), u = w * w * h / (w * w + h * h); d = L(0, h, w, 0) + L(0, 0, t, h - u * h / w) + L(w, h, w - t, u * h / w); } if (this.o.grid === 6) d = V(.5) + H(.5) + `M${w / 2 - 40} ${h / 2}a40 40 0 1 0 80 0a40 40 0 1 0 -80 0`; if (this.o.grid === 7) for (let i = 1; i < 8; i++) d += V(i / 8) + (i < 6 ? H(i / 6) : ''); s.innerHTML = `<path d="${d}"/>`;
  }
}
