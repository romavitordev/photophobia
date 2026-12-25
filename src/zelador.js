// O velho zelador na cadeira de rodas. Invisível até ser fotografado de perto; fala, pede para chegar perto e salta.
import * as THREE from 'three';
import { clamp, damp, v3 } from './util.js';
export const FALAS = [['Não precisa ter medo de mim, moço... Eu não vou a lugar nenhum.', 1], ['Eu sou o zelador. Abria esse portão todo dia... antes de todo mundo.', 2], ['Tomei um tiro na cintura. Aqui, ó... Nunca mais senti as pernas.', 3], ['Chega mais perto... Minha voz já não alcança.', 4], ['Mais perto, moço...', 5]];
const ease = (x) => x * x * (3 - 2 * x);
const drop = () => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.arc(16, 16, 12, 0, 7); g.fill(); return new THREE.CanvasTexture(c); };
export const TIROS = 3, PERTO = 1.75, SEAT = { y: .6, fwd: -.03 };

export class Zelador {
  constructor(scene, body, chair, snd) {
    Object.assign(this, { b: body, chair, snd }); scene.add(body.root); this.yaw = chair.rotation.y; this.home = chair.position.clone(); this.focus = this.home.clone().setY(1.05); this.reset();
    const g = new THREE.BufferGeometry(); this.dp = new Float32Array(90 * 3); this.dv = new Float32Array(90 * 3); g.setAttribute('position', new THREE.BufferAttribute(this.dp, 3)); this.blood = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x3a0505, size: .022, map: drop(), transparent: true, depthWrite: false })); this.blood.frustumCulled = false; this.blood.visible = false; scene.add(this.blood);
  }
  reset() { this.state = 'oculto'; this.t = 0; this.line = -1; this.next = 0; this.k = 0; this.fall = 0; this.jaw = 0; this.tiros = 0; this.rec = 0; this.thud = 0; if (this.blood) this.blood.visible = false; this.b.root.visible = false; this.b.jaw.value = 0; this.b.setSolid(0); this.b.ghost.visible = false; this.sit(0); }
  get photographable() { return this.state === 'oculto' && this.ready; }
  get busy() { return ['falando', 'pulo'].includes(this.state); }
  get attacking() { return this.state === 'pulo'; }
  solid(v) { this.k = v; this.b.setSolid(v); this.b.ghost.visible = false; }
  expose(on) { this.b.root.visible = on; this.solid(on ? 1 : 0); this.b.root.updateMatrixWorld(true); }
  reveal() { this.state = 'falando'; this.t = 0; this.next = 1.5; this.b.root.visible = true; }
  R(n, x, y = 0, z = 0) { this.b.bones[n].rotation.set(x, y, z); }
  place(p, yaw, pitch = 0) { this.b.root.position.copy(p); this.b.root.rotation.set(pitch, yaw, 0, 'YXZ'); }
  sit(talk) { // sentado, curvado, mãos nos apoios
    const T = this.t, br = Math.sin(T * 1.5) * .02, B = this.b.bones; B.hips.position.y = .98; const p = this.home.clone().add(v3(Math.sin(this.yaw) * SEAT.fwd, SEAT.y - .98, Math.cos(this.yaw) * SEAT.fwd)); this.place(p, this.yaw);
    this.R('hips', -.12); this.R('spine', .2 + br); this.R('chest', .2 + br); this.R('neck', .12); this.R('head', -.12 + talk * Math.sin(T * 3.1) * .05, clamp(this.look ?? 0, -.8, .8), .09 + Math.sin(T * .6) * .04);
    for (const [k, s] of [['L', 1], ['R', -1]]) { this.R('hip' + k, -1.38, s * -.04, s * .1); this.R('knee' + k, 1.42 + (s > 0 ? .06 : 0)); this.R('foot' + k, .05); this.R('arm' + k, -.18 - br, 0, s * .16); this.R('elbow' + k, -1.12, 0, s * -.12); this.R('hand' + k, .12 + Math.sin(T * 7 + s) * .012); }
  }
  leap(k) { // agarrado, braços à frente, pernas mortas arrastando
    const T = this.t; this.b.bones.hips.position.y = .98; this.R('hips', .1); this.R('spine', .12); this.R('chest', .05); this.R('neck', -.1 * k); this.R('head', -.22 * k + Math.sin(T * 47) * .05, Math.sin(T * 39) * .07, Math.sin(T * 31) * .1);
    for (const [q, s] of [['L', 1], ['R', -1]]) { this.R('hip' + q, -1.38 + 1.55 * k, 0, s * .06); this.R('knee' + q, 1.42 - .9 * k + Math.sin(T * 9 + s) * .08); this.R('arm' + q, -.18 - 1.42 * k + Math.sin(T * 23 + s) * .1, 0, s * (.16 + .16 * k)); this.R('elbow' + q, -1.12 + .72 * k, 0, 0); this.R('hand' + q, .3 * k); }
  }
  // Distância até ele no eixo da lanterna, para a exposição não estourar.
  reach(o, d) { if (!this.b.root.visible || this.k < .3) return 14; const h = this.b.bone('chest', v3()).sub(o), L = h.length(); return h.dot(d) / L > .8 ? Math.max(.3, L * .92) : 14; }
  start() { this.state = 'pulo'; this.t = 0; this.tiros = 0; this.rec = 0; this.hitT = 1.9; this.from = this.b.root.position.clone(); this.snd.leap(); this.quiet = 1; this.b.solid.castShadow = false; }
  // Agarrado, cada tiro o joga para trás; ele grita e agarra de novo. Só o último o derruba. Devolve se morreu.
  shoot(cam) {
    if (++this.tiros >= TIROS) { this.kill(cam); return true; } this.rec = 1; this.hitT = Math.max(this.hitT, 1.7); this.snd.gore(); this.snd.regrab(); const h = this.b.bone('chest', v3()); this.jorra(h, h.clone().sub(cam.position).setY(0).normalize(), .6); return false;
  }
  jorra(h, d, f = 1) { this.bt = 0; for (let i = 0; i < 90; i++) { this.dp.set([h.x, h.y + .1, h.z], i * 3); const s = (.6 + Math.random() * 2.6) * f; this.dv.set([d.x * s + (Math.random() - .5) * 1.7 * f, Math.random() * 1.9 * f, d.z * s + (Math.random() - .5) * 1.7 * f], i * 3); } this.blood.visible = true; this.blood.material.opacity = 1; }
  sangue(dt) { if (!this.blood.visible) return; this.bt += dt; for (let i = 0; i < 270; i += 3) { if (this.dp[i + 1] < .01) continue; this.dv[i + 1] -= 9.8 * dt; for (let j = 0; j < 3; j++) this.dp[i + j] += this.dv[i + j] * dt; } this.blood.geometry.attributes.position.needsUpdate = true; this.blood.material.opacity = clamp(3 - this.bt, 0, 1); if (this.bt > 3) this.blood.visible = false; }
  kill(cam) { // o último, na cabeça
    this.state = 'morto'; this.t = 0; this.snd.gore(); this.snd.lastCry(); const h = this.b.bone('head', v3()), d = h.clone().sub(cam.position).setY(0).normalize(); this.back = d; this.from = this.b.root.position.clone(); this.pitch0 = this.b.root.rotation.x; this.b.solid.castShadow = true; this.end = cam.position.clone().addScaledVector(d, 1.05).setY(0); this.end.z = clamp(this.end.z, -.7, -.05); this.end.x = clamp(this.end.x, .6, 29);
    this.jorra(h, d);
  }
  // on: { say, hurt }
  update(dt, P, cam, on) {
    if (this.state === 'oculto' || this.state === 'fim') return; this.t += dt; this.sangue(dt); const to = P.pos.clone().sub(this.home).setY(0), dist = to.length();
    if (this.state === 'falando') {
      this.solid(Math.min(1, this.k + dt * 1.1)); const a = Math.atan2(to.x, to.z) - this.yaw; this.look = damp(this.look ?? 0, Math.atan2(Math.sin(a), Math.cos(a)), 2, dt); const talking = this.t < (this.until ?? 0); this.sit(talking ? 1 : 0); this.jaw = talking ? .1 + Math.abs(Math.sin(this.t * 9.3) * Math.sin(this.t * 4.1)) * .3 : 0; this.b.jaw.value = damp(this.b.jaw.value, this.jaw, 18, dt);
      if ((this.next -= dt) <= 0) { this.line = Math.min(this.line + 1, FALAS.length - 1); const [txt, n] = FALAS[this.line], d = this.snd.voice(n, this.focus); this.until = this.t + d; this.next = d + (this.line >= 3 ? 5 : 1); on.say(txt, d + .6); if (this.line === 3) this.snd.cough(this.focus); }
      if (this.line >= 0 && dist < PERTO) this.start();
    } else if (this.state === 'pulo') {
      if (this.quiet) { this.quiet = 0; on.say('', .01); } const k = ease(clamp(this.t / .3, 0, 1)); this.leap(k); this.rec = Math.max(0, this.rec - dt * 1.8); const r = ease(this.rec), B = this.b.bones; B.chest.rotation.x -= .4 * r; B.head.rotation.x -= .45 * r; B.head.rotation.z += .3 * r * (this.tiros % 2 ? 1 : -1); B.armL.rotation.x += .55 * r; B.armR.rotation.x += .8 * r; B.elbowL.rotation.x -= .5 * r; B.elbowR.rotation.x -= .7 * r; this.b.jaw.value = Math.min(1.25, this.t * 6); this.solid(1); const d = to.clone().normalize(), goal = cam.position.clone().addScaledVector(d, -.8 - .38 * r).setY(cam.position.y - 1.735 + Math.sin(this.t * 21) * .012), p = this.from.clone().lerp(goal, k); p.y += Math.sin(k * Math.PI) * .18; this.place(p, Math.atan2(d.x, d.z), .16 * k - .22 * r); this.b.root.updateMatrixWorld(true);
      if ((this.hitT -= dt) <= 0) { this.hitT = 1.5; on.hurt(34); }
    } else if (this.state === 'morto') {
      const k = clamp(this.t / .75, 0, 1), f = k * k; this.b.jaw.value = damp(this.b.jaw.value, .5, 5, dt); this.leap(1 - k * .45); this.R('head', -.75 * Math.min(1, this.t * 9) + .3 * k, .3 * k, .2); this.R('chest', -.3 * Math.min(1, this.t * 6)); for (const [q, s] of [['L', 1], ['R', -1]]) { this.R('arm' + q, -1.6 + 1.2 * k, 0, s * (.32 + .8 * k)); this.R('elbow' + q, -.35); }
      const p = this.from.clone().lerp(this.end, k); p.y = this.from.y * (1 - f) + .1 * f; this.place(p, Math.atan2(-this.back.x, -this.back.z), this.pitch0 - (1.42 + this.pitch0) * f); if (k === 1 && !this.thud) { this.thud = 1; this.snd.thud(); } if (this.t > 5) this.solid(clamp(1 - (this.t - 5) / 3, 0, 1)); if (this.t > 8.2) { this.b.root.visible = false; this.state = 'fim'; }
    }
  }
}
