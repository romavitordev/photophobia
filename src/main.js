import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ROOMS, buildWorld } from './world.js';
import { buildBody } from './body.js';
import { rigView } from './hands.js';
import { Entity } from './entity.js';
import { PhotoCamera } from './photo.js';
import { Post } from './post.js';
import { Sound } from './audio.js';
import { cookie } from './paper.js';
import { Menu } from './menu.js';
import * as save from './save.js';
import { Zelador } from './zelador.js';
import { Glutao } from './glutao.js';
import { assar, matCadaver } from './refeitorio.js';
import { ModoFoto } from './modofoto.js';
import { Cadeado } from './cadeado.js';
import { Entrada } from './entrada.js';
import { LAYER, clamp, damp, pushOut, rayBoxes, v3 } from './util.js';

document.querySelector('#ver').textContent = `versão ${__VERSAO__}`;
const $ = (s) => document.querySelector(s), EYE = 1.66, CROUCH = 1.02, FOV = 68;
const params = new URLSearchParams(location.search), dev = import.meta.env.DEV || params.has('teste');
const renderer = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, 1, .03, 60); scene.add(cam); cam.layers.enable(LAYER.EYE);
const snd = new Sound(); let code = String(1000 + Math.floor(Math.random() * 9000));
const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .008;

const P = { pos: v3(1.6, 0, 0), vel: v3(), yaw: -Math.PI / 2, pitch: 0, h: EYE, hp: 100, bob: 0, camUp: false, shake: 0, kick: 0 };
const G = { state: 'boot', time: 0, gun: false, mag: 0, reserve: 0, reload: 0, swap: 0, step: 'inicio', t: 0, lampT: 0, hurt: 0, soft: false, seen: {} };
const keys = {}, sub = { t: 0 };
let W, ent, zel, glut, studio, photo, post, torch, bounce, dust, gun, handCam, muzzle, high = true, escala = 1;

const GOALS = { inicio: 'Encontre a diretoria.', cadeado: 'A diretoria está trancada. Descubra o segredo, ou escute os discos do cadeado.', codigo: 'Leia o segredo na foto (Tab) e abra a diretoria.', diretoria: 'Registre o que restou do inquérito na diretoria.', sair: 'Volte ao corredor.', confronto: 'Use o visor para encontrá-la. Fotografe para dar corpo. Só então atire.', registro: 'Fotografe-a uma última vez.', cadeira: 'Alguém está na cadeira de rodas, no fim do corredor. Fotografe-a de perto (Q).', fim: 'Saia por onde entrou.', fuga: 'CORRA. Volte para a porta de entrada.', encurralado: 'Trancada. Atire nela.', porta: 'Saia por onde entrou.', chave: 'Ache a chave do zelador. Ela abre o portão de ferro.', refeitorio: 'Siga pelo corredor atrás do portão.', volta: 'Saia do refeitório.' };
const say = (text, t = 4.5) => { $('#sub').textContent = inp.texto(text); sub.t = t; };
const SAFE = ['inicio', 'cadeado', 'codigo', 'diretoria', 'sair', 'cadeira', 'fim', 'porta', 'chave', 'refeitorio', 'volta'];
const goal = (s) => { if (s !== G.step && SAFE.includes(s)) G.auto = 1; G.step = s; G.t = 0; obj(GOALS[s]); };

async function init() {
  const sounds = snd.preload(import.meta.env.BASE_URL + 'assets/');
  W = await buildWorld(scene, renderer, code, (k) => ($('#pct').textContent = Math.round(k * 90)));
  ent = new Entity(scene, await buildBody(W.lib.corpo_presenca, 'presenca'), W, snd); photo = new PhotoCamera(renderer, scene, cam, W, snd);
  torch = new THREE.SpotLight(0xffe9c9, 0, 26, .54, .6, 1.75); torch.map = cookie(); torch.castShadow = true; torch.shadow.mapSize.set(1024, 1024); torch.shadow.camera.near = .12; torch.shadow.bias = -.0008; torch.shadow.normalBias = .012; scene.add(torch, torch.target);
  bounce = new THREE.PointLight(0xffe2bd, 0, 7, 1.8); scene.add(bounce); muzzle = new THREE.PointLight(0xffb066, 0, 12, 1.8); scene.add(muzzle);
  dust = makeDust(); makeHands(); photo.dim = [torch, bounce];
  glut = new Glutao(scene, await buildBody(W.lib.corpo_glutao, 'glutao'), W, snd); glut.nome = 'O glutão'; const velho = await buildBody(W.lib.corpo_zelador, 'zelador'); corpses(velho);
  zel = new Zelador(scene, velho, W.chair, snd); photo.hidden = zel; await sounds;
  pad.lock = new Cadeado(renderer, scene.environment, { abrir: unlock, som: (n, certo) => { if (n === 'abre') return snd.lock(true); snd.disc(certo); } });
  studio = new ModoFoto({ renderer, scene, cam, W, torch, snd, hide: [gun, handCam, photo.flash, muzzle], high: () => high, old: () => zel, actors: () => [ent, zel, glut].filter((a) => a.b.root.visible && a.state !== 'oculto'), get soft() { return OPT.soft; }, onExit: () => { G.state = 'pausa'; renderer.setRenderTarget(null); if (G.fromGame) return resume(); snd.menu(true); menu.open('pausa'); } });
  await photo.archive(); W.ref.escrito(1); cam.layers.enable(LAYER.PHOTO); await renderer.compileAsync(scene, cam); cam.layers.disable(LAYER.PHOTO); W.ref.escrito(0); W.ref.all.visible = false; W.temp.all.visible = false;
  const b = $('#boot-ok'), slot = pending(); b.disabled = false; b.textContent = 'Continuar'; b.focus(); setQuality(); requestAnimationFrame(loop);
  snd.mundo = { boxes: W.boxes, salas: ROOMS, aberta: (id) => (id === 'diretoria' ? W.doors.dir.box.off : id === 'refeitorio' ? W.ref.aberto : true) };
  b.onclick = async () => { OPT.soft = $('#soft').checked; applyOptions(); goFull(); snd.lados(OPT.invL); snd.start(); snd.volume(OPT.vol); $('#boot').hidden = true; if (slot && await load(slot)) return; title(); };
}
// Corpos do banquete: adultos sem identidade. Nenhum representa uma vítima do atentado.
function corpses(body) {
  const m = matCadaver(), R = (B, n, x, y = 0, z = 0) => B[n].rotation.set(x, y, z), t = W.ref, y0 = W.ref.corpo.y;
  const deitado = assar(body, (B) => { B.hips.position.y = .98; for (const n in B) R(B, n, 0); R(B, 'head', -.25, .9, .1); R(B, 'neck', -.15); R(B, 'armL', .1, 0, .5); R(B, 'elbowL', -.5); R(B, 'armR', -.3, 0, -1.25); R(B, 'elbowR', -.25); R(B, 'hipL', -.12, 0, .1); R(B, 'kneeL', .3); R(B, 'hipR', -.05, 0, -.16); R(B, 'kneeR', .12); });
  deitado.rotateX(-Math.PI / 2); deitado.translate(0, .12, .95); t.cadaver(deitado, m, -.05, 0, -.02, Math.PI / 2 + .06);
  const caido = (d) => assar(body, (B) => { B.hips.position.y = .53; for (const n in B) R(B, n, 0); R(B, 'spine', .45); R(B, 'chest', .55); R(B, 'neck', .3); R(B, 'head', .1, d * .8, d * .2); for (const [k, s] of [['L', 1], ['R', -1]]) { R(B, 'hip' + k, -1.5, 0, s * .12); R(B, 'knee' + k, 1.45); R(B, 'arm' + k, -1.5 - s * d * .2, 0, s * .35); R(B, 'elbow' + k, -.7 - s * .3, 0, -s * .5); } });
  const a = caido(1), b = caido(-1), seat = (g, x, z, ry) => t.cadaver(g, m, x, -y0, z, ry); seat(a, -1.29, -1.08, .05); seat(b, 2.14, -1.08, -.1); seat(b, -2.14, 1.1, Math.PI + .1); seat(a, 3.98, 0, -Math.PI / 2);
}
function setQuality() { high = OPT.q === 'alta' && !params.has('leve'); torch.shadow.mapSize.setScalar(high ? 2048 : 1024); torch.shadow.map?.dispose(); torch.shadow.map = null; resize(true); }
function resize(rebuild) { const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio, high ? 1.5 : 1) * (high ? 1 : inp.toque ? 1.1 : .75) * escala; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); if (rebuild === true || !post) { post?.dispose(); post = new Post(renderer, scene, cam, high); } post.size(w, h, pr); }

function makeDust() {
  const n = 1400, p = new Float32Array(n * 3); for (let i = 0; i < p.length; i++) p[i] = Math.random() * 8; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, o: { value: v3() }, d: { value: v3() }, k: { value: 1 }, px: { value: 700 } },
    vertexShader: `uniform float t,px;uniform vec3 o,d;varying float a;void main(){vec3 p=position+vec3(sin(t*.11+position.y)*.3,-t*.012,cos(t*.09+position.x)*.3);p=o+mod(p-o,8.)-4.;vec3 q=p-o;float r=length(q),c=dot(q/r,d);a=smoothstep(.885,.99,c)/(1.+r*r*.3)*smoothstep(.25,.7,r);vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(px*.0042/-v.z,.8,5.);}`,
    fragmentShader: 'uniform float k;varying float a;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.9,.74)*a*k*smoothstep(.5,.1,r)*.5,1.);}' });
  const o = new THREE.Points(g, m); o.frustumCulled = false; scene.add(o); return o;
}
// Mãos, pistola e DSLR em primeira pessoa.
function makeHands() {
  gun = rigView(W.lib.fp_pistola); gun.slide = gun.part('Slide'); gun.slideZ = gun.slide.position.z; gun.trigger = gun.part('Trigger');
  handCam = rigView(W.lib.fp_camera); handCam.lcd = handCam.part('LCD').material; handCam.led = handCam.part('LED').material; handCam.led.emissive.set(0xff2a10); handCam.lcd.emissive.set(0xffffff); handCam.lcd.emissiveIntensity = 0; cam.add(gun, handCam);
}
// A tela da câmera mostra a última foto tirada.
function showOnLcd(url) { new THREE.TextureLoader().load(url, (t) => { t.colorSpace = THREE.SRGBColorSpace; const m = handCam.lcd; m.emissiveMap?.dispose(); m.emissiveMap = t; m.emissiveIntensity = .16; m.needsUpdate = true; }); }

// --- Tela inicial, pausa, opções e salvamento
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } } };
const OPT = { q: matchMedia('(pointer: coarse)').matches ? 'leve' : 'alta', vol: .85, sens: 1, sensC: 1, invC: false, invL: false, vib: true, full: true, soft: matchMedia('(prefers-reduced-motion: reduce)').matches, ...JSON.parse(store.get('photophobia') || '{}') }; $('#soft').checked = OPT.soft;
function applyOptions() { G.soft = menu.soft = OPT.soft; store.set('photophobia', JSON.stringify(OPT)); }
function bindOptions(n) {
  const q = n.querySelectorAll('[name=q]'), s = n.querySelector('[name=soft]'), v = n.querySelector('[name=vol]'); q.forEach((i) => { i.checked = i.value === OPT.q; i.onchange = () => { OPT.q = i.value; applyOptions(); setQuality(); }; });
  const f = n.querySelector('[name=full]'); f.checked = OPT.full; f.onchange = () => { OPT.full = f.checked; applyOptions(); if (OPT.full) goFull(); else document.exitFullscreen?.().catch(() => {}); };
  const se = n.querySelector('[name=sens]'), vi = n.querySelector('[name=vib]'); se.value = OPT.sens; se.oninput = () => { OPT.sens = +se.value; applyOptions(); }; const sc = n.querySelector('[name=sensC]'), iv = n.querySelector('[name=invC]'); sc.value = OPT.sensC; sc.oninput = () => { OPT.sensC = +sc.value; applyOptions(); }; iv.checked = OPT.invC; iv.onchange = () => { OPT.invC = iv.checked; applyOptions(); }; vi.checked = OPT.vib; vi.onchange = () => { OPT.vib = vi.checked; applyOptions(); inp.vibra(.7); }; if (!document.documentElement.requestFullscreen) { f.closest('label').hidden = true; n.querySelector('.ios').hidden = false; }
  const il = n.querySelector('[name=invL]'), tl = n.querySelector('.lados'); il.checked = OPT.invL; il.onchange = () => { OPT.invL = il.checked; snd.lados(OPT.invL); applyOptions(); };
  tl.onclick = () => { clearTimeout(tl.t); snd.lado(-1); tl.textContent = 'Agora: ESQUERDA'; tl.t = setTimeout(() => { snd.lado(1); tl.textContent = 'Agora: DIREITA'; tl.t = setTimeout(() => (tl.textContent = 'Testar os lados do som'), 1300); }, 1500); };
  s.checked = OPT.soft; s.onchange = () => { OPT.soft = s.checked; applyOptions(); }; v.value = OPT.vol; v.oninput = () => { OPT.vol = +v.value; snd.volume(OPT.vol); applyOptions(); };
}
const menu = new Menu({
  objetivos: GOALS, opcoes: bindOptions, som: (k) => (k === 'falha' ? snd.glitch() : snd.pick(k === 'escolhe')), novo: begin, continuar: resume, foto: photoMode, sair: () => location.reload(),
  podeSalvar: () => (G.saving ? 'Salvando.' : SAFE.includes(G.step) && !ent.physical && !(G.release > 0) && !zel.busy && !glut.busy ? null : 'Agora não. Ela está aqui.'),
  carregar: (slot) => (G.playing ? (sessionStorage.setItem('ph-load', slot), location.reload()) : load(slot)), // no meio do jogo, recarrega para partir de um mundo limpo
  salvar: async (slot) => { const e = await saveTo(slot); if (e) menu.show('aviso', e); else resume(); },
});
function pending() { try { const s = sessionStorage.getItem('ph-load'); sessionStorage.removeItem('ph-load'); return s; } catch { return null; } }
function title() { G.state = 'menu'; $('#hud').hidden = true; snd.menu(true); menu.open('menu'); }
function enter() { cam.layers.disable(LAYER.GHOST); ent.hide(); ent.solid = 0; post.u.sig.value = post.u.burst.value = 0; snd.menu(false); menu.close(); $('#hud').hidden = false; G.state = 'jogo'; G.playing = true; lockMouse(); goFull(); }
function begin() { enter(); goal('inicio'); say('Eu disse que não precisava voltar aqui.', 5); }
function pause() { if (G.state !== 'jogo') return; overlay('pausa'); $('#hud').hidden = true; snd.menu(true); snd.entity(ent.pos, 0, 0); menu.open('pausa'); }
function photoMode() { G.fromGame = G.state === 'jogo'; if (G.fromGame) { overlay('pausa'); $('#hud').hidden = true; snd.entity(ent.pos, 0, 0); } if (G.state !== 'pausa') return; menu.close(); snd.menu(false); post.u.sig.value = post.u.burst.value = 0; G.state = 'foto'; studio.enter(); }
function resume() { post.u.sig.value = post.u.burst.value = 0; snd.menu(false); menu.close(); $('#hud').hidden = false; G.state = 'jogo'; lockMouse(); goFull(); }
async function saveTo(slot) { // devolve a mensagem de erro, ou nada
  G.saving = true; const snap = { slot, v: 1, when: Date.now(), time: G.time, code, step: G.step, seen: { ...G.seen }, scare: G.scare ? (G.scare === 3 ? 3 : 1) : 0, gun: G.gun, mag: G.mag, reserve: G.reserve, archive: !!it('arquivo').off, ammo: W.ammo.map((i) => !!i.off), lastX: G.lastX, p: { x: P.pos.x, z: P.pos.z, yaw: P.yaw, pitch: P.pitch, hp: P.hp, torch: P.torch !== false } };
  try { snap.photos = await save.packPhotos(photo.photos.slice()); await save.write(snap); const e = $('#saved'); e.textContent = 'Jogo salvo'; e.classList.add('on'); setTimeout(() => e.classList.remove('on'), 2200); } catch (e) { console.warn(e); return 'Não foi possível salvar. O navegador pode estar em modo privado ou sem espaço.'; } finally { G.saving = false; if (menu.isOpen && menu.mode === 'pausa' && menu.view === 'raiz') menu.show('raiz'); }
}
async function load(slot) {
  const s = await save.read(slot).catch(() => null); if (!s) { menu.show('aviso', 'Esse salvamento não abriu.'); return false; }
  enter(); code = s.code; W.setCode(code); Object.assign(G, { time: s.time, seen: s.seen, scare: s.scare, gun: s.gun, mag: s.mag, reserve: s.reserve, lastX: s.lastX, release: 0 }); P.pos.set(s.p.x, 0, s.p.z); Object.assign(P, { yaw: s.p.yaw, pitch: s.p.pitch, hp: s.p.hp, torch: s.p.torch });
  photo.photos = save.unpackPhotos(s.photos); if (photo.photos.length) showOnLcd(photo.photos.at(-1).url); if (s.gun) { it('pistola').off = true; W.pistol.visible = false; } if (s.archive) { it('arquivo').off = true; W.archivePrint.visible = false; }
  W.ammo.forEach((i, n) => { if (s.ammo?.[n]) { i.off = true; i.obj.visible = false; } }); if (G.seen.velho) zel.state = 'fim';
  if (s.step === 'fim' && !G.seen.velho) s.step = 'cadeira'; // salvamentos de antes desta etapa
  if (G.seen.escrito) { W.ref.escrito(1); sub4('parede').off = false; W.ref.abrir(true); sub4('mesa').off = !!G.seen.glutao; } if (G.seen.glutao) { W.ref.podre(true); glut.gone(); W.ref.bancoSolido(false); }
  goal(s.step); G.auto = 0; if (['diretoria', 'sair', 'cadeira', 'fim', 'porta', 'chave', 'refeitorio', 'volta'].includes(s.step)) { it('cadeado').off = true; W.doors.lock.visible = false; W.doors.dir.box.off = true; W.doors.dir.target = W.doors.dir.obj.rotation.y = 1.7; }
  if (['sair', 'cadeira', 'fim', 'porta', 'chave', 'refeitorio', 'volta'].includes(s.step)) W.lamps.forEach((l) => (l.dead = true)); if (['porta', 'chave'].includes(s.step)) deixaChave(); if (['refeitorio', 'volta'].includes(s.step)) abrePortao(true); if (s.step === 'sair') { ent.hp = 100; ent.appear(26, 0, 'espreita'); } if (s.gun && !s.mag && !s.reserve) resupply(); return true;
}
// Câmera da tela inicial: três cantos da escola; nas falhas de sinal, algo aparece no corredor.
const SHOTS = [[3.2, 1.55, .35, 15, 1.35, 0], [12.4, 1.6, 7.4, 5, 1.2, 3.6], [27.5, 1.3, -.4, 16, 1.4, .1]];
function titleShot(dt) {
  const T = G.shotT = (G.shotT ?? 0) + dt, i = Math.floor(T / 11) % SHOTS.length, s = SHOTS[i], b = menu.update(dt); if (i !== G.shot) { if (G.shot !== undefined) menu.kick(.4); G.shot = i; G.haunt = 0; }
  if (b && !G.wasB) G.haunt = (G.haunt || 0) + 1; G.wasB = b; cam.position.set(s[0], s[1], s[2]); cam.lookAt(s[3], s[4] + Math.sin(T * .31) * .05, s[5] + Math.sin(T * .23) * .5); cam.updateMatrixWorld(); snd.listener(cam.position, cam.getWorldDirection(v3()), dt); if ((G.trov = (G.trov ?? 5) - dt) <= 0) { G.trov = 16 + Math.random() * 14; snd.thunder(.5 + Math.random() * .3, .3); }
  const see = b && i !== 1; ent.b.root.visible = !!see; if (see) { const dir = Math.sign(s[3] - s[0]), d = Math.max(2.6, 7.5 - G.haunt * 1.4); ent.b.root.position.set(s[0] + dir * d, 0, .1); ent.b.root.rotation.y = -dir * Math.PI / 2; ent.b.setSolid(1); ent.b.pose(ent, dt); }
  lights(dt); post.u.sig.value = OPT.soft ? .55 : 1; post.u.burst.value = b;
}
// Depois do Esc o navegador recusa a captura do mouse por cerca de um segundo: tenta de novo uma vez.
// Pedir o mouse com o Esc ainda pressionado faz o navegador soltá-lo em seguida e a pausa abrir sozinha: espera a tecla subir.
let escDown = false, wantLock = false;
const lockMouse = (again = true) => { if (inp.modo !== 'teclado') return; if (escDown) { wantLock = true; return; } try { $('#c').requestPointerLock()?.catch?.(() => { if (again) setTimeout(() => G.state === 'jogo' && !document.pointerLockElement && lockMouse(false), 1300); else if (!dev) say('Clique na tela para olhar em volta.'); }); } catch { /* sem suporte */ } };
let fresh = false; // o primeiro movimento depois de prender o mouse traz o salto da posição antiga
let soltei = false; // o aviso de mouse solto pelo próprio jogo chega um quadro depois: se a galeria já fechou, não é motivo para pausar
document.addEventListener('pointerlockchange', () => { fresh = true; const eu = soltei; soltei = false; if (!document.pointerLockElement && G.state === 'jogo' && !eu) pause(); });
// Tela cheia. Com o teclado reservado (Chrome e Edge), Esc chega ao jogo e só sai da tela cheia quando segurado; Ctrl+W deixa de fechar a aba ao andar agachado.
const goFull = () => { if (!OPT.full || document.fullscreenElement || (dev && !params.has('cheia'))) return; document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.then(() => { if (inp.toque) screen.orientation?.lock?.('landscape')?.catch?.(() => {}); return navigator.keyboard?.lock?.(['Escape', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyF', 'KeyR', 'KeyQ', 'KeyC', 'KeyP', 'KeyH']); })?.catch?.(() => {}); };
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) { navigator.keyboard?.unlock?.(); if (G.state === 'jogo') pause(); } });
addEventListener('beforeunload', (e) => { if (G.state === 'jogo' && !dev) e.preventDefault(); });
addEventListener('keydown', (e) => { if (e.code === 'Escape') escDown = true; }, true);
addEventListener('keyup', (e) => { if (e.code !== 'Escape') return; escDown = false; if (wantLock) { wantLock = false; if (G.state === 'jogo') lockMouse(); } }, true);
const overlay = (s) => { G.state = s; if (document.pointerLockElement) { soltei = true; document.exitPointerLock(); } photo.raise(false); G.ads = false; for (const k in keys) keys[k] = false; };
const sub4 = (id) => W.subjects.find((s) => s.id === id);
const back = () => { const viu = G.state === 'galeria'; photo.gallery.open(false); pad.lock.hide(); snd.atento(false); W.lockModel.userData.dials.forEach((d, i) => (d.rotation.x = pad.lock.goal[i])); $('#hud').hidden = false; G.state = 'jogo'; lockMouse(); if (viu) despertar(); };

const abreGaleria = () => { if (G.state !== 'jogo' || zel.attacking) return; overlay('galeria'); photo.gallery.open(true); };
addEventListener('resize', () => post && resize());
addEventListener('keydown', (e) => {
  if (e.code === 'Tab' && ['jogo', 'galeria'].includes(G.state)) { e.preventDefault(); if (e.repeat) return; if (G.state === 'jogo') abreGaleria(); else back(); return; }
  if (e.code === 'Escape') { e.preventDefault(); if (e.repeat) return; if (['galeria', 'cadeado'].includes(G.state)) back(); else if (menu.isOpen) menu.back(); else if (G.state === 'jogo') pause(); return; }
  if (G.state === 'cadeado') return pad.lock.key(e); if (G.state !== 'jogo') return;
  if (/^(Space|Arrow|Control)/.test(e.code) || (e.ctrlKey && e.code !== 'KeyR')) e.preventDefault(); keys[e.code] = true; if (e.repeat) return;
  if (e.code === 'KeyF') lanterna(); if (e.code === 'KeyE') use(); if (e.code === 'KeyR') reload(); if (e.code === 'KeyQ' || e.code === 'KeyC') toggleCam(); if (e.code === 'KeyP') photoMode();
});
addEventListener('keyup', (e) => (keys[e.code] = false)); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
document.addEventListener('mousemove', (e) => { if (G.state !== 'jogo' || zel?.attacking || !document.pointerLockElement) return; if (fresh) { fresh = false; return; } const s = .0021 * cam.fov / FOV * OPT.sens; P.yaw -= clamp(e.movementX, -150, 150) * s; P.pitch = clamp(P.pitch - clamp(e.movementY, -150, 150) * s, -1.45, 1.45); });
$('#c').addEventListener('mousedown', (e) => { if (G.state !== 'jogo') return; if (!document.pointerLockElement && !dev) return lockMouse(); if (e.button === 1) { e.preventDefault(); toggleCam(); } if (e.button === 2) mirar(true); if (e.button === 0) disparo(); });
const disparo = () => (photo.up && !zel.attacking ? snap() : fire()), lanterna = () => { P.torch = !P.torch; snd.dry(); }, zoom = (k) => { if (G.state === 'jogo' && photo.up) photo.zoomT = clamp(photo.zoomT * k, 1, 4); };
const mirar = (on) => { if (!on) { G.ads = false; return; } if (zel.attacking) return; photo.raise(false); if (G.gun) G.ads = true; else if (!G.seen.semArma) { G.seen.semArma = 1; say('Ainda não tenho uma arma. Q levanta a câmera.'); } };
const toggleCam = () => { if (zel.attacking) return; G.ads = false; photo.raise(!photo.up); };
addEventListener('mouseup', (e) => { if (e.button === 2) G.ads = false; }); addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('wheel', (e) => zoom(e.deltaY < 0 ? 1.18 : 1 / 1.18), { passive: true });
$('#g-close').onclick = back; $('#p-no').onclick = back;

// --- Interação
function target() { const d = cam.getWorldDirection(v3()); let best = null; for (const i of W.interact) { if (i.off) continue; const t = i.pos.clone().sub(cam.position), L = t.length(); if (L > 2) continue; const a = t.normalize().dot(d); if (a > .9 && (!best || a > best.a) && rayBoxes(W.boxes, cam.position, t, L, true) > L - .3) best = { i, a }; } return best?.i; }
const it = (id) => W.interact.find((i) => i.id === id);
function use() {
  const i = target(); if (!i || photo.up) return;
  if (i.id === 'cadeado') { if (G.step === 'inicio') goal('cadeado'); openPad(); }
  if (i.id === 'pistola') { i.off = true; W.pistol.visible = false; G.gun = true; G.mag = 8; G.reserve += 4; G.swap = .5; snd.reload(); say('Oito no carregador, quatro soltos. Torcia para nunca mais precisar. Botão direito mira.', 6); G.creak = 3; }
  if (i.id === 'arquivo') { i.off = true; W.archivePrint.visible = false; photo.addArchive(); say('Uma foto da sala 3, do dia da perícia. Está no cartão. Dá para comparar.'); }
  if (i.id === 'municao') { i.off = true; i.obj.visible = false; G.reserve += 6; snd.play('carregador3', { vol: .6 }); say(G.gun ? 'Seis ainda prestam.' : 'Nove milímetros, seis ainda prestam. Falta a arma.', 3); }
  if (i.id === 'refeitorio') { snd.lock(false); say('Trancada. Está quente do outro lado.'); }
  if (i.id === 'chave') { i.off = true; W.key.visible = false; G.seen.chave = 1; snd.play('cadeado1', { vol: .5, rate: 1.5 }); obj('Abra o portão de ferro, no fim do corredor.'); say('As chaves do zelador. Uma delas é de portão.', 5); }
  if (i.id === 'portao') { if (CACA.includes(G.step)) { snd.lock(false); say('Fechado! A porta de entrada, rápido.', 2.5); } else if (G.seen.chave) { snd.lock(true); snd.creak(v3(30, 1.2, 0), 1.4); abrePortao(); goal('refeitorio'); say('Abriu. Não tinha luz desse lado, da última vez.', 5); } else { snd.lock(false); say(G.step === 'chave' ? 'Fechadura velha. Preciso da chave.' : 'Trancado. Fechadura velha, de chave grande.'); } }
  if (i.id === 'entrada') { if (['fuga', 'porta'].includes(G.step)) trancada(); else { snd.lock(false); say(['encurralado', 'chave', 'refeitorio', 'volta'].includes(G.step) ? 'Trancada. Por aqui eu não saio.' : G.step === 'cadeira' ? 'Emperrada. ...E aquela cadeira continua rangendo, lá no fundo.' : G.step === 'fim' ? 'Emperrada. ...Tem alguma coisa atrás de mim.' : 'Ainda não. Não sem uma foto que preste.'); if (G.step === 'fim') chase(); } }
  if (i.passive) say('Fotografe. No cartão dá para ampliar e ler.');
}
function openPad() { overlay('cadeado'); $('#hud').hidden = true; pad.lock.show(code); snd.atento(true); if (G.step === 'cadeado' && !G.seen.escuta) { G.seen.escuta = 1; say('Não sei o segredo. Mas cadeado velho fala: um dos cliques soa mais alto.', 6); } }
function unlock() { it('cadeado').off = true; W.doors.lock.visible = false; W.doors.dir.box.off = true; W.doors.dir.target = 1.7; back(); snd.creak(v3(17.2, 1, -1.5), 1); goal('diretoria'); }

// --- Fotografar
async function snap() {
  const s = await photo.shoot(ent, [gun, handCam, dust]); if (!s) return; s.photo.ready.then(() => !s.photo.subjects.some((q) => q.id === 'mesa' && !glut.busy) && showOnLcd(s.photo.url)); // a mesa só se revela na galeria
  if (!G.soft) post.u.white.value = .75; const ids = s.photo.subjects.map((q) => q.id);
  if (s.vulto) { zel.reveal(); say('Tem um homem na cadeira. Ele não estava aí.', 1.4); }
  if (s.entity) {
    if (ent.photographable) { ent.materialize(s.locked); if (ent.solid < .1) post.u.noise.value = 1; if (!G.seen.mat) { G.seen.mat = 1; say('A foto deu corpo a ela. Agora posso acertar. E ela também.', 4); } else if (!s.locked) say('Fora de foco. Não vai durar.', 2.5); }
    else if (ent.fallen && G.step === 'registro') { goal(G.seen.velho ? 'fim' : 'cadeira'); G.lastX = P.pos.x; say('Olhe a foto. (Tab)', 3.4); G.release = 1; }
  }
  if (G.step === 'cadeira' && !s.vulto && zel.state === 'oculto' && ids.includes('cadeira')) say('Longe demais. Preciso chegar mais perto da cadeira.', 4);
  if (glut.state === 'oculto' && G.step === 'refeitorio' && P.pos.z > 1.6) { const ok = ids.includes('mesa'); obj(ok ? 'Olhe a foto da mesa (Tab).' : 'Fotografe a mesa inteira (Q).'); say(ok ? 'Saiu diferente. Quero ver isso no cartão. (Tab)' : 'Não pegou a mesa. Preciso dela no quadro.', 5); }
  for (const id of ids) { if (G.seen[id]) continue; G.seen[id] = 1;
    if (id === 'aviso') { say('“Está anotado no quadro da sala 3.” E alguém apagou.'); if (['inicio', 'cadeado'].includes(G.step)) goal('cadeado'); }
    if (id === 'quadro') { if (['inicio', 'cadeado'].includes(G.step)) goal('codigo'); say('Havia alguma coisa na foto que não está no quadro. (Tab)', 6); G.scare = 1; }
    if (id === 'documento') { say('Eu lembro de ter assinado. Não lembro de ninguém ter escrito embaixo.', 6); if (G.step === 'diretoria') { goal('sair'); blackout(); } }
    if (id === 'cadeira' && G.step !== 'cadeira') say(G.gun ? 'Vazia, daqui. Mas o assento está afundado. Preciso de uma foto mais de perto.' : 'Vazia. Mas o assento está afundado, como se tivesse alguém.', 5);
    if (id === 'parede') say('Tem mais uma linha na foto. (Tab)', 5);
    if (id === 'relogio') say('Só um círculo limpo na parede. O que ficava aqui?'); }
}
const obj = (t) => { if (G.objT !== t) { G.objT = t; $('#obj').textContent = inp.texto(t); } };
// Fechar a galeria depois de ver a foto da mesa: o que a câmera viu passa a valer para o olho.
function despertar() {
  if (glut.state !== 'oculto' || G.step !== 'refeitorio' || !photo.photos.some((p) => p.vista && p.subjects.some((s) => s.id === 'mesa'))) return;
  W.ref.podre(true); sub4('mesa').off = true; glut.wake(); G.cut = .7; snd.sting(); obj('Ele sempre esteve ali.'); say('Ele sempre esteve ali.', 3.5); const p = photo.photos.at(-1); if (p.url) showOnLcd(p.url);
}
function fimGlutao() { G.seen.glutao = 1; obj('...'); setTimeout(() => G.state === 'jogo' && say('Esse nunca pisou nesta escola. Veio de outro lugar, pelo cheiro.', 6), 2600); G.fed = 6.5; }
// Perseguição: ele corre até a porta por onde entrou, está trancada, e a única saída é enfrentá-la. Ela pode morrer a qualquer momento.
const CACA = ['fuga', 'encurralado'];
function trancada() {
  G.seen.trancada = 1; P.pos.x = Math.max(P.pos.x, .8); snd.lock(false); snd.thud(); P.shake = Math.max(P.shake, .5); if (G.step === 'porta') { goal('chave'); say('Trancada. Eu entrei por aqui. ...Só sobra o portão de ferro.', 6); return dicaPortao(6400); }
  goal('encurralado'); const f = cam.getWorldDirection(v3()); if (f.x < 0) ent.pos.x = Math.max(ent.pos.x, P.pos.x + 7); ent.flinch = Math.max(ent.flinch, 1.7); ent.atk = 0; snd.scream(); G.scream = 5; G.cut = .8; // de costas para ela, o jogador ganha tempo de se virar
  const falta = G.mag + G.reserve < 14; if (falta) G.reserve = 14 - G.mag; say('Trancada. Eu entrei por aqui.', 2.6); setTimeout(() => G.state === 'jogo' && G.step === 'encurralado' && say(falta ? 'Ainda tenho um carregador no bolso. É ela ou eu.' : 'É ela ou eu.', 3.5), 2700);
}
function fimCaca() { ent.hunt = false; G.release = -14.003; snd.scream(); goal(G.seen.trancada ? 'chave' : 'porta'); deixaChave(); say('Parou. ...De novo.', 3.4); if (G.seen.trancada) dicaPortao(3800); } // o corpo fica um tempo antes de se desfazer: dá para fotografar
const dicaPortao = (ms) => setTimeout(() => G.state === 'jogo' && G.step === 'chave' && !G.seen.chave && say('O velho disse que abria o portão de ferro todo dia. A chave ficou com ele.', 6.5), ms);
function deixaChave() { if (G.seen.chave) return obj('Abra o portão de ferro, no fim do corredor.'); const c = W.chair.position, i = it('chave'); W.key.position.set(c.x + Math.sin(W.chair.rotation.y) * .62, .012, c.z + Math.cos(W.chair.rotation.y) * .62); W.key.visible = true; i.pos.copy(W.key.position).setY(.05); i.off = false; }
function abrePortao(ja) { const g = W.doors.gate; g.open = true; g.box.off = true; it('portao').off = true; if (ja) g.obj.position.z = 1.85; W.ala(); }
function chase() { goal('fuga'); G.cut = 1.4; const x = clamp(P.pos.x + 8.5, 9, 28.6); ent.release = 0; G.release = 0; ent.chase(x); snd.scream(); G.scream = 5; }
function blackout() { W.lamps.forEach((l) => (l.dead = true)); snd.thud(); G.cut = 1.6; ent.hp = 100; ent.appear(26, 0, 'espreita'); G.check = 1; }

// --- Arma
const hipSpread = () => (G.ads ? .0025 : .016) + P.vel.length() * (G.ads ? .003 : .008);
const armed = () => G.gun && !photo.up && photo.k < .12 && G.swap <= 0 && G.reload <= 0;
function reload() { if (!G.gun || G.reload > 0 || G.mag === 8 || !G.reserve || photo.up) return; G.reload = 1.5; snd.reload(); }
function fire() {
  if (zel.attacking) return shootOldMan();
  if (!armed()) return; if (!G.mag) { snd.dry(); if (G.reserve) reload(); else resupply(); return; }
  G.mag--; snd.shot(); P.kick = 1; G.muzzle = .06; G.swap = .17; const d = cam.getWorldDirection(v3()), sp = hipSpread(); d.x += (Math.random() - .5) * sp; d.y += (Math.random() - .5) * sp; d.z += (Math.random() - .5) * sp; d.normalize();
  const wall = rayBoxes(W.boxes, cam.position, d, 40, true), g = glut.hitTest(cam.position, d, wall), h = ent.hitTest(cam.position, d, wall);
  if (g && (!h || g.k < h.k)) { gush(cam.position.clone().addScaledVector(d, g.k - .1)); if (glut.damage(g)) fimGlutao(); else if (!g.coracao && !G.seen.coracao && (G.surdo = (G.surdo ?? 0) + 1) === 3) say('Ele nem sente. A câmera já me mostrou o que ele é. Quero olhar de novo. (Q)', 5); } else if (h) { gush(cam.position.clone().addScaledVector(d, h.k - .1)); if (ent.damage(h)) { if (CACA.includes(G.step)) fimCaca(); else { goal('registro'); say('Parou.', 3); } } } else if (wall < 39) puff(cam.position.clone().addScaledVector(d, wall - .02));
  if (ent.state === 'eterea' && !G.seen.pass) { G.seen.pass = 1; say('As balas atravessam. Sem corpo, não há onde acertar.'); }
  if (!G.mag && !G.reserve) resupply();
}
// Queima-roupa: ele só solta no terceiro tiro. O clique vale com a câmera na mão ou o carregador vazio.
function shootOldMan() {
  if (zel.rec > .5) return; G.mag = Math.max(0, G.mag - 1); G.reload = 0; G.swap = 0; photo.raise(false); photo.k = 0; snd.shot(); P.kick = 1; P.shake = .7; G.muzzle = .08; if (!zel.shoot(cam)) { if (zel.tiros === 1) say('Ele não solta!', 1.4); return; }
  G.seen.velho = 1; G.auto = SAFE.includes(G.step) ? 1 : 0; G.prompt = ''; setTimeout(() => G.state === 'jogo' && say('Ele nem tinha uma arma.', 5), 2600);
}
function resupply() { // sempre há uma caixa para procurar: se todas acabaram, a mais distante volta
  if (ent.fallen && !glut.busy) return; const d = (i) => i.pos.distanceTo(P.pos); let left = W.ammo.filter((i) => !i.off).sort((a, b) => d(a) - d(b)); if (!left.length) { const f = W.ammo.slice().sort((a, b) => d(b) - d(a))[0]; f.off = false; f.obj.visible = true; left = [f]; } say(`Vazia. Vi uma caixa de munição ${left[0].where}.`, 6); }
const gush = (p) => { for (let i = 0; i < 3; i++) puff(p.clone().add(v3((Math.random() - .5) * .12, (Math.random() - .5) * .12, 0)), 0x3a0403); };
const puffs = []; function puff(p, color = 0x8a857a) { const o = new THREE.Mesh(new THREE.SphereGeometry(.05, 8, 6), new THREE.MeshStandardMaterial({ color, transparent: true, opacity: .5, depthWrite: false })); o.position.copy(p); scene.add(o); puffs.push({ o, t: 0 }); }

function hurt(n) { P.hp -= n; G.hurt = 1; P.shake = 1; G.regen = 5; snd.hurt(); if (P.hp <= 0) { snd.die(); overlay('morte'); showEnd('Mais uma.', 'O caso continua encerrado.', 'Tentar de novo', respawn); } }
function respawn() { Object.assign(P, { hp: 100, yaw: Math.PI, pitch: 0 }); P.pos.set(18.4, 0, -3.4); ent.hp = 100; ent.solid = 0; ent.atk = 0; if (G.gun) { G.mag = 8; G.reserve = Math.max(G.reserve, 8); } if (G.step === 'fuga') { P.pos.set(20, 0, 0); P.yaw = Math.PI / 2; chase(); } else if (G.step === 'encurralado') { P.pos.set(1.4, 0, 0); P.yaw = -Math.PI / 2; chase(); goal('encurralado'); ent.flinch = 1.4; } else if (G.step === 'refeitorio') { const w = glut.busy; P.pos.set(40.2, 0, -.4); P.yaw = Math.PI - .4; if (w) { glut.reset(); glut.wake(); } G.t = 0; obj(w ? 'Ele voltou a comer. Olhe para ele pelo visor antes de atirar.' : GOALS.refeitorio); } else if (['diretoria', 'cadeira', 'chave', 'volta'].includes(G.step)) goal(G.step); else { goal('sair'); ent.appear(26, 0, 'espreita'); } if (zel.state !== 'fim' && !G.seen.velho) zel.reset(); G.prompt = ''; G.state = 'jogo'; G.hurt = 0; lockMouse(); }
function showEnd(h, p, b, fn) { const e = $('#end'); e.hidden = false; e.querySelector('h2').textContent = h; e.querySelector('p').textContent = p; $('#again').textContent = b; $('#again').onclick = () => { e.hidden = true; fn(); }; $('#again').focus(); }
function finish() { overlay('fim'); showEnd('Fim do protótipo', `${photo.photos.length} fotos no cartão. Nenhuma confirma a sua conclusão.\n\nDaqui em diante a história ainda está sendo escrita.`, 'Recomeçar', () => location.reload()); }

// --- Simulação
function tick(dt) {
  G.t += dt; G.time += dt; if (G.auto && (G.auto += dt) > 1.6) { G.auto = 0; if (SAFE.includes(G.step)) saveTo('auto'); } post.u.white.value = Math.max(0, post.u.white.value - dt * 3); const held = zel.attacking, f = held ? 0 : (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) + inp.an.y, s = held ? 0 : (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + inp.an.x, cr = keys.ControlLeft || keys.ControlRight || inp.an.cr, run = (keys.ShiftLeft || inp.an.run) && f > (inp.an.run ? .35 : 0) && !cr && !photo.up && !G.ads; if (photo.up || G.reload > 0) G.aimT = 0; else G.aimT = G.ads && G.gun ? 1 : 0; G.aimK = damp(G.aimK || 0, held ? 0 : G.aimT, 14, dt);
  if (inp.an.lx || inp.an.ly) olhar(inp.an.lx * dt, inp.an.ly * dt, OPT.sensC * (G.ads ? .6 : 1));
  const L = Math.max(1, Math.hypot(f, s)), sp = (cr ? 1.05 : run ? 3.5 : photo.up || G.ads ? 1.15 : 1.95), sy = Math.sin(P.yaw), cy = Math.cos(P.yaw); P.vel.x = damp(P.vel.x, (-sy * f + cy * s) / L * sp, 9, dt); P.vel.z = damp(P.vel.z, (-cy * f - sy * s) / L * sp, 9, dt);
  P.pos.addScaledVector(P.vel, dt); pushOut(W.boxes, P.pos, .27); if (['fuga', 'porta'].includes(G.step) && P.pos.x < .95) trancada();
  const v = P.vel.length(), pb = P.bob; P.bob += v * dt * (run ? 1.05 : 1.3); if (Math.floor(pb) !== Math.floor(P.bob) && v > .4) snd.step(run); P.h = damp(P.h, cr ? CROUCH : EYE, 9, dt); P.camUp = photo.up;
  P.shake = Math.max(0, P.shake - dt * 2); P.kick = damp(P.kick, 0, 11, dt); const am = Math.min(1.7, v / 2) * .026, now = performance.now() / 1000, br = Math.sin(now * 1.3) * .004, swx = (Math.sin(now * .83) + Math.sin(now * 1.71) * .5) * .0035, swy = (Math.sin(now * .67 + 1) + Math.sin(now * 1.37) * .5) * .004; // câmera na mão
  if (held) { const h = zel.b.bone('head', v3()).add(v3(0, .015, 0)).sub(cam.position), y = Math.atan2(-h.x, -h.z), k = 1 - Math.exp(-22 * dt); P.yaw += Math.atan2(Math.sin(y - P.yaw), Math.cos(y - P.yaw)) * k; P.pitch += (Math.atan2(h.y, Math.hypot(h.x, h.z)) - P.pitch) * k; P.shake = Math.max(P.shake, .35); if (photo.up) photo.raise(false); photo.k = 0; G.swap = 0; }
  cam.position.set(P.pos.x + cy * Math.sin(P.bob * Math.PI) * am * .6, P.h + Math.abs(Math.cos(P.bob * Math.PI)) * am + br, P.pos.z - sy * Math.sin(P.bob * Math.PI) * am * .6);
  cam.rotation.set(P.pitch + swx + P.kick * .035 + (Math.random() - .5) * P.shake * .04, P.yaw + swy + (Math.random() - .5) * P.shake * .04, -s * v * .004 + P.shake * .03, 'YXZ');
  photo.update(dt, ent); post.u.noise.value = damp(post.u.noise.value, photo.active && ent.state === 'eterea' ? clamp(1 - ent.dist / 7, 0, 1) * (G.soft ? .3 : .9) : 0, 6, dt); const fov = photo.k > .5 ? 2 * Math.atan(Math.tan(27 * Math.PI / 180) / photo.zoom) * 180 / Math.PI : FOV - photo.k * 14 - (G.aimK || 0) * 17; if (Math.abs(fov - cam.fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(true);
  ent.update(dt, P, { hurt, faded: () => say('Perdeu o corpo. Está no corredor de novo, em algum lugar.', 3.5) }); zel.ready = G.gun && ['diretoria', 'sair', 'cadeira', 'fim'].includes(G.step) && !G.seen.velho && !ent.physical; zel.update(dt, P, cam, { say, hurt }); for (const a of [ent, zel, glut]) if (a.b.root.visible) a.b.olha(cam.position); glut.update(dt, P, { hurt }); story(dt); cantina(dt); haunt(dt); ambience(dt); lights(dt); view(dt);
  G.hurt = Math.max(P.hp < 35 ? .35 : 0, G.hurt - dt * .7); G.regen = Math.max(0, (G.regen || 0) - dt); if (!G.regen && P.hp < 60) P.hp = Math.min(60, P.hp + dt * 4); const danger = P.hp < 45 || (ent.photographable && ent.dist < 4.5) || ['caca', 'porta'].includes(glut.state); G.heart = (G.heart || 0) - dt; if (danger && G.heart <= 0) { snd.heart(); G.heart = P.hp < 45 ? .8 : 1.05; }
  G.swap = Math.max(0, G.swap - dt); if (photo.up && G.gun) G.swap = .42; if (G.reload > 0 && (G.reload -= dt) <= 0) { const n = Math.min(8 - G.mag, G.reserve); G.mag += n; G.reserve -= n; }
  const ef = clamp((v - 2.2) / 1.2, 0, 1) * .8 + (P.hp < 45 ? .5 : 0); G.puff = damp(G.puff || 0, ef, ef > (G.puff || 0) ? .8 : .25, dt); G.br = (G.br || 0) - dt * (.55 + G.puff); if (!snd.exert(G.puff) && G.puff > .1 && G.br <= 0) { G.br = 1.35; snd.breath(Math.min(1, G.puff)); }
  if (sub.t > 0 && (sub.t -= dt) <= 0) $('#sub').textContent = '';
  for (const q of puffs.slice()) { q.t += dt; q.o.scale.setScalar(1 + q.t * 4); q.o.material.opacity = .45 * (1 - q.t * 1.6); if (q.t > .6) { q.o.removeFromParent(); q.o.geometry.dispose(); q.o.material.dispose(); puffs.splice(puffs.indexOf(q), 1); } }
  const q = W.ref.porta; q.obj.rotation.y = damp(q.obj.rotation.y, q.target, 1.3, dt); const d = W.doors.dir; d.obj.rotation.y = damp(d.obj.rotation.y, d.target, 2, dt); if (W.doors.gate.open) W.doors.gate.obj.position.z = damp(W.doors.gate.obj.position.z, 1.85, 1, dt); snd.listener(cam.position, cam.getWorldDirection(v3()), dt);
}
function story(dt) {
  // Aparição breve ao sair da sala 3: vista a olho nu, some ao piscar da lanterna.
  if (G.scare === 1 && P.pos.z < 1.2 && P.pos.x > 4) { G.scare = 2; G.sT = 0; ent.appear(15.5, 0, 'aparicao'); ent.b.root.visible = false; }
  if (G.scare === 2) { const fw = cam.getWorldDirection(v3()), a = v3(15.5 - P.pos.x, 0, -P.pos.z).normalize(); if (!ent.b.root.visible && a.dot(fw) > .82) { ent.b.root.visible = true; ent.solid = 1; ent.state = 'fisica'; ent.flinch = 9; ent.stay = 99; snd.sting(); G.cut = .9; } if (ent.b.root.visible && (G.sT += dt) > .75) { ent.hide(); ent.solid = 0; ent.flinch = 0; G.scare = 3; say('...tem alguém aí?', 3); } }
  if (G.step === 'codigo' && G.t > 40 && !G.seen.hint) { G.seen.hint = 1; say('Os números estão na foto do quadro. Tab abre o cartão, a roda amplia.', 7); }
  if (G.step === 'sair' && P.pos.z > -1.35) { goal('confronto'); ent.set('eterea'); say('Frio. Alguma coisa está respirando neste corredor.', 5); }
  if (G.release && ent.fallen) { G.release += dt; ent.b.setSolid(clamp(1 - (G.release - 1) / 3, 0, 1)); if (G.release > 4) { ent.hide(); ent.solid = 0; G.release = 0; } }
  // O zelador é parte do caminho: a cadeira chama com luz, rangido e balanço até ser fotografada de perto.
  const calling = G.step === 'cadeira' && zel.state === 'oculto'; W.chairLamp.dead = !(W.key.visible || (G.step === 'cadeira' && ['oculto', 'falando', 'pulo'].includes(zel.state))); // a mesma luz mostra a chave no chão
  W.chair.rotation.y = calling ? zel.yaw + Math.sin(G.t * 7) * .09 * Math.max(0, Math.sin(G.t * 1.1)) : zel.yaw;
  if (calling && G.t > 4 && (G.callT = (G.callT ?? 0) - dt) <= 0) { G.callT = 5.5; snd.creak(W.chair.position, 1.2); if (!G.seen.cadeiraDica) { G.seen.cadeiraDica = 1; say('A cadeira de rodas, no fim do corredor. Está se mexendo sozinha.', 5); } }
  if (G.step === 'cadeira' && zel.state === 'falando') { const o = zel.line >= 3 ? 'Ele quer que você chegue mais perto.' : 'Ouça o homem da cadeira.'; if ($('#obj').textContent !== o) $('#obj').textContent = o; }
  if (G.step === 'cadeira' && (zel.state === 'fim' || (zel.state === 'morto' && zel.t > 5.5))) { goal('fim'); G.lastX = P.pos.x; }
  // Perseguição: começa quando ele tenta ir embora.
  if (G.step === 'fim' && !G.release && G.t > 5 && !zel.busy && (P.pos.x < (G.lastX ?? 20) - 1.5 || G.t > 45)) { chase(); say('Não olha para trás.', 3); }
  if (CACA.includes(G.step) && (G.scream -= dt) < 0) { G.scream = 4 + Math.random() * 3; snd.scream(); }
}
// O refeitório: a parede se escreve sozinha, a porta abre, a mesa espera a foto.
const PAREDE = v3(38.66, 1.55, 1.48);
// Quanto da tempestade se ouve de onde o jogador está: inteira na ala das janelas, mais baixa no resto da escola.
const trovoada = () => (P.pos.x > 29.6 ? (P.pos.z > 1.6 ? .6 : 1) : P.pos.z > 1.6 ? .55 : P.pos.z < -1.6 ? .3 : .38 + .3 * clamp((P.pos.x - 20) / 10, 0, 1));
const VENTO = { trovao: (f) => { snd.thunder(f, trovoada(), P.pos.z > 1.6 && P.pos.x < 20); if (P.pos.x > 29) P.shake = Math.max(P.shake, f > .85 ? .16 : .05); }, rajada: (p, i) => { snd.gust(p, i >= 0 ? 1 : .5); if (i >= 0 && !G.seen.vento) { G.seen.vento = 1; W.temp.raio(1); } } };
// Susto: depois de alguns segundos só de chuva, o raio cai no instante em que se encara a mensagem de frente. Uma vez só.
function susto() {
  if (G.seen.susto || !(G.wr > .62 || G.seen.escrito) || P.pos.z > 1.4) return; W.temp.calma(4); const d = cam.getWorldDirection(v3()), k = (PAREDE.z - cam.position.z) / d.z, x = cam.position.x + d.x * k; if (d.z < .8 || photo.k > .3 || Math.abs(x - PAREDE.x) > 1.5) { G.face = 0; return; } if ((G.face = (G.face ?? 0) + 1) < 8) return;
  G.seen.susto = 1; W.temp.raio(1.25, 1); snd.crack(); G.cut = 1.1; P.shake = G.soft ? .3 : 1; G.openT = Math.max(G.openT ?? 0, 3.4);
}
function cantina(dt) {
  W.temp.manso = glut.busy; // nenhuma cortina cobre a luta
  W.temp.update(dt, performance.now() / 1000, P.pos, G.soft, VENTO); scene.environmentIntensity = .008 + (P.pos.x > 29.6 && P.pos.z < 1.6 ? W.temp.clarao * .11 : 0); snd.flies(!!(glut.state !== 'oculto' || G.seen.glutao) && P.pos.x > 28);
  W.ref.all.visible = W.ref.aberto && P.pos.x > 28; glut.b.solid.visible = W.ref.all.visible || ['levanta', 'caca', 'porta', 'morto'].includes(glut.state); /* solto, ele segue o jogador pela escola inteira */ W.ref.update(dt, performance.now() / 1000, G.soft); if (G.step === 'refeitorio') susto(); if (G.step === 'chave' && !G.seen.chave && G.t > 22 && !G.seen.chaveDica) { G.seen.chaveDica = 1; obj('Procure ao pé da cadeira de rodas, no fim do corredor.'); say('A cadeira de rodas. Se ele abria o portão, a chave ficou com ele.', 6); snd.creak(W.chair.position, 1); }
  if (G.step === 'volta' && (P.pos.z < 1.1 || G.t > 40)) return finish(); if (G.step !== 'refeitorio') return;
  if (P.pos.x > 34.6 && !G.seen.batida) { G.seen.batida = 1; const d = W.slams.find((q) => q.pos.x === 33); d.t = .75; d.ph = 0; d.f = 1.4; }
  if (!G.seen.escrito) {
    const to = PAREDE.clone().sub(cam.position), L = to.length(), seen = P.pos.z < 1.5 && L < 4.6 && to.normalize().dot(cam.getWorldDirection(v3())) > .5; if (!G.wr && G.t > 5 && P.pos.x > 30 && (G.wetT = (G.wetT ?? 0) - dt) <= 0) { G.wetT = 3.2; obj('Um barulho molhado, no fim do corredor. Olhe a parede.'); snd.smear(PAREDE); }
    if (seen && !G.release && G.t > 2.5 && !G.wr) { G.wr = .001; G.cut = .6; say('...', 1); } if (G.wr) { const p = G.wr; G.wr = Math.min(1, G.wr + dt / 8.5); W.ref.escrito(G.wr * .999); if (Math.floor(p * 26) !== Math.floor(G.wr * 26)) snd.smear(PAREDE); if (G.wr >= 1) { G.seen.escrito = 1; G.openT = 2.6; sub4('parede').off = false; W.ref.escrito(1); say('“Eles vieram pelo cheiro.” ...Eles quem?', 5.5); } }
    return;
  }
  if (!W.ref.aberto) { if (!G.seen.susto && (G.waitT = (G.waitT ?? 0) + dt) < 9) return; if ((G.openT = (G.openT ?? 0) - dt) <= 0) { W.ref.abrir(); it('refeitorio').off = true; sub4('mesa').off = false; snd.creak(v3(41, 1, 1.5), 1.3); obj('A porta do refeitório se abriu. Entre.'); G.auto = 1; } return; }
  it('refeitorio').off = true; if (glut.state === 'oculto') { const foto = photo.photos.some((p) => p.subjects.some((s) => s.id === 'mesa')); if (P.pos.z > 2 && !G.seen.banquete) { G.seen.banquete = 1; say('Velas acesas. Comida quente. Nesta escola.', 5); } obj(foto ? 'Olhe a foto da mesa (Tab).' : P.pos.z > 1.8 ? 'Fotografe a mesa (Q).' : 'A porta do refeitório se abriu. Entre.'); }
  if (glut.physical && !G.seen.coracao && photo.active && glut.state !== 'sentado') { const c = glut.alvo().sub(cam.position), L = c.length(), d = c.divideScalar(L); if (L < 12 && d.dot(cam.getWorldDirection(v3())) > .9 && glut.frente(d)) { G.seen.coracao = 1; say('O coração. Só aparece no visor. É ali que eu atiro.', 5); } }
  if (['caca', 'porta'].includes(glut.state)) obj(glut.state === 'porta' ? (G.seen.coracao ? 'Ele está preso na porta. Atire no coração.' : 'Ele está preso na porta. Olhe pelo visor (Q).') : G.seen.coracao ? 'Atire no coração, do lado esquerdo do peito dele.' : 'Olhe para ele pelo visor (Q). Ache o ponto fraco.');
  if (G.fed && (G.fed -= dt) <= 0) { G.fed = 0; goal('volta'); }
}
// Onde há uma presença, as portas e os armários batem. Quanto mais perto do jogador, mais seguido.
function haunt(dt) {
  if (G.creak > 0 && (G.creak -= dt) <= 0) snd.creak(W.chair.position);
  const on = ent.state === 'eterea' || CACA.includes(G.step) || (ent.state === 'espreita' && P.pos.z > -1.6); G.hT = (G.hT ?? .6) - dt;
  if (on && G.hT <= 0) {
    const near = W.slams.filter((d) => d.t <= 0 && d.pos.distanceTo(P.pos) > (d.kind === 'porta' ? 1.5 : .8)).map((d) => ({ d, k: Math.hypot(d.pos.x - ent.pos.x, d.pos.z - ent.pos.z) })).filter((q) => q.k < 5.5).sort((a, b) => a.k - b.k).slice(0, ent.dist < 5 ? 3 : 2);
    for (const { d } of near) { d.t = .8 + Math.random() * 1.1; d.ph = 0; d.f = (d.kind === 'porta' ? 2.1 : 3.1) + Math.random() * .8; if (d.kind === 'porta') snd.creak(d.pos, .35); }
    if (near.length) { G.hT = CACA.includes(G.step) ? .45 : 1.1 + clamp(ent.dist / 12, 0, 1) * 1.9; if (G.step === 'confronto' && !G.seen.portas) { G.seen.portas = 1; say('As portas estão batendo. Ela está ali.', 4); } } else G.hT = .3;
  }
  for (const d of W.slams) {
    if (d.t > 0) { d.t -= dt; const p = d.ph; d.ph += d.f * dt; if (Math.floor(d.ph) !== Math.floor(p)) { snd.slam(d.pos, d.kind); if (d.t < .15) d.t = 0; if (d.pos.distanceTo(P.pos) < 3) P.shake = Math.max(P.shake, .18); } const k = Math.pow(Math.abs(Math.sin(d.ph * Math.PI)), .7); d.obj.rotation.y = d.shut + (d.open - d.shut) * k * (d.kind === 'porta' ? .85 : 1); }
    else if (Math.abs(d.obj.rotation.y - d.base) > .001) d.obj.rotation.y = damp(d.obj.rotation.y, d.base, 2.2, dt);
  }
}
// Barulhos do prédio: nunca explicados, nunca no mesmo intervalo.
function ambience(dt) { if (CACA.includes(G.step) || (G.amb = (G.amb ?? 9) - dt) > 0) return; G.amb = 7 + Math.random() * 15; const a = Math.random() * 6.28, d = 7 + Math.random() * 9; snd.far(v3(P.pos.x + Math.cos(a) * d, Math.random() < .4 ? 3.4 : 1, P.pos.z + Math.sin(a) * d * .6), Math.floor(Math.random() * 6)); }
function lights(dt) {
  const T = performance.now() / 1000, dir = cam.getWorldDirection(v3()), near = ent.state === 'eterea' ? clamp(1 - ent.dist / 6, 0, 1) : 0; G.cut = Math.max(0, (G.cut || 0) - dt);
  let k = P.torch === false ? 0 : 1; const fl = Math.sin(T * 37) * Math.sin(T * 13.3); if (G.cut > 0) k *= G.soft ? .35 : fl > -.1 ? .12 : .8; else if (near > .3 && !G.soft && fl > .82) k *= .35;
  // Mau contato: a lanterna falha sozinha de vez em quando, sem aviso. Perto de quem está ali, ela perde força.
  const quem = [ent, glut].filter((a) => !['oculta', 'oculto', 'morto'].includes(a.state) && !a.fallen).map((a) => a.pos), medo = clamp(1.25 - Math.min(9, ...quem.map((q) => q.distanceTo(P.pos))) / 6, 0, 1);
  if ((G.falha = (G.falha ?? 35) - dt) <= 0) { G.falha = 30 + Math.random() * 55; G.mau = .25 + Math.random() * .5; if (k && !G.soft) snd.zap(cam.position); } if ((G.mau = Math.max(0, (G.mau ?? 0) - dt)) > 0) k *= G.soft ? .6 : Math.sin(T * 61) * Math.sin(T * 23) > .1 ? .9 : .06; k *= 1 - medo * .3;
  G.tk = damp(G.tk || 0, k, 30, dt); P.aim = (P.aim || dir.clone()).lerp(dir, 1 - Math.exp(-11 * dt)).normalize(); const right = v3(Math.cos(P.yaw), 0, -Math.sin(P.yaw));
  torch.position.copy(cam.position).addScaledVector(right, .17).add(v3(0, -.17, 0)); if (zel.attacking || zel.state === 'morto' && zel.t < 1.4) torch.position.copy(cam.position).add(v3(0, -.06, 0)); torch.target.position.copy(torch.position).addScaledVector(P.aim, 5).addScaledVector(right, -.1); const near2 = rayBoxes(W.boxes, cam.position, P.aim, 14, true), toE = ent.focusPoint().sub(cam.position), eD = toE.length(), reach = Math.min(near2, (ent.physical || ent.fallen) && toE.dot(P.aim) / eD > .86 ? eD * .95 : 14, P.aim.y < -.02 ? P.h / -P.aim.y : 14, zel.reach(cam.position, P.aim), glut.reach(cam.position, P.aim)); const white = zel.attacking ? .42 : G.look?.passive ? .38 : G.look ? .5 : 1; G.ex = damp(G.ex ?? 90, clamp(17 * Math.pow(reach, 1.6), 1.6, 105) * white, 7, dt); torch.intensity = G.ex * G.tk; gun.light.value = handCam.light.value = clamp(3.2 / G.ex, .012, .22); gun.fill.value = handCam.fill.value = .025 + .42 * G.tk; // adaptação do olho: perto não estoura, longe alcança
   dust.material.uniforms.o.value.copy(torch.position); dust.material.uniforms.d.value.copy(P.aim); dust.material.uniforms.k.value = G.tk; dust.material.uniforms.t.value = T; dust.material.uniforms.px.value = innerHeight;
  const hit = rayBoxes(W.boxes, cam.position, P.aim, 12, true), hy = P.aim.y < -.02 ? P.h / -P.aim.y : P.aim.y > .02 ? (W.H - P.h) / P.aim.y : 99, L = Math.min(hit, hy, 12); bounce.position.copy(cam.position).addScaledVector(P.aim, Math.max(.3, L - .5)); bounce.intensity = damp(bounce.intensity, G.tk * 1.7 / (1 + L * .22) * clamp((L - .25) / 2.2, .03, 1) * white, 12, dt);
  for (const l of W.lamps) { const perto = !l.dead && quem.some((q) => Math.hypot(q.x - l.l.position.x, q.z - l.l.position.z) < 4.5); const on = l.dead ? 0 : perto ? (G.soft ? .2 : Math.sin(T * 31 + l.l.position.x) * Math.sin(T * 7.7) > .45 ? .5 : .02) /* a lâmpada morre onde ela passa */ : G.soft ? .6 : l.pisca ? (Math.sin(T * (1.1 + l.pisca * .37) + l.pisca * 2) + Math.sin(T * (6.7 + l.pisca)) * .8 + Math.sin(T * 17.3 + l.pisca * 5) * .7 > .35 ? 1 : .025) : l.chair ? (Math.sin(T * 2.3) + Math.sin(T * 9.1) > -1.3 ? 1 : .1) : (Math.sin(T * 1.7) + Math.sin(T * 5.3) + Math.sin(T * 11) > .2 ? 1 : .06); if (!G.soft && on < .1 && l.last === 1 && Math.hypot(P.pos.x - l.l.position.x, P.pos.z) < 6) snd.zap(l.l.position); l.last = on; l.l.intensity = l.power * on; l.tm.emissiveIntensity = on * 2.6; }
  G.muzzle = Math.max(0, (G.muzzle || 0) - dt); muzzle.position.copy(cam.position).addScaledVector(dir, .7); muzzle.intensity = G.muzzle > 0 ? (G.soft ? 8 : 26) : 0;
}
function view(dt) {
  const b = Math.sin(P.bob * Math.PI) * .007, sy = Math.abs(b) * .6, k = photo.k, armedView = G.gun && !photo.up && k < .45; // só um conjunto por vez nas mãos
  gun.visible = armedView; if (armedView) { const sw = P.kick > .12 ? 0 : clamp(G.swap / .42, 0, 1), rl = G.reload > 0 ? Math.sin(Math.PI * (1.5 - G.reload) / 1.5) : 0; const am = G.aimK || 0, hp = 1 - am; gun.position.set((.062 + b) * hp + b * .25 * am, (-.092 + sy - (zel.attacking ? .035 : 0)) * hp - .0222 * am - sw * .26 - k * .3 - rl * .08, -.36 * hp - .3 * am + P.kick * (.045 - am * .015)); gun.rotation.set(P.kick * (.16 - am * .1) - sw * .7 - rl * .45, .02 * hp, rl * .35); gun.slide.position.z = gun.slideZ + (P.kick > .5 || (G.gun && !G.mag && G.reload <= 0) ? .034 : 0); gun.trigger.rotation.x = 0; }
  const low = G.gun && !photo.up ? 1 : 0, e = k * k * (3 - 2 * k); G.camLow = damp(G.camLow ?? 0, low, 9, dt); handCam.visible = k < .8 && G.camLow < .9 && !armedView;
  if (handCam.visible) { handCam.position.set(.155 * (1 - e) + b + .008 * e, -.215 + e * .175 - G.camLow * .4 + sy, -.37 + e * .16); handCam.rotation.set(-.5 * (1 - e), .2 * (1 - e), -.1 * (1 - e)); }
  handCam.led.emissiveIntensity = photo.charge >= 1 ? 1.4 : Math.sin(performance.now() * .02) > .6 ? .5 : 0;
}
function hud(dt) {
  const u = post.u; u.t.value = performance.now() / 1000 % 100; u.evf.value = photo.k > .8 ? 1 : 0; u.hurt.value = G.hurt; u.black.value = photo.k > .35 && photo.k < .8 ? 1 - Math.abs(photo.k - .575) / .225 : 0;
  $('#evf').style.opacity = photo.k > .8 ? 1 : 0; $('#dot').hidden = photo.k > .3 || G.aimK > .4 || zel.attacking; $('#hud').classList.toggle('evf', photo.k > .5); $('#shoot').hidden = !zel.attacking || zel.rec > .5; $('#keys').hidden = inp.toque; $('#keys').style.visibility = zel.attacking ? 'hidden' : ''; const r = $('#ret'); r.className = photo.lock >= 1 ? 'ok' : photo.lock > .05 ? 'on' : ''; r.style.setProperty('--l', photo.lock); $('#e-n').textContent = String(photo.photos.length).padStart(3, '0'); $('#e-z').textContent = Math.round(35 * photo.zoom) + 'mm'; $('#e-f').textContent = photo.charge >= 1 ? 'FLASH PRONTO' : 'CARREGANDO ' + Math.round(photo.charge * 100) + '%';
  const i = photo.up || zel.attacking ? null : target(); G.look = photo.up ? G.look : i; G.alvo = i && !i.passive; $('#prompt').textContent = i ? (i.passive ? i.label : inp.texto(`[E] ${i.label}`)) : ''; if (P.shake > (G.shW ?? 0) + .08) inp.vibra(Math.min(1, .25 + P.shake * .75), 130 + P.shake * 320); else if (P.kick > (G.kiW ?? 0) + .3) inp.vibra(.6, 90); G.shW = P.shake; G.kiW = P.kick; $('#ammo').textContent = G.gun && !photo.up ? (G.reload > 0 ? 'recarregando' : `${G.mag} / ${G.reserve}`) : ''; $('#keys').textContent = inp.modo === 'controle' ? inp.dicas(photo.up, G.gun) : photo.up ? 'Esquerdo: fotografar · Roda: zoom · Q: guardar' : `${G.gun ? 'Direito: mirar · ' : ''}Q: câmera${photo.photos.length ? ' · Tab: galeria' : ''}`;
}
// Toque e controle
const pad = {};
const olhar = (dx, dy, sens = OPT.sens) => { if (G.state !== 'jogo' || zel.attacking) return; const s = cam.fov / FOV * sens * freio(); P.yaw -= dx * s; P.pitch = clamp(P.pitch - dy * s, -1.45, 1.45); };
// Sem mouse é difícil parar a mira em cima de alguém: perto do alvo, o olhar anda mais devagar.
function freio() { const d = cam.getWorldDirection(v3()); for (const a of [ent, glut]) { if (!a.physical && !a.photographable) continue; const h = a.b.bone('chest', v3()).sub(cam.position), L = h.length(); if (L < 10 && h.dot(d) / L > Math.cos(Math.min(.3, .32 / L + .05))) return .55; } return 1; }
const inp = new Entrada({
  estado: () => G.state, olhar, disparo: () => disparo(), mirar: (on) => mirar(on), mirando: () => !!G.ads, camera: () => toggleCam(), interagir: () => { if (!zel.attacking && !photo.up) use(); }, recarregar: () => reload(), lanterna, zoom, voltar: () => back(), pausar: () => pause(), continuar: () => resume(), modoFoto: () => photoMode(), menu: () => menu, cadeado: () => pad.lock, album: () => photo.gallery,
  galeria: () => abreGaleria(), vibrar: () => OPT.vib, inverte: () => OPT.invC, semControle: () => { if (G.state === 'jogo') pause(); }, situacao: () => ({ arma: G.gun, camera: photo.up, mirando: !!G.ads, ataque: zel.attacking, recarrega: G.gun && !photo.up && G.mag < 8 && G.reserve > 0 && G.reload <= 0, alvo: G.alvo }),
  mudou: () => { if (G.objT) $('#obj').textContent = inp.texto(G.objT); },
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G.state === 'jogo' && !dev) pause(); snd.c?.suspend(); } else snd.c?.resume(); }); addEventListener('pointerup', () => { if (snd.c?.state === 'suspended') snd.c.resume(); });
// Aparelho fraco: baixa a resolução até a imagem andar. Só desce, para não ficar oscilando.
const ritmo = { t: 0, n: 0 }; function mede(dt) { if (!inp.toque || G.state !== 'jogo' || dt <= 0) { ritmo.t = ritmo.n = 0; return; } ritmo.t += dt; ritmo.n++; if (ritmo.t < 2.5) return; const fps = ritmo.n / ritmo.t; ritmo.t = ritmo.n = 0; if (fps < 27 && escala > .5) { escala = Math.max(.5, escala - .14); resize(); } }
let last = 0; function loop(t) {
  const dt = Math.min(.05, (t - last) / 1000 || 0); mede((t - last) / 1000 || 0); last = t; inp.controle(dt); inp.quadro();
  requestAnimationFrame(loop); if (G.manual) return; frame(dt);
}
function frame(dt) {
  if (inp.deitar) return; // o tempo para enquanto o aviso de virar o aparelho está na tela
  if (G.state === 'jogo') tick(dt); else if (G.state === 'menu') titleShot(dt); else if (G.state === 'pausa') { post.u.sig.value = OPT.soft ? .55 : 1; post.u.burst.value = menu.update(dt); }
  if (G.state === 'foto') return studio.frame(dt); if (G.state === 'cadeado') { pad.lock.update(dt); post.render(); return pad.lock.render(); } if (['boot', 'galeria'].includes(G.state)) return; hud(dt); post.render();
}
if (dev) window.__ph = { inp, G, P, pad, get code() { return code; }, menu, pause, store: saveTo, keys, get ent() { return ent; }, get photo() { return photo; }, get zel() { return zel; }, get glut() { return glut; }, back, goal, trancada, get studio() { return studio; }, get lock() { return pad.lock; }, photoMode, get W() { return W; }, cam, renderer, snd, snap, fire, use, chase, tick, frame, step: (n, dt = 1 / 30) => { for (let i = 0; i < n && G.state === 'jogo'; i++) tick(dt); } };
init().catch((e) => { console.error(e); $('#boot-ok').textContent = 'Não foi possível carregar. Recarregue a página.'; });
