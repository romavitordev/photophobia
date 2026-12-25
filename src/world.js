import * as THREE from 'three';
import { buildTempestade, JANELAS } from './tempestade.js';
import { buildRefeitorio } from './refeitorio.js';
import { buildLock } from './cadeado.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAYER, rng, v3 } from './util.js';
import * as P from './paper.js';

const H = 3.2, T = 0.16, BASE = import.meta.env.BASE_URL + 'assets/';
export const ROOMS = [
  { id: 'corredor', x0: 0, x1: 30, z0: -1.5, z1: 1.5 },
  { id: 'sala3', x0: 4, x1: 13, z0: 1.5, z1: 8.5, door: v3(5.5, 0, 1.5) },
  { id: 'diretoria', x0: 16, x1: 22, z0: -6.8, z1: -1.5, door: v3(17.2, 0, -1.5) },
  { id: 'refeitorio', x0: 35, x1: 47, z0: 1.5, z1: 9.5, door: v3(41, 0, 1.5) },
];

export async function buildWorld(scene, renderer, code, onProgress) {
  const W = { boxes: [], subjects: [], interact: [], doors: {}, slams: [], ammo: [], H }, r = rng(42);
  await P.loadFonts(); const mgr = new THREE.LoadingManager(); mgr.onProgress = (_, a, b) => onProgress?.(a / b);
  const texL = new THREE.TextureLoader(mgr), gl = new GLTFLoader(mgr).setMeshoptDecoder(MeshoptDecoder);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const pbr = (id, rep, extra = {}) => {
    const t = (k, s) => { const x = texL.load(`${BASE}tex/${id}_${k}.webp`); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.repeat.set(rep, rep); x.anisotropy = aniso; if (s) x.colorSpace = THREE.SRGBColorSpace; return x; };
    const arm = t('arm'); return new THREE.MeshStandardMaterial({ map: t('diff', 1), normalMap: t('nor'), roughnessMap: arm, metalnessMap: arm, aoMap: arm, metalness: 1, ...extra });
  };
  // Sujeira/umidade em espaço de mundo: escurece rodapé, teto e aplica a barra de tinta escolar.
  const weather = (m, wall) => { m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWp; float h3(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.71)))*43758.5);}
      float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      float nA=n3(vWp*1.3)*.6+n3(vWp*4.7)*.4, nB=n3(vWp*vec3(7.,1.1,7.));
      ${wall ? `float band=smoothstep(1.36,1.34,vWp.y+(nA-.5)*.012), chip=smoothstep(.68,.74,n3(vWp*9.)*.55+n3(vWp*31.)*.45);
      float lum=dot(diffuseColor.rgb,vec3(.33)); diffuseColor.rgb=mix(vec3(lum),diffuseColor.rgb,.28)*vec3(1.02,1.,.9); diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.86,.83,.74),mix(vec3(.17,.27,.235),vec3(.36,.38,.33),lum)*(.45+lum),band*(1.-chip));
      diffuseColor.rgb*=1.-.55*smoothstep(.3,.8,nB)*smoothstep(1.7,3.2,vWp.y); diffuseColor.rgb*=mix(.35,1.,smoothstep(0.,.42,vWp.y+nA*.18)); diffuseColor.rgb*=mix(.55,1.,smoothstep(3.2,2.85,vWp.y));`
      : `diffuseColor.rgb*=mix(.42,1.05,smoothstep(.22,.72,nA));`}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${wall ? '' : 'roughnessFactor*=mix(.38,1.,smoothstep(.3,.5,nA));'}`);
  }; return m; };
  const M = {
    wall: weather(pbr('peeling_painted_wall', 1 / 2.2), 1), floor: weather(pbr('old_linoleum_flooring_01', 1 / 2.4, { color: 0x9a9a92 }), 0),
    ceil: weather(pbr('worn_plaster_wall', 1 / 3, { color: 0x8f8c84 }), 0), metal: pbr('green_metal_rust', 1, { color: 0x93a39c }), wood: pbr('wood_peeling_paint_weathered', 1, { color: 0x8c8878 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: .6, metalness: .5 }), white: new THREE.MeshStandardMaterial({ color: 0x8e8d86, roughness: .7 }),
  };
  const decal = (o) => new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, roughness: .9, ...o });
  const mesh = (g, m, x = 0, y = 0, z = 0, par = scene) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
  const collide = (x0, x1, y0, y1, z0, z1, low = false) => { const b = { x0, x1, y0, y1, z0, z1, low }; W.boxes.push(b); return b; };

  // --- Arquitetura com UV em metros
  const boxG = (x0, x1, y0, y1, z0, z1) => {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); u.setXY(i, ax > .5 ? p.getZ(i) : p.getX(i), ay > .5 ? p.getZ(i) : p.getY(i)); } return g;
  };
  const walls = [];
  const wall = (axis, c, a, b, holes = []) => { // axis 'x': parede ao longo de x, em z=c
    const seg = (s, e, y0, y1, low) => { if (e - s < .001) return; const q = axis === 'x' ? [s, e, y0, y1, c - T / 2, c + T / 2] : [c - T / 2, c + T / 2, y0, y1, s, e]; walls.push(boxG(...q)); collide(...q, low); };
    let at = a; for (const h of holes) { seg(at, h.a, 0, H); if (h.y0) seg(h.a, h.b, 0, h.y0); seg(h.a, h.b, h.y1, H); if (h.y0) { const q = axis === 'x' ? [h.a, h.b, h.y0, h.y1, c - T / 2, c + T / 2] : [c - T / 2, c + T / 2, h.y0, h.y1, h.a, h.b]; collide(...q, true); } at = h.b; } seg(at, b, 0, H);
  };
  const D = (x) => ({ a: x - .5, b: x + .5, y1: 2.15 }), Win = (x) => ({ a: x - .95, b: x + .95, y0: .95, y1: 2.65 });
  wall('x', 1.5 + T / 2, 0, 30, [D(5.5)]); wall('x', -1.5 - T / 2, 0, 30, [D(17.2)]);
  wall('z', -T / 2, -1.6, 1.6); wall('z', 30 + T / 2, -1.6, 1.6, [{ a: -.9, b: .9, y1: 2.4 }]);
  wall('z', 4 - T / 2, 1.5, 8.6); wall('z', 13 + T / 2, 1.5, 8.6); wall('x', 8.5 + T / 2, 4, 13, [Win(5.6), Win(8.5), Win(11.4)]);
  wall('z', 16 - T / 2, -6.9, -1.5); wall('z', 22 + T / 2, -6.9, -1.5); wall('x', -6.8 - T / 2, 16, 22);
  // Além do portão: a ala escura e o refeitório
  wall('x', 1.5 + T / 2, 30.16, 47.1, [D(41)]); wall('x', -1.5 - T / 2, 30.16, 44, JANELAS.map(Win)); wall('z', 44 + T / 2, -1.6, 1.5);
  wall('z', 35 - T / 2, 1.58, 9.6); wall('z', 47 + T / 2, 1.5, 9.6); wall('x', 9.5 + T / 2, 35, 47);
  mesh(mergeGeometries(walls), M.wall);
  const slabs = ROOMS.map((q) => [q.x0 - T, q.x1 + (q.id === 'corredor' ? 14.2 : T), q.z0 - T, q.z1 + T]);
  mesh(mergeGeometries(slabs.map(([a, b, c, d]) => boxG(a, b, -.1, 0, c, d))), M.floor); mesh(mergeGeometries(slabs.map(([a, b, c, d]) => boxG(a, b, H, H + .1, c, d))), M.ceil);
  // Vigas e rodapé quebram a geometria do corredor
  const beams = [], skirt = []; for (let x = 3.6; x < 30; x += 5.3) beams.push(boxG(x, x + .28, H - .32, H, -1.5, 1.5)); for (const x of [31.6, 36, 39.6, 43]) beams.push(boxG(x, x + .28, H - .32, H, -1.5, 1.5));
  mesh(mergeGeometries(beams), M.ceil); for (const [a, b, z] of [[0, 5, 1.5], [6, 30, 1.5], [30.16, 40.5, 1.5], [41.5, 44, 1.5], [0, 16.7, -1.5], [17.7, 30, -1.5], [30.16, 44, -1.5]]) skirt.push(boxG(a, b, 0, .12, z - .02 * Math.sign(z) - .01, z + .01));
  mesh(mergeGeometries(skirt), M.wood);
  const pipe = new THREE.CylinderGeometry(.045, .045, 30, 10).rotateZ(Math.PI / 2); mesh(pipe, M.metal, 15, H - .42, -1.36); mesh(pipe, M.metal, 15, H - .55, -1.4);

  // --- Portas (as que levam a salas fechadas se abrem para o escuro quando algo passa por perto)
  const VOID = new THREE.MeshBasicMaterial({ color: 0x000000, fog: false });
  const doorLeaf = (w = .98, h = 2.12) => { const g = new THREE.Group(); const a = mesh(new THREE.BoxGeometry(w, h, .045), M.wood, w / 2, h / 2, 0, g); a.userData.leaf = 1; for (const s of [-1, 1]) { mesh(new THREE.BoxGeometry(w * .7, .7, .012), M.wood, w / 2, .5, s * .026, g); mesh(new THREE.SphereGeometry(.03, 14, 10), M.dark, w - .09, 1.02, s * .06, g); } mesh(new THREE.BoxGeometry(.3, .42, .052), M.dark, w / 2, 1.62, 0, g); return g; };
  const frame = (x, z) => { for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(.09, 2.2, .24), M.wood, x + s * .54, 1.1, z); mesh(new THREE.BoxGeometry(1.17, .09, .24), M.wood, x, 2.19, z); };
  const sala = doorLeaf(); sala.position.set(5.01, 0, 1.6); sala.rotation.y = -1.75; scene.add(sala); W.slams.push({ kind: 'porta', obj: sala, base: -1.75, open: -1.6, shut: -.12, pos: v3(5.4, 1.2, 1.9), t: 0, ph: 0 }); frame(5.5, 1.58);
  const dir = doorLeaf(); dir.position.set(16.71, 0, -1.58); scene.add(dir); frame(17.2, -1.58);
  W.doors.dir = { obj: dir, box: collide(16.7, 17.7, 0, 2.15, -1.64, -1.52), target: 0 };
  const lock = new THREE.Group(); const bl = buildLock(); bl.scale.setScalar(.05); lock.add(bl); mesh(new THREE.BoxGeometry(.2, .035, .02), M.dark, 0, .075, -.022, lock); lock.position.set(.86, 1.12, .062); W.lockModel = bl; dir.add(lock); W.doors.lock = lock;
  for (const [x, s] of [[11.5, -1], [24.5, -1], [27, 1], [33, 1]]) { const d = doorLeaf(); d.position.set(x - .49, 0, s * 1.475); scene.add(d); frame(x, s * 1.5);
    const voidP = new THREE.Mesh(new THREE.PlaneGeometry(.99, 2.14), VOID); voidP.position.set(x, 1.07, s * 1.4985); voidP.rotation.y = s > 0 ? Math.PI : 0; scene.add(voidP); W.slams.push({ kind: 'porta', obj: d, base: 0, open: s * .95, shut: 0, pos: v3(x, 1.2, s * 1.4), t: 0, ph: 0 }); }
  const gate = new THREE.Group(); for (let i = 0; i <= 12; i++) mesh(new THREE.CylinderGeometry(.013, .013, 2.4, 8), M.metal, 0, 1.2, -.9 + i * .15, gate); for (const y of [.12, 1.1, 2.3]) mesh(new THREE.BoxGeometry(.04, .05, 1.8), M.metal, 0, y, 0, gate); gate.position.set(30.05, 0, 0); scene.add(gate);
  W.doors.gate = { obj: gate, box: collide(29.98, 30.12, 0, 2.4, -.9, .9, true) };
  for (const s of [-1, 1]) { const d = doorLeaf(.95, 2.3); d.position.set(.03, 0, s * .97); d.rotation.y = s * Math.PI / 2; scene.add(d); }
  const sign = (t, x, y, z, ry, w = .5) => { const o = mesh(new THREE.PlaneGeometry(w, w * .3125), new THREE.MeshStandardMaterial({ map: P.plate(t), roughness: .55 }), x, y, z); o.rotation.y = ry; };
  sign('SALA 3', 5.5, 2.42, 1.49, Math.PI); sign('DIRETORIA', 17.2, 2.42, -1.49, 0); sign('BIBLIOTECA', 11.5, 2.42, -1.49, 0); sign('ENFERMARIA', 24.5, 2.42, -1.49, 0); sign('DEPÓSITO', 33, 2.42, 1.49, Math.PI); sign('GINÁSIO', 27, 2.42, 1.49, Math.PI);

  // --- Armários
  const R0 = r, lk = [], lkD = []; const lockers = (x0, n, s, r = rng(42 + n)) => { for (let i = 0; i < n; i++) { const x = x0 + i * .4, z = s * 1.28; const ajar = r() < .12; if (ajar) { const a = s * (.35 + r() * .8), parts = [boxG(0, .38, .06, 1.84, -.01, .01)]; for (let k = 0; k < 4; k++) parts.push(boxG(.09, .29, 1.55 + k * .05, 1.562 + k * .05, -s * .016 - .004, -s * .016 + .004)); const d = mesh(mergeGeometries(parts), M.metal, x - .19, 0, z - s * .222); d.rotation.y = a; const vo = new THREE.Mesh(new THREE.PlaneGeometry(.36, 1.76), VOID); vo.position.set(x, .95, z - s * .2065); vo.rotation.y = s > 0 ? Math.PI : 0; scene.add(vo); W.slams.push({ kind: 'armario', obj: d, base: a, open: s * 1.5, shut: 0, pos: v3(x, 1.2, z - s * .3), t: 0, ph: 0 }); } else lk.push(boxG(x - .19, x + .19, .06, 1.84, z - s * .22 - .01, z - s * .22 + .01)); lk.push(boxG(x - .198, x + .198, 0, 1.9, z - .205, z + .205)); if (!ajar) for (let k = 0; k < 4; k++) lkD.push(boxG(x - .1, x + .1, 1.55 + k * .05, 1.562 + k * .05, z - s * .236 - .004, z - s * .236 + .004)); } collide(x0 - .2, x0 + n * .4 - .2, 0, 1.9, Math.min(s * 1.05, s * 1.5), Math.max(s * 1.05, s * 1.5)); };
  lockers(2.2, 17, -1, R0); lockers(7.2, 24, 1, R0); lockers(19, 9, -1, R0);
  mesh(mergeGeometries(lk), M.metal); mesh(mergeGeometries(lkD), M.metal);

  // --- Modelos escaneados
  const names = ['SchoolDesk_01', 'SchoolChair_01', 'fp_pistola', 'fp_camera', 'metal_office_desk', 'wooden_bookshelf_worn', 'korean_fire_extinguisher_01', 'metal_trash_can', 'wall_clock', 'cardboard_box_01', 'wheelchair_01', 'vintage_telephone_wall_clock', 'drawer_cabinet', 'binder_notebook', 'corpo_presenca', 'corpo_zelador', 'corpo_glutao'];
  const lib = Object.fromEntries(await Promise.all(names.map(async (n) => [n, (await gl.loadAsync(`${BASE}models/${n}.glb`)).scene])));
  for (const s of Object.values(lib)) s.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.material.map) o.material.map.anisotropy = aniso; } });
  lib.metal_trash_can.children.slice().forEach((c) => /rust/.test(c.name) && c.removeFromParent());
  lib.binder_notebook.children.slice().forEach((c) => !/closed/.test(c.name) && c.removeFromParent());
  W.lib = lib;
  const put = (n, x, y, z, ry = 0, sc = 1) => { const o = lib[n].clone(), b = new THREE.Box3().setFromObject(o), c = b.getCenter(v3()); o.children.forEach((k) => { k.position.x -= c.x; k.position.z -= c.z; }); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(sc); scene.add(o); return o; };
  const solid = (o, low = true) => { o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o); return collide(b.min.x, b.max.x, b.min.y, b.max.y, b.min.z, b.max.z, low); };

  // Sala 3: quadro na parede x=4, carteiras voltadas para -x
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const x = 6.7 + i * 1.55 + (r() - .5) * .25, z = 3.1 + j * 1.35 + (r() - .5) * .22, a = -Math.PI / 2 + (r() - .5) * .35, k = i * 4 + j;
    if (k === 5) { const d = put('SchoolDesk_01', x, .3, z, a); d.rotation.set(Math.PI / 2, 0, .8); solid(d); continue; }
    solid(put('SchoolDesk_01', x, 0, z, a));
    if (k === 6 || k === 13) { const c = put('SchoolChair_01', x + .9, .28, z + .2, 0); c.rotation.set(-Math.PI / 2, 0, r() * 5); } else if (k !== 9) solid(put('SchoolChair_01', x + .62, 0, z, a + Math.PI + (r() - .5) * .6));
  }
  const board = mesh(new THREE.PlaneGeometry(3.4, 1.25), new THREE.MeshStandardMaterial({ map: P.smears(), roughness: .72 }), 4.03, 1.62, 5.4); board.rotation.y = Math.PI / 2;
  for (const [y, h] of [[.97, .07], [2.27, .05]]) mesh(new THREE.BoxGeometry(.05, h, 3.5), M.wood, 4.03, y, 5.4); for (const z of [3.68, 7.12]) mesh(new THREE.BoxGeometry(.05, 1.3, .05), M.wood, 4.03, 1.62, z);
  const ck = mesh(new THREE.PlaneGeometry(1.5, .75), decal({ map: P.chalk(code), emissive: 0xffffff, emissiveMap: P.chalk(code), emissiveIntensity: .25 }), 4.045, 1.66, 5.7); ck.rotation.y = Math.PI / 2; ck.layers.set(LAYER.PHOTO); ck.castShadow = false; W.setCode = (c) => { ck.material.map = ck.material.emissiveMap = P.chalk(c); ck.material.needsUpdate = true; };
  const clock = put('wall_clock', 12.99, 2.45, 4.6, -Math.PI / 2, 1.3); clock.visible = false; W.archiveClock = clock;
  const mark = mesh(new THREE.CircleGeometry(.205, 40), decal({ color: 0xa8a493, opacity: .55 }), 12.985, 2.45, 4.6); mark.rotation.y = -Math.PI / 2; mark.castShadow = false; W.clockMark = mark;
  for (const x of [5.6, 8.5, 11.4]) {
    const fr = []; for (const dx of [-.95, -.32, .32, .95]) fr.push(boxG(x + dx - .025, x + dx + .025, .95, 2.65, 8.53, 8.6)); for (const y of [.97, 1.8, 2.63]) fr.push(boxG(x - .95, x + .95, y - .025, y + .025, 8.53, 8.6)); mesh(mergeGeometries(fr), M.metal);
    const glass = mesh(new THREE.PlaneGeometry(1.9, 1.7), new THREE.MeshStandardMaterial({ color: 0x223038, emissive: 0x2a3d52, emissiveIntensity: .22, transparent: true, opacity: .55, roughness: .25, metalness: .1 }), x, 1.8, 8.57); glass.rotation.y = Math.PI; glass.castShadow = false;
  }
  // Diretoria
  const desk = put('metal_office_desk', 19.4, 0, -4.7, 0); solid(desk); const top = .795;
  solid(put('SchoolChair_01', 19.3, 0, -5.6, 0)); const gav = put('drawer_cabinet', 21.3, 0, -6.45, 0); solid(gav); solid(put('drawer_cabinet', 17, 0, -6.45, 0)); solid(put('wooden_bookshelf_worn', 21.65, 0, -3.6, -Math.PI / 2));
  for (const [x, y, z, a] of [[16.45, 0, -4.6, .3], [16.5, 0, -4, -.2], [16.47, .34, -4.35, .5], [20.6, 0, -1.95, .1], [21.2, 0, -2.05, .7]]) { const b = put('cardboard_box_01', x, y, z, a); if (!y) solid(b); }
  put('binder_notebook', 18.75, top, -4.75, .4); put('binder_notebook', 18.72, top + .022, -4.72, -.2); put('vintage_telephone_wall_clock', 18.6, 1.4, -6.78, 0);
  W.pistol = new THREE.Group(); for (const n of ['Slide', 'Frame', 'Trigger']) { const q = lib.fp_pistola.getObjectByName(n).clone(); q.material = q.material.clone(); W.pistol.add(q); } W.pistol.position.set(20.05, top + .017, -4.62); W.pistol.rotation.set(0, 2.4, Math.PI / 2, 'YXZ'); scene.add(W.pistol);
  // Corredor
  solid(put('metal_trash_can', 1.2, 0, 1.15, .4)); solid(put('korean_fire_extinguisher_01', 15.4, 0, -1.3, 0)); W.chair = put('wheelchair_01', 25.6, 0, .72, -2.0); W.chairBox = solid(W.chair); { const t = put('SchoolChair_01', 23.4, .3, .9, 0); t.rotation.set(-1.5, 0, 1); }
  const cx = put('cardboard_box_01', 18.4, 0, 1.2, .3); solid(cx);
  // --- Caixas de munição: papelão sem marca, tampa aberta, cartuchos de 9 mm em pé
  const topOf = (o) => { o.updateMatrixWorld(true); return new THREE.Box3().setFromObject(o).max.y; };
  const brass = new THREE.MeshStandardMaterial({ color: 0xb98a3e, metalness: .95, roughness: .34, envMapIntensity: 14 }), copper = new THREE.MeshStandardMaterial({ color: 0xa5623c, metalness: .9, roughness: .4, envMapIntensity: 14 }), card = new THREE.MeshStandardMaterial({ map: P.ammoBox(), roughness: .85 }), inner = new THREE.MeshStandardMaterial({ color: 0x6d614b, roughness: .95 });
  const caseG = new THREE.LatheGeometry([[0, 0], [.0048, 0], [.0049, .001], [.0042, .0016], [.0042, .0024], [.0049, .003], [.0048, .019], [.0045, .019]].map(([a, b]) => new THREE.Vector2(a, b)), 14), slugG = new THREE.LatheGeometry([[.0045, .0185], [.0044, .022], [.0036, .0258], [.002, .0286], [0, .0295]].map(([a, b]) => new THREE.Vector2(a, b)), 14);
  const ammo = (x, y, z, ry, where) => {
    const g = new THREE.Group(), w = .13, d = .07, h = .034, cs = [], sl = []; const side = (W2, H2, X, Y, Z, ry2) => { const o = mesh(new THREE.PlaneGeometry(W2, H2), card, X, Y, Z, g); o.rotation.y = ry2; const u = o.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i), u.getY(i) * .28); };
    side(w, h, 0, h / 2, d / 2, 0); side(w, h, 0, h / 2, -d / 2, Math.PI); side(d, h, w / 2, h / 2, 0, Math.PI / 2); side(d, h, -w / 2, h / 2, 0, -Math.PI / 2); mesh(new THREE.BoxGeometry(w - .003, .014, d - .003), inner, 0, .008, 0, g);
    const lid = mesh(new THREE.BoxGeometry(w, .0014, d), [inner, inner, card, inner, inner, inner], 0, h + d * .42, -d / 2 - .028, g); lid.rotation.x = 1.15; { const u = lid.geometry.attributes.uv; for (let i = 8; i < 12; i++) u.setY(i, .3 + u.getY(i) * .7); }
    for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) { if (r() < .4) continue; const m = [(i - 4) * .0136, .0135, (j - 2) * .0128]; cs.push(caseG.clone().translate(...m)); sl.push(slugG.clone().translate(...m)); }
    mesh(mergeGeometries(cs), brass, 0, 0, 0, g); mesh(mergeGeometries(sl), copper, 0, 0, 0, g); for (const [a, b, c] of [[.1, .03, 1.2], [.085, .062, 2.5]]) { const o = new THREE.Group(); mesh(caseG, brass, 0, 0, 0, o); mesh(slugG, copper, 0, 0, 0, o); o.rotation.set(0, c, Math.PI / 2, 'YXZ'); o.position.set(a, .0049, b); g.add(o); }
    g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(1.25); scene.add(g); const n = W.ammo.length; W.ammo.push({ id: 'municao', n, pos: v3(x, y + .04, z), label: 'Pegar munição 9 mm', obj: g, where });
  };
  ammo(12.45, 0, 2.05, -.7, 'no canto da sala 3'); ammo(18.42, topOf(cx) + .002, 1.2, 2.9, 'na caixa de papelão em frente à diretoria'); ammo(21.25, topOf(gav) + .002, -6.38, .25, 'no gaveteiro da diretoria'); ammo(27.1, 0, -1.15, .5, 'no fim do corredor');
  W.key = new THREE.Group(); { const ring = new THREE.TorusGeometry(.024, .0022, 8, 32), kb = [new THREE.TorusGeometry(.0105, .003, 8, 22).translate(0, -.011, 0), new THREE.CylinderGeometry(.0028, .0028, .05, 10).translate(0, -.045, 0), new THREE.BoxGeometry(.011, .012, .0026).translate(.006, -.061, 0), new THREE.BoxGeometry(.007, .005, .0026).translate(.004, -.05, 0)], kg = mergeGeometries(kb.map((g) => g.toNonIndexed())); mesh(ring, brass, 0, 0, 0, W.key); for (const [a, s] of [[.5, 1.25], [1.5, .9], [2.3, .8]]) { const o = mesh(kg, a < 1 ? M.metal : brass, Math.cos(a) * -.022, Math.sin(a) * -.022, 0, W.key); o.rotation.z = a - Math.PI / 2; o.scale.setScalar(s); } W.key.rotation.set(-Math.PI / 2, 0, .4); W.key.scale.setScalar(1.8); W.key.visible = false; scene.add(W.key); }
  for (const [x, z, s] of [[34.6, .3, 1.1], [39.4, -.3, .8], [42.8, .4, .7]]) { const o = mesh(new THREE.CircleGeometry(s, 40), new THREE.MeshStandardMaterial({ color: 0x050606, roughness: .06, transparent: true, opacity: .72, alphaMap: P.puddle(Math.round(x)), depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), x, .004, z); o.rotation.x = -Math.PI / 2; o.castShadow = false; }
  { const q = rng(77); for (let i = 0; i < 16; i++) { const s = i % 2 ? -1 : 1, w = .8 + q() * 1.6, x = 30.8 + q() * 12.6; if (s < 0 || (x > 36.4 && x < 41.8)) continue; const o = mesh(new THREE.PlaneGeometry(w, w * 1.3), decal({ map: P.stain(i % 6 + 1), opacity: .9 }), x, H - w * .6, s * 1.494); o.rotation.y = s > 0 ? Math.PI : 0; o.castShadow = false; } for (const [x, z, l] of [[32.2, -.5, 1.2], [35.3, .6, .8], [40.1, -.8, 1.1]]) { const c = new THREE.CatmullRomCurve3([v3(x, H, z), v3(x + .04, H - l * .35, z + .03), v3(x - .05, H - l * .75, z - .02), v3(x + .06, H - l, z + .05)]); mesh(new THREE.TubeGeometry(c, 20, .007, 6), M.dark); } }
  { const c = put('SchoolChair_01', 34.9, .3, -.95, 0); c.rotation.set(-1.5, 0, 2.4); }
  W.puddle = P.puddle; buildRefeitorio(W, { scene, M, mesh, boxG, collide, decal, put, solid, doorLeaf, frame, sign, ammo });
  W.interact.push(...W.ammo);

  // --- Papéis
  const paper = (tex, w, h, x, y, z, rx, ry, rz) => { const o = mesh(new THREE.PlaneGeometry(w, h, 6, 8), new THREE.MeshStandardMaterial({ map: tex, color: 0xb0aca2, roughness: .92, side: THREE.DoubleSide }), x, y, z); const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(Math.sin(p.getX(i) * 9 + 1)) * .006); o.geometry.computeVertexNormals(); o.rotation.set(rx, ry, rz); return o; };
  paper(P.docAviso(), .3, .381, 3, 1.55, 1.478, 0, Math.PI, .03);
  paper(P.docArquivamento(), .27, .382, 19.35, top + .008, -4.5, -Math.PI / 2, 0, .12);
  W.archivePrint = paper(null, .24, .16, 19.72, top + .006, -4.42, -Math.PI / 2, 0, -.3);
  const blank = P.docAviso(); for (let i = 0; i < 46; i++) { const c = r() < .55, q = c ? [r() * 29, -1 + r() * 2] : r() < .6 ? [4.4 + r() * 8, 2 + r() * 6] : [16.4 + r() * 5, -6.4 + r() * 4.4]; const p = paper(r() < .2 ? blank : null, .21, .297, q[0], .006 + r() * .004, q[1], -Math.PI / 2, 0, r() * 6); if (!p.material.map) p.material.color.setHSL(.1, .16, .3 + r() * .16); p.castShadow = false; }
  for (let i = 0; i < 26; i++) { const s = r() < .5 ? -1 : 1, w = .8 + r() * 1.6; const o = mesh(new THREE.PlaneGeometry(w, w * 1.3), decal({ map: P.stain(i % 6 + 1), opacity: .9 }), 1 + r() * 28, H - w * .6, s * 1.494); o.rotation.y = s > 0 ? Math.PI : 0; o.castShadow = false; }

  // --- Restos da interdição e abandono
  const tapeT = P.tape(); tapeT.wrapS = THREE.RepeatWrapping; const strip = (a, b, sag, w = .07) => { const c = new THREE.QuadraticBezierCurve3(a, a.clone().lerp(b, .5).setY((a.y + b.y) / 2 - sag * 2), b), n = 28, g = new THREE.PlaneGeometry(1, 1, n, 1), p = g.attributes.position, L = c.getLength(); for (let i = 0; i <= n; i++) for (let j = 0; j < 2; j++) { const q = c.getPoint(i / n), tw = Math.sin(i * .5) * .5; p.setXYZ(j * (n + 1) + i, q.x + Math.sin(tw) * (j ? -w : w) * .4, q.y + (j ? -1 : 1) * w / 2 * Math.cos(tw), q.z + Math.sin(tw) * (j ? w : -w) * .3); g.attributes.uv.setX(j * (n + 1) + i, i / n * L * 1.6); } g.computeVertexNormals(); return mesh(g, new THREE.MeshStandardMaterial({ map: tapeT, side: THREE.DoubleSide, roughness: .5 })); };
  strip(v3(10.7, 1.45, -1.42), v3(12.3, .85, -1.42), .05); strip(v3(10.8, .8, -1.41), v3(12.2, 1.6, -1.41), .04); strip(v3(23.8, 1.5, -1.42), v3(25.2, .9, -1.42), .05); strip(v3(5.05, 1.75, 1.46), v3(4.5, .02, .7), .02); strip(v3(16.7, 1.1, -1.4), v3(15.9, .015, -.5), .03); strip(v3(27.8, 1.2, -1.45), v3(27.9, .75, 1.45), .14); strip(v3(27.8, .02, -.6), v3(26.3, .02, .2), 0);
  [[7.1, .35], [9.4, -.5], [13.6, .4], [21.8, -.35], [8.2, 4.45], [10.9, 2.35], [18.2, -3.1]].forEach(([x, z], i) => { const m = new THREE.MeshStandardMaterial({ map: P.marker(i + 1), roughness: .55, side: THREE.DoubleSide }), o = new THREE.Group(); for (const s of [1, -1]) { const q = mesh(new THREE.PlaneGeometry(.11, .13), m, 0, .06, s * .028, o); q.rotation.set(-s * .42, s < 0 ? Math.PI : 0, 0, 'YXZ'); } o.position.set(x, 0, z); o.rotation.y = r() * 6; scene.add(o); if (i === 3) { o.rotation.z = 1.4; o.position.y = .03; } });
  for (const [x, z, l] of [[4.7, .5, .9], [12.4, -.7, 1.3], [18.9, .3, .7], [22.7, -.4, 1.5], [9.6, .8, .6]]) { const c = new THREE.CatmullRomCurve3([v3(x, H, z), v3(x + .04, H - l * .35, z + .03), v3(x - .05, H - l * .75, z - .02), v3(x + .06, H - l, z + .05)]); mesh(new THREE.TubeGeometry(c, 20, .007, 6), M.dark); }
  for (const [x, z, s] of [[12.6, -.4, .9], [19.2, .5, .7], [4.6, .3, .5], [23, -.3, 1.1]]) { const o = mesh(new THREE.CircleGeometry(s, 40), new THREE.MeshStandardMaterial({ color: 0x050606, roughness: .06, metalness: 0, transparent: true, opacity: .72, alphaMap: P.puddle(Math.round(x)), depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), x, .004, z); o.rotation.x = -Math.PI / 2; o.castShadow = false; }
  for (const [x, z, a, t] of [[14.3, .75, .4, .25], [14.7, .45, 1.2, .02], [22.2, .9, .2, .3], [7.9, 6.9, .7, .02]]) { const o = mesh(boxG(-.3, .3, 0, .018, -.3, .3), M.ceil, x, .01, z); o.rotation.set(t, a, 0); }
  // --- Luz: quase nada. O jogador traz a sua.
  scene.background = new THREE.Color(0x010203); scene.fog = new THREE.FogExp2(0x030507, .075);
  scene.add(new THREE.HemisphereLight(0x5c7488, 0x1a1510, .015));
  const moon = new THREE.SpotLight(0x8fb2d9, 210, 30, .5, .5, 2); moon.position.set(10.5, 8.5, 17); moon.target.position.set(7.8, 0, 4.4); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); moon.shadow.camera.near = 5; moon.shadow.bias = -.0006; moon.shadow.normalBias = .02; moon.shadow.autoUpdate = false; moon.shadow.needsUpdate = true; scene.add(moon, moon.target);
  W.lamps = []; for (const [x, on] of [[2.4, 0], [8, 1], [14, 0], [20.5, 0], [26.2, 0]]) {
    const f = new THREE.Group(); mesh(new THREE.BoxGeometry(1.25, .06, .2), M.white, 0, 0, 0, f); const tm = new THREE.MeshStandardMaterial({ color: 0x55575a, emissive: 0xcfe4d8, emissiveIntensity: 0, roughness: .4 }); for (const z of [-.05, .05]) mesh(new THREE.CylinderGeometry(.014, .014, 1.18, 10).rotateZ(Math.PI / 2), tm, 0, -.05, z, f).castShadow = false; f.position.set(x, H - .36, 0); if (x === 20.5) f.rotation.z = -.16; scene.add(f);
    if (x > 25) { const l = new THREE.SpotLight(0xd8e2c8, 0, 6, .5, .8, 2); l.position.set(25.7, H - .3, .2); l.target.position.set(25.6, 0, .55); scene.add(l, l.target); W.chairLamp = { l, tm, power: 70, dead: true, chair: true }; W.lamps.push(W.chairLamp); }
    if (on) { const l = new THREE.SpotLight(0xc4dccd, 0, 9, 1.15, .9, 2); l.position.set(x, H - .46, 0); l.target.position.set(x, 0, 0); l.castShadow = true; l.shadow.mapSize.set(512, 512); l.shadow.autoUpdate = false; l.shadow.needsUpdate = true; l.shadow.bias = -.002; scene.add(l, l.target); W.lamps.push({ l, tm, power: 13 }); }
  }
  // Luminárias da ala escura. As lâmpadas do corredor principal, já queimadas, são reaproveitadas aqui para não somar luzes à cena.
  const novas = []; for (const x of [33.2, 37.6, 41.6]) { const f = new THREE.Group(); mesh(new THREE.BoxGeometry(1.25, .06, .2), M.white, 0, 0, 0, f); const tm = new THREE.MeshStandardMaterial({ color: 0x55575a, emissive: 0xcfe4d8, emissiveIntensity: 0, roughness: .4 }); for (const z of [-.05, .05]) mesh(new THREE.CylinderGeometry(.014, .014, 1.18, 10).rotateZ(Math.PI / 2), tm, 0, -.05, z, f).castShadow = false; f.position.set(x, H - .36, 0); if (x === 37.6) f.rotation.z = .13; scene.add(f); novas.push({ x, tm }); }
  const extra = new THREE.SpotLight(0xc4dccd, 0, 9, 1.15, .9, 2); extra.position.set(37.6, H - .46, 0); extra.target.position.set(37.6, 0, 0); scene.add(extra, extra.target);
  W.ala = () => { const velhas = W.lamps, ls = [velhas[0].l, extra, velhas[1].l]; velhas.forEach((q) => { q.tm.emissiveIntensity = 0; }); W.lamps = novas.map(({ x, tm }, i) => { const l = ls[i]; l.color.setHex(0xc4dccd); l.angle = 1.15; l.penumbra = .9; l.distance = 9; l.position.set(x, H - .46, 0); l.target.position.set(x, 0, 0); if (l.castShadow) l.shadow.needsUpdate = true; return { l, tm, power: 15, pisca: i + 1 }; }); };
  const ex = mesh(new THREE.PlaneGeometry(.5, .17), new THREE.MeshStandardMaterial({ color: 0x220303, emissive: 0xff2412, emissiveMap: P.plate('SAÍDA'), emissiveIntensity: .8 }), 29.96, 2.62, 0); ex.rotation.y = -Math.PI / 2; const el = new THREE.PointLight(0xff2a14, .7, 6, 2); el.position.set(29.6, 2.5, 0); scene.add(el);

  // --- O que a câmera reconhece
  const S = (id, x, y, z, size, max, title, note, n) => W.subjects.push({ id, pos: v3(x, y, z), size, max, title, note, normal: n, doc: ['aviso', 'documento'].includes(id) });
  S('aviso', 3, 1.55, 1.47, .3, 2.6, 'Aviso interno', 'O segredo do cadeado estava no quadro da sala 3. Alguém apagou.', v3(0, 0, -1));
  S('quadro', 4.05, 1.66, 5.7, 1.1, 7, 'Quadro da sala 3', 'A olho nu está apagado. O flash pega o que ficou no pó de giz.', v3(1, 0, 0));
  S('documento', 19.35, top, -4.5, .3, 2.2, 'Solicitação de encerramento', 'Minha assinatura. Tem algo escrito embaixo, pequeno demais para ler daqui.', v3(0, 1, 0));
  S('relogio', 12.98, 2.45, 4.6, .4, 7, 'Marca na parede da sala 3', 'Um círculo limpo na tinta. Alguma coisa ficou pendurada aqui por muito tempo.', v3(-1, 0, 0));
  S('cadeira', 25.6, .75, .75, .6, 6, 'Cadeira de rodas', 'Vazia. Mas o assento está afundado, como se tivesse alguém.', null);
  S('mesa', 41, .95, 5.7, 2.2, 9, 'Refeitório', 'Não havia nada disso na mesa quando eu fotografei. Nem ele.', null);
  S('parede', 38.66, 1.55, 1.48, 1, 6, 'Escrita na parede', 'Quem escreveu separa os que morreram aqui dos que vieram depois. A última linha só existe na foto.', v3(0, 0, -1)); W.subjects.slice(-2).forEach((s) => (s.off = true));
  W.interact.push({ id: 'refeitorio', pos: v3(41.4, 1.1, 1.5), label: 'Porta do refeitório' }, { id: 'chave', pos: v3(), label: 'Pegar o molho de chaves', off: true }, { id: 'aviso', pos: v3(3, 1.55, 1.45), label: 'Aviso colado na parede — fotografe para ler', passive: true }, { id: 'cadeado', pos: v3(17.6, 1.15, -1.45), label: 'Cadeado de segredo' }, { id: 'pistola', pos: v3(20.05, .85, -4.62), label: 'Pegar a pistola' }, { id: 'arquivo', pos: v3(19.72, .82, -4.42), label: 'Pegar a fotografia do arquivo' }, { id: 'documento', pos: v3(19.35, .82, -4.5), label: 'Documento — fotografe para ler', passive: true }, { id: 'portao', pos: v3(29.9, 1.1, 0), label: 'Portão' }, { id: 'entrada', pos: v3(.05, 1.1, 0), label: 'Porta de entrada' });
  W.M = M; W.moon = moon; buildTempestade(W, { scene, M, mesh, boxG }); return W;
}
