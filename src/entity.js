// Presença: existe em três estados. Etérea (só no visor), materializada (corpo físico), caída.
import * as THREE from 'three';
import { clamp, damp, pushOut, rayBoxes, v3 } from './util.js';
import { ROOMS } from './world.js';
const room = (p) => ROOMS.find((q) => p.x >= q.x0 && p.x <= q.x1 && p.z >= q.z0 && p.z <= q.z1)?.id ?? 'corredor';
export const TUNE = { hp: 100, body: 72, head: 150, stay: 13, ghostSpeed: .8, walk: 1.45, run: 3.05, reach: 1.15, damage: 27, hunt: .6 }; // hunt: quanto cada tiro vale durante a perseguição

export class Entity {
  constructor(scene, body, world, sound) { Object.assign(this, { b: body, W: world, snd: sound }); this.pos = v3(27, 0, 0); this.state = 'oculta'; this.hp = TUNE.hp; this.t = 0; this.solid = 0; this.yaw = -Math.PI / 2; this.speed = 0; this.flinch = 0; this.atk = 0; this.fall = 0; scene.add(body.root); body.setSolid(0); body.root.visible = false; }
  get photographable() { return this.state === 'eterea' || this.state === 'espreita'; }
  get fallen() { return this.state === 'caida'; }
  get physical() { return this.state === 'fisica'; }
  focusPoint() { return this.pos.clone().setY(this.fallen ? .7 : 1.35); }
  set(s) { this.state = s; this.t = 0; }
  appear(x, z, state = 'eterea') { this.pos.set(x, 0, z); this.b.root.visible = true; this.set(state); }
  hide() { this.set('oculta'); this.b.root.visible = false; }
  chase(x) { this.appear(x, 0, 'fisica'); this.hunt = true; this.hp = TUNE.hp; this.hits = 0; this.stay = 1e9; this.solid = 1; this.flinch = .9; this.fall = 0; this.atk = 0; }
  materialize(strong) { this.set('fisica'); this.stay = strong ? TUNE.stay : TUNE.stay * .4; this.flinch = strong ? 1.1 : .5; this.snd.materialize(this.focusPoint()); }
  hitTest(o, d, max) { // esferas nos ossos principais
    if (!this.physical || this.solid < .4) return null; let best = null;
    for (const [bone, r, head] of [['head', .17, 1], ['chest', .25], ['hips', .22], ['kneeL', .13], ['kneeR', .13]]) { const c = this.b.bone(bone, v3()).sub(o), k = c.dot(d); if (k < 0 || k > max) continue; const q = c.lengthSq() - k * k; if (q < r * r && (!best || k < best.k)) best = { k, head: !!head, bone }; } return best;
  }
  damage(h) { const c = this.hunt; this.hp -= (h.head ? TUNE.head : TUNE.body) / 4 * (c ? TUNE.hunt : 1); this.flinch = c ? (h.head || ++this.hits % 3 === 0 ? .6 : .14) : h.head ? .75 : .4; /* caçando, só a cabeça ou o terceiro tiro a fazem parar */ this.snd.hit(this.focusPoint()); if (this.hp <= 0) { this.set('caida'); this.fall = 0; this.snd.scream(); this.snd.thud(this.pos.clone().setY(.2)); return true; } return false; }
  goal(p) { const a = room(this.pos), c = room(p); if (a === c) return p; const near = ROOMS.find((q) => q.id === (a !== 'corredor' ? a : c)); const d = near.door, s = d.z > 0 ? 1 : -1; const inside = v3(d.x, 0, d.z + s * .7), outside = v3(d.x, 0, d.z - s * .7); const [first, second] = a === 'corredor' ? [outside, inside] : [inside, outside]; return Math.hypot(this.pos.x - d.x, this.pos.z - first.z) < .35 || Math.abs(this.pos.x - d.x) < .3 && Math.abs(this.pos.z - d.z) < .75 ? second : first; }
  update(dt, player, on) {
    this.t += dt; const b = this.b, to = player.pos.clone().sub(this.pos).setY(0), dist = to.length(); let sp = 0;
    this.flinch = Math.max(0, this.flinch - dt); this.solid = clamp(this.solid + dt * (this.physical || this.fallen ? 1.5 : -1.8), 0, 1);
    if (this.state === 'eterea') { // atravessa paredes; só o visor mostra onde está
      sp = TUNE.ghostSpeed * (player.camUp ? .55 : 1); this.pos.addScaledVector(to.normalize(), sp * dt);
      if (dist < .8) { on.hurt(TUNE.damage * .7); this.relocate(player); }
    } else if (this.physical) {
      const g = this.goal(player.pos).clone().sub(this.pos).setY(0); if (this.flinch <= 0 && this.atk <= 0 && this.solid > .8) { sp = dist < TUNE.reach ? 0 : (this.hunt ? TUNE.run : TUNE.walk) * (1 + (1 - this.hp / TUNE.hp) * (this.hunt ? .1 : .5)); this.pos.addScaledVector(g.normalize(), sp * dt); pushOut(this.W.boxes, this.pos, .24); }
      if (this.atk > 0) { const p = this.atk; this.atk -= dt; if (p > .42 && this.atk <= .42 && dist < TUNE.reach + .3 && this.flinch <= 0) on.hurt(TUNE.damage); } else if (dist < TUNE.reach && this.flinch <= 0 && this.solid > .8) this.atk = 1.15;
      if (this.t > this.stay && this.atk <= 0) { this.set('eterea'); this.relocate(player); on.faded(); }
    } else if (this.fallen) this.fall = Math.min(1, this.fall + dt * .75);
    if (dist > .1 && !this.fallen) { const y = Math.atan2(to.x, to.z), d = Math.atan2(Math.sin(y - this.yaw), Math.cos(y - this.yaw)); this.yaw += d * Math.min(1, dt * 5); }
    this.speed = damp(this.speed, sp, 8, dt); if (this.physical && this.speed > .4 && (this.passo = (this.passo ?? 0) + this.speed * dt) > (this.hunt ? 1.05 : .72)) { this.passo = 0; this.snd.chase(this.pos.clone().setY(.1), this.hunt); } b.root.position.copy(this.pos); b.root.rotation.y = this.yaw; b.setSolid(this.solid); b.pose(this, dt);
    const near = clamp(1 - dist / 14, 0, 1); this.snd.entity(this.focusPoint(), this.state === 'oculta' || this.fallen ? 0 : .25 + near * .7, this.state === 'oculta' || this.fallen ? 0 : near * (this.physical ? .9 : .4)); this.dist = dist;
  }
  relocate(player) { const s = player.pos.x > 14 ? -1 : 1; this.pos.set(clamp(player.pos.x + s * (8 + Math.random() * 3), 1.5, 28.5), 0, 0); }
  prePhoto() { if (this.fallen) this.b.neutral(true); }
  postPhoto() { if (this.fallen) this.b.neutral(false); }
}
