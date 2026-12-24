"""Gera public/assets/models/fp_pistola.glb e fp_camera.glb.  Uso: python build.py pistola|camera [saida]"""
import time; from common import *; from hand import *
def main(kind, out):
    reset(); T = time.time(); log = lambda *a: print(f'[{time.time() - T:5.0f}s]', *a, flush=True)
    if kind == 'pistola': import pistol; parts = pistol.build(); r, l = pistol_hands(); sizes = {'Slide': 1024, 'Frame': 1024, 'Trigger': 128}
    else: import dslr; parts = dslr.build(); r, l = camera_hands(); sizes = {'Corpo_Camera': 2048}
    done = []
    for o in parts:
        if o.name in sizes: bake(o, sizes[o.name]); log('bake', o.name, tris(o))
        else: c, ro = ((.35, .02, .01), .3) if o.name == 'LED' else ((.006, .0065, .008), .12); m = bpy.data.materials.new(o.name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = ro; o.data.materials.clear(); o.data.materials.append(m); u = o.data.uv_layers.new(name='UV'); xs = [v.co for v in o.data.vertices]; lo = [min(v[i] for v in xs) for i in range(3)]; hi = [max(v[i] for v in xs) for i in range(3)]; [setattr(u.data[lp.index], 'uv', ((o.data.vertices[lp.vertex_index].co.x - lo[0]) / (hi[0] - lo[0]), (o.data.vertices[lp.vertex_index].co.z - lo[2]) / (hi[2] - lo[2]))) for lp in o.data.loops]
        done.append(o)
    for h, n, mir in ((r, 'Mao_D', False), (l, 'Mao_E', True)):
        hi = h.build(n + '_alta', .0008, mir); lo = hi.copy(); lo.data = hi.data.copy(); lo.name = n; bpy.context.scene.collection.objects.link(lo); decimate(lo, 9000); log('malha', n, tris(hi), '->', tris(lo)); bake(lo, 1024, hi, .0011, 4); bpy.data.objects.remove(hi); done.append(lo); s = h.sleeve('Manga_' + n[-1], mir, h=.0023); decimate(s, 5000); bake(s, 512, samples=4); done.append(s); log('bake', n)
    bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{kind}.blend', compress=True); export(out, done); log('glb', os.path.getsize(out) // 1024, 'KB')
    views('final-' + kind, (0, .0, 0) if kind == 'pistola' else (0, .02, .02), .3, cams=(('olho', (-.10, -1, .5)), ('tres-quartos', (.8, .7, .35))), res=900, samples=16); log('fim')
main(sys.argv[1], sys.argv[2])  # use um OUT diferente por processo: os nomes das texturas se repetem
