// O glutão: não é vítima do atentado. Sempre esteve à mesa; só ganha corpo depois que a foto é vista.
import * as THREE from 'three';
import { Entity } from './entity.js';
import { LAYER, clamp, damp, pushOut, v3 } from './util.js';
import { MESA, SALA } from './refeitorio.js';
const { sin, cos, PI, max, min } = Math, ease = (x) => x * x * (3 - 2 * x), mix = (a, b, k) => a + (b - a) * k;
export const FOME = { hp: 100, body: 13, head: 30, walk: 1.5, run: 2.75, reach: 1.5, damage: 34, scale: 1.1 }, LUGAR = v3(MESA.x, 0, 6.93);
const DENTRO = (p) => p.z > SALA.z0 + .1 && p.x > SALA.x0 && p.x < SALA.x1;

export class Glutao {
  constructor(scene, body, world, snd) { Object.assign(this, { b: body, W: world, snd }); this.pos = LUGAR.clone(); scene.add(body.root); body.root.scale.setScalar(FOME.scale); body.ghost.visible = false; body.setSolid(1); this.reset(); }
  camada(l) { this.b.solid.layers.set(l); }
  reset() { Object.assign(this, { state: 'oculto', t: 0, hp: FOME.hp, atk: 0, flinch: 0, speed: 0, walkT: 0, up: 0, fall: 0, end: 0, seen: 0, thud: 0, burst: 0, eatT: 0 }); this.yaw = PI; this.pos.copy(LUGAR); this.b.root.visible = true; this.camada(LAYER.PHOTO); this.W.ref.bancoSolido(true); this.pose(0); }
  gone() { this.state = 'fim'; this.b.root.visible = false; }
  get physical() { return ['sentado', 'levanta', 'caca'].includes(this.state); }
  get busy() { return this.physical; }
  wake() { if (this.state !== 'oculto') return; this.state = 'sentado'; this.t = 0; this.seen = 0; this.camada(LAYER.WORLD); }
  focus() { return this.b.bone('chest', v3()); }
  reach(o, d) { if (!this.physical && this.state !== 'morto') return 14; const h = this.focus().sub(o), L = h.length(); return h.dot(d) / L > .82 ? max(.4, L * .9) : 14; }
  hitTest(o, d, far) {
    if (!this.physical) return null; let best = null; for (const [n, r, head] of [['head', .17, 1], ['chest', .36], ['spine', .44], ['hips', .36], ['kneeL', .17], ['kneeR', .17]]) { const c = this.b.bone(n, v3()); if (head) c.y += .1; c.sub(o); const k = c.dot(d); if (k < 0 || k > far) continue; const q = c.lengthSq() - k * k; if (q < r * r && (!best || k < best.k || head)) best = { k, head: !!head }; } return best;
  }
  damage(h) { this.hp -= h.head ? FOME.head : FOME.body; this.flinch = h.head ? .7 : .28; this.snd.hit(this.focus()); if (this.state === 'sentado') this.levantar(); if (this.hp > 0) return false; this.state = 'morto'; this.t = 0; this.atk = 0; this.snd.roar(this.focus(), .62); return true; }
  levantar() { this.state = 'levanta'; this.t = 0; this.snd.roar(this.focus(), .9); this.snd.slam(LUGAR, 'porta'); }
  // Contorna a mesa pelo lado mais curto; fora da sala, passa pela porta.
  rumo(p) {
    const g = Entity.prototype.goal.call(this, p), a = this.pos, m = .5, bx0 = MESA.x0 - m, bx1 = MESA.x1 + m, bz0 = MESA.z0 - m, bz1 = MESA.z1 + m; let t0 = 0, t1 = 1; for (const [o, d, lo, hi] of [[a.x, g.x - a.x, bx0, bx1], [a.z, g.z - a.z, bz0, bz1]]) { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) t1 = -1; continue; } let u = (lo - o) / d, v = (hi - o) / d; if (u > v) [u, v] = [v, u]; t0 = max(t0, u); t1 = min(t1, v); }
    if (!DENTRO(a) || t0 >= t1) { this.end = 0; return g; } const X = (s) => (s < 0 ? bx0 - .16 : bx1 + .16); if (!this.end) this.end = Math.abs(a.x - X(-1)) + Math.abs(g.x - X(-1)) < Math.abs(a.x - X(1)) + Math.abs(g.x - X(1)) ? -1 : 1;
    const x = X(this.end), back = a.z > MESA.z; if (this.end * (a.x - x) < -.2) return v3(x, 0, back ? max(a.z, bz1 + .1) : min(a.z, bz0 - .1)); return v3(x, 0, g.z > MESA.z ? bz1 + .3 : bz0 - .3);
  }
  R(n, x, y = 0, z = 0) { this.b.bones[n].rotation.set(x, y, z); }
  pose(dt) { // u: sentado -> em pé
    const T = this.T = (this.T ?? 0) + dt, u = ease(clamp(this.up, 0, 1)), S = 1 - u, B = this.b.bones, w = this.walkT, m = min(1, this.speed / 1.4) * u, br = sin(T * 2.1) * .025, ft = this.state === 'morto' ? this.t : 0, kn = ease(clamp(ft / .7, 0, 1)), fw = ease(clamp((ft - .55) / .75, 0, 1)), a = this.atk > 0 ? clamp(1 - this.atk / 1.05, 0, 1) : 0, up = a > 0 ? sin(min(1, a / .55) * PI / 2) * (a < .55 ? 1 : max(0, 1 - (a - .55) / .18)) : 0, dn = a > .55 ? sin((a - .55) / .45 * PI) : 0, hit = this.flinch > 0 ? min(1, this.flinch * 2.5) : 0;
    const ph = (T * .42) % 1, bite = S * max(0, sin(ph * PI * 2 - 1)), bite2 = S * max(0, sin(ph * PI * 2 + 2)), chew = S * (1 - max(bite, bite2)) * abs2(sin(T * 9)); B.hips.position.y = mix(.66, .98, u) - Math.abs(sin(w)) * .03 * m - kn * .42;
    this.R('hips', mix(.02, .02 + .05 * m, u) + kn * -.05, sin(w) * .06 * m, sin(w) * .09 * m); this.R('spine', mix(.14 + bite * .1, .06, u) + br - hit * .15 - up * .25 + dn * .35 + kn * .1); this.R('chest', mix(.16 + bite * .12, .08, u) + br - hit * .15 - up * .15 + dn * .25, sin(w) * -.08 * m, sin(w) * -.05 * m); this.R('neck', mix(.12, .02, u) - this.look0() * .4); this.R('head', mix(.14 - bite * .15, .04, u) - up * .25 + hit * .3 + kn * .3, S * sin(T * .9) * .12, sin(T * 1.3) * .07 + sin(w) * .05 * m);
    for (const [k, s] of [['L', 1], ['R', -1]]) { const c = sin(w + (s > 0 ? 0 : PI)), e = (s > 0 ? bite : bite2) * (1 - this.stare()), rk = s > 0 ? 1 : .82; this.R('hip' + k, mix(-1.42, -c * .4 * m - .02, u) + kn * .12, 0, s * mix(.3, .05, u)); this.R('knee' + k, mix(1.42, .06 + max(0, sin(w + (s > 0 ? 0 : PI) + 1.9)) * .6 * m, u) + kn * 1.6); this.R('foot' + k, -.03 * u + kn * .6);
      this.R('arm' + k, mix(mix(-.59, -.74, e), .06 + c * -.22 * m, u) - up * 2.3 * rk - dn * 1.0 - kn * .2 - fw * 1.6, s * mix(mix(-.1, -.54, e), 0, u) * (1 - up), s * (mix(mix(-.41, -.44, e), -.2, u) - up * .3 - dn * .3 + fw * .7)); this.R('elbow' + k, mix(mix(-.69, -2.12, e), -.35 - .15 * m, u) - up * .5 * rk + dn * .1, s * S * mix(-.07, -.27, e), s * mix(mix(-.37, -.79, e), 0, u)); this.R('hand' + k, mix(.25, .1, u) - e * .3 + sin(T * 5 + s) * .05); }
    this.b.jaw.value = damp(this.b.jaw.value, this.state === 'levanta' || up > .2 ? 1.25 : this.state === 'morto' ? .7 : u > .5 ? .35 + .2 * sin(T * 3) : max(bite, bite2) * .9 * (1 - this.stare()) + chew * .3, 14, dt || 1);
    this.b.root.position.set(this.pos.x, fw * .36 + (S > 0 ? S * -.02 : 0), this.pos.z); if (fw) this.b.root.position.add(v3(-sin(this.yaw), 0, -cos(this.yaw)).multiplyScalar(-fw * .25)); this.b.root.rotation.set(fw * 1.5, this.yaw, 0, 'YXZ'); this.b.uniforms.uT.value = T;
  }
  stare() { return this.state === 'sentado' ? clamp((this.seen - .9) * 3, 0, 1) : this.state === 'levanta' ? 1 : 0; } // para de comer e encara
  look0() { return this.stare() * .7; }
  update(dt, P, on) {
    if (this.state === 'fim') return; if (this.state === 'oculto') { if (this.W.ref.all.visible) this.pose(dt); return; } this.t += dt; const to = P.pos.clone().sub(this.pos).setY(0), dist = this.dist = to.length(); this.flinch = max(0, this.flinch - dt); let sp = 0;
    if (this.state === 'sentado') { const inside = DENTRO(P.pos) && P.pos.z > 1.8; if (inside) { const f = v3(-sin(P.yaw), 0, -cos(P.yaw)); if (f.dot(to.clone().normalize()) < -.55 || this.seen > .9 || this.t > 5) this.seen += dt; if ((this.eatT = (this.eatT ?? 0) - dt) <= 0 && this.seen < .9) { this.eatT = .75; this.snd.eat(this.focus()); } } if (this.seen > 2.3) this.levantar(); }
    else if (this.state === 'levanta') { this.up = clamp((this.t - .1) / 1.15, 0, 1); P.shake = max(P.shake, this.t < 1.2 ? .22 : 0); if (this.t > 1.75) { this.state = 'caca'; this.t = 0; this.W.ref.bancoSolido(false); this.burst = 1.2; } }
    else if (this.state === 'caca') {
      const g = this.rumo(P.pos).clone().sub(this.pos).setY(0); this.burst = (this.burst ?? 0) - dt; if (this.burst < -2.2) { this.burst = 2.2; this.snd.roar(this.focus(), .45); }
      if (this.atk <= 0 && this.flinch <= 0 && dist > FOME.reach * .75) { sp = (this.burst > 0 ? FOME.run : FOME.walk) * (this.hp < 45 ? 1.12 : 1); this.pos.addScaledVector(g.normalize(), sp * dt); pushOut(this.W.boxes.filter((b) => !b.low), this.pos, .4); if (this.W.ref.empurra(this.pos)) this.snd.slam(this.pos.clone().setY(.4), 'armario'); } const dy = Math.atan2(sp ? g.x : to.x, sp ? g.z : to.z) - this.yaw; this.yaw += Math.atan2(sin(dy), cos(dy)) * min(1, dt * 5);
      if (this.atk > 0) { const p = this.atk; this.atk -= dt; if (p > .42 && this.atk <= .42 && dist < FOME.reach + .25) on.hurt(FOME.damage); } else if (dist < FOME.reach && this.flinch <= 0) { this.atk = 1.05; this.snd.roar(this.focus(), .35); }
    } else if (this.state === 'morto') { if (this.t > 1.25 && !this.thud) { this.thud = 1; this.snd.thud(this.pos.clone().setY(.2)); P.shake = max(P.shake, .5); } this.up = max(this.up, .999); if (this.t > 2 && this.t < 2.2) this.thud = 1; }
    this.speed = damp(this.speed, sp, 7, dt); const pw = this.walkT; this.walkT += this.speed * dt * 2.7; if (Math.floor(pw / PI) !== Math.floor(this.walkT / PI) && this.speed > .5) { this.snd.barefoot(this.pos); if (dist < 4) P.shake = max(P.shake, .1); } if (!(this.state === 'morto' && this.t > 2.2)) this.pose(dt);
  }
}
function abs2(x) { return x < 0 ? -x : x; }
