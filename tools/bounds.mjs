// Lista dimensões reais dos modelos (metros).
import fs from 'node:fs';import { NodeIO, getBounds } from '@gltf-transform/core';import { ALL_EXTENSIONS } from '@gltf-transform/extensions';import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
for(const f of fs.readdirSync('public/assets/models')){const d=await io.read('public/assets/models/'+f);const r=d.getRoot();const b=getBounds(r.listScenes()[0]);console.log(f,b.min.map(v=>v.toFixed(2)).join(),'|',b.max.map(v=>v.toFixed(2)).join(),'|',r.listNodes().map(n=>n.getName()).slice(0,8).join(' '))}
