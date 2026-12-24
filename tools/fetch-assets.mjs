// Baixa materiais e modelos CC0 do Poly Haven e gera versões leves para web.
// Uso: npm run assets [-- id ...]
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplify, textureCompress, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const TEX = ['peeling_painted_wall', 'old_linoleum_flooring_01', 'worn_plaster_wall', 'green_metal_rust', 'wood_peeling_paint_weathered'];
const MODELS = ['SchoolDesk_01', 'SchoolChair_01', 'service_pistol', 'metal_office_desk', 'wooden_bookshelf_worn',
  'korean_fire_extinguisher_01', 'metal_trash_can', 'wall_clock', 'mounted_fluorescent_lights', 'cardboard_box_01',
  'wheelchair_01', 'vintage_telephone_wall_clock', 'drawer_cabinet', 'binder_notebook', 'Camera_01'];
const MAX_TRIS = 9000;
const only = process.argv.slice(2);
const want = (id) => !only.length || only.includes(id);
const get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${r.status} ${u}`); return r; };
const files = async (id) => (await get(`https://api.polyhaven.com/files/${id}`)).json();

for (const id of TEX.filter(want)) {
  const f = await files(id);
  for (const [key, out] of [['Diffuse', 'diff'], ['nor_gl', 'nor'], ['arm', 'arm']]) {
    const src = Buffer.from(await (await get(f[key]['2k'].jpg.url)).arrayBuffer());
    await sharp(src).resize(1024).webp({ quality: out === 'nor' ? 88 : 80 }).toFile(`public/assets/tex/${id}_${out}.webp`);
  }
  console.log('tex', id);
}

await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
for (const id of MODELS.filter(want)) {
  try {
    const g = (await files(id)).gltf['1k'].gltf;
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ph-'));
    const main = path.join(dir, 'm.gltf');
    await fs.writeFile(main, Buffer.from(await (await get(g.url)).arrayBuffer()));
    for (const [rel, inc] of Object.entries(g.include)) {
      const p = path.resolve(dir, rel);
      if (!p.startsWith(dir + path.sep)) throw new Error('caminho inválido ' + rel);
      await fs.mkdir(path.dirname(p), { recursive: true });
      await fs.writeFile(p, Buffer.from(await (await get(inc.url)).arrayBuffer()));
    }
    const doc = await io.read(main);
    let tris = 0;
    for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() ?? 0) / 3;
    await doc.transform(dedup(), weld(),
      ...(tris > MAX_TRIS ? [simplify({ simplifier: MeshoptSimplifier, ratio: MAX_TRIS / tris, error: 0.01 })] : []),
      prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 80 }),
      meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    await io.write(`public/assets/models/${id}.glb`, doc);
    console.log('model', id, Math.round(tris), 'tris');
    await fs.rm(dir, { recursive: true });
  } catch (e) { console.error('FALHOU', id, e.message); process.exitCode = 1; }
}
