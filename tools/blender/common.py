"""Base de modelagem no Blender (bpy): malhas, materiais PBR com desgaste, bake e vistas de conferência.
Unidades em metros. Convenção: +Y = para onde a arma/lente aponta, +Z = cima. No glTF vira -Z / +Y."""
import bpy, bmesh, math, os, sys, addon_utils
from mathutils import Vector, Matrix
addon_utils.enable('cycles')
OUT = os.environ.get('OUT', '/tmp/ph-blender'); os.makedirs(OUT, exist_ok=True)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); addon_utils.enable('cycles')
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.unit_settings.system = 'METRIC'; return s

def obj(name, verts, faces, mat=None, col=None):
    m = bpy.data.meshes.new(name); m.from_pydata([tuple(v) for v in verts], [], faces); m.validate(); m.update()
    o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o)
    bm = bmesh.new(); bm.from_mesh(m); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(m); bm.free()
    if mat: m.materials.append(mat)
    return o
def extrude(name, pts, axis, a, b, mat=None):
    """Extruda um perfil 2D ao longo de um eixo. axis 'x': pts=(y,z); 'y': pts=(x,z); 'z': pts=(x,y)."""
    f = {'x': lambda p, t: (t, p[0], p[1]), 'y': lambda p, t: (p[0], t, p[1]), 'z': lambda p, t: (p[0], p[1], t)}[axis]; n = len(pts)
    return obj(name, [f(p, a) for p in pts] + [f(p, b) for p in pts], [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], mat)
def box(name, c, s, mat=None): return extrude(name, [(c[0] - s[0] / 2, c[1] - s[1] / 2), (c[0] + s[0] / 2, c[1] - s[1] / 2), (c[0] + s[0] / 2, c[1] + s[1] / 2), (c[0] - s[0] / 2, c[1] + s[1] / 2)], 'z', c[2] - s[2] / 2, c[2] + s[2] / 2, mat)
def lathe(name, prof, mat=None, seg=64, axis='y', c=(0, 0, 0)):
    """prof = [(raio, posição)] de uma ponta à outra; raio 0 fecha."""
    V, F = [], []; n = len(prof)
    for i in range(seg):
        a = 2 * math.pi * i / seg
        for r, t in prof: p = (r * math.cos(a), t, r * math.sin(a)); p = {'y': p, 'x': (p[1], p[0], p[2]), 'z': (p[0], p[2], p[1])}[axis]; V.append(tuple(p[k] + c[k] for k in range(3)))
    for i in range(seg):
        j = (i + 1) % seg
        for k in range(n - 1): F.append((i * n + k, j * n + k, j * n + k + 1, i * n + k + 1))
    o = obj(name, V, F, mat); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
def cyl(name, c, r, h, axis='y', mat=None, seg=48): return lathe(name, [(0, -h / 2), (r, -h / 2), (r, h / 2), (0, h / 2)], mat, seg, axis, c)
def apply(o):
    dg = bpy.context.evaluated_depsgraph_get(); m = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = m; return o
def cut(o, *tools, op='DIFFERENCE'):
    for t in tools:
        m = o.modifiers.new('b', 'BOOLEAN'); m.operation = op; m.object = t; m.solver = 'EXACT'; apply(o); bpy.data.objects.remove(t)
    return o
def bevel(o, w, seg=3, ang=30):
    m = o.modifiers.new('bv', 'BEVEL'); m.width = w; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(ang); m.use_clamp_overlap = True; m.harden_normals = False; apply(o); return smooth(o)
def smooth(o, ang=35):
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); o.data.set_sharp_from_angle(angle=math.radians(ang)) if hasattr(o.data, 'set_sharp_from_angle') else None; return o
def join(name, objs):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = name; o.data.name = name; return o

# ---------- Materiais: cor/rugosidade/metal/altura como sockets, para render e para bake
def pbr(name, base, metal=0., rough=.5, wear=None, grime=.25, bump=None, attr=None, var=.12):
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; N.clear()
    nd = lambda t, **k: (lambda n: ([setattr(n, a, b) for a, b in k.items()], n)[1])(N.new(t))
    out, bs = nd('ShaderNodeOutputMaterial'), nd('ShaderNodeBsdfPrincipled'); L.new(bs.outputs[0], out.inputs[0]); tc = nd('ShaderNodeTexCoord')
    def noise(sc, det=5, r=.6): n = nd('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = sc; n.inputs['Detail'].default_value = det; n.inputs['Roughness'].default_value = r; L.new(tc.outputs['Object'], n.inputs['Vector']); return n.outputs[0]
    def math_(op, a, b=0., c=0., clamp=False): n = nd('ShaderNodeMath', operation=op, use_clamp=clamp); [L.new(v, n.inputs[i]) if hasattr(v, 'is_output') else setattr(n.inputs[i], 'default_value', v) for i, v in enumerate((a, b, c))]; return n.outputs[0]
    def mix(f, a, b): n = nd('ShaderNodeMix', data_type='RGBA'); [L.new(v, s) if hasattr(v, 'is_output') else setattr(s, 'default_value', v if hasattr(v, '__len__') and len(v) == 4 else ((*v, 1) if hasattr(v, '__len__') else v)) for v, s in ((f, n.inputs[0]), (a, n.inputs[6]), (b, n.inputs[7]))]; return n.outputs[2]
    def ramp(v, a, b): n = nd('ShaderNodeMapRange', clamp=True); L.new(v, n.inputs[0]); n.inputs[1].default_value = a; n.inputs[2].default_value = b; return n.outputs[0]
    big, fine = noise(38), noise(420)
    if attr: a = nd('ShaderNodeAttribute', attribute_name=attr); base_s = a.outputs['Color']; alpha = a.outputs['Alpha']
    else: base_s = mix(ramp(big, .3, .7), [c * (1 - var) for c in base], [c * (1 + var) for c in base]); alpha = None
    col, rg, mt = base_s, math_('ADD', alpha if alpha else rough, math_('MULTIPLY', math_('SUBTRACT', big, .5), .16)), metal
    if grime: g = math_('MULTIPLY', ramp(noise(16, 8, .7), .5, .75), grime); col = mix(g, col, (.035, .028, .02)); rg = math_('ADD', rg, math_('MULTIPLY', g, .3))
    if wear: # arestas gastas: diferença entre a normal e a normal arredondada
        bv = nd('ShaderNodeBevel', samples=6); bv.inputs[0].default_value = wear.get('r', .0009); ge = nd('ShaderNodeNewGeometry'); dt = nd('ShaderNodeVectorMath', operation='DOT_PRODUCT'); L.new(bv.outputs[0], dt.inputs[0]); L.new(ge.outputs['Normal'], dt.inputs[1]); e = math_('SUBTRACT', 1., dt.outputs['Value']); w = ramp(math_('ADD', math_('MULTIPLY', e, 5.), math_('MULTIPLY', math_('SUBTRACT', noise(130, 6, .7), .5), .9)), wear.get('a', .3), wear.get('b', .55)); sc = ramp(noise(260, 8, .75), .7, .76); w = math_('MAXIMUM', w, math_('MULTIPLY', sc, .35)); w = math_('MULTIPLY', w, wear.get('k', .8))
        col = mix(w, col, wear['color']); mt = math_('ADD', math_('MULTIPLY', w, wear.get('metal', 1.) - metal), metal); rg = math_('ADD', rg, math_('MULTIPLY', w, wear.get('rough', .32) - rough))
    rg = math_('MINIMUM', math_('MAXIMUM', rg, .06), 1.)
    h = math_('MULTIPLY', fine, .25) if not bump else {'stipple': lambda: ramp((lambda v: (setattr(v, 'feature', 'F1'), v.inputs['Scale'].__setattr__('default_value', 900.), L.new(tc.outputs['Object'], v.inputs['Vector']), v.outputs['Distance'])[-1])(nd('ShaderNodeTexVoronoi')), .55, .1), 'leather': lambda: math_('ADD', ramp((lambda v: (setattr(v, 'feature', 'DISTANCE_TO_EDGE'), v.inputs['Scale'].__setattr__('default_value', 620.), L.new(tc.outputs['Object'], v.inputs['Vector']), v.outputs['Distance'])[-1])(nd('ShaderNodeTexVoronoi')), .0, .22), math_('MULTIPLY', fine, .3)), 'grain': lambda: noise(1500, 3, .5), 'skin': lambda: math_('ADD', ramp((lambda v: (setattr(v, 'feature', 'DISTANCE_TO_EDGE'), v.inputs['Scale'].__setattr__('default_value', 1250.), L.new(tc.outputs['Object'], v.inputs['Vector']), v.outputs['Distance'])[-1])(nd('ShaderNodeTexVoronoi')), .0, .3), noise(700, 4, .6)), 'none': lambda: math_('MULTIPLY', fine, .05)}[bump]()
    bp = nd('ShaderNodeBump'); bp.inputs['Strength'].default_value = .5; bp.inputs['Distance'].default_value = {'stipple': .00035, 'leather': .0003, 'grain': .00008, 'skin': .00011}.get(bump, .00004); L.new(h, bp.inputs['Height'])
    for s, i in ((col, 'Base Color'), (rg, 'Roughness'), (mt, 'Metallic'), (bp.outputs[0], 'Normal')): L.new(s, bs.inputs[i]) if hasattr(s, 'is_output') else setattr(bs.inputs[i], 'default_value', s)
    em = nd('ShaderNodeEmission'); m['_ok'] = 1; PASS[name] = dict(mat=m, out=out, bs=bs, em=em, color=col, rough=rg, metal=mt); return m
PASS = {}
def emit(m, name, rgb, k): m2 = pbr(m, rgb, 0, .4, grime=0); return m2

def _route(which):
    for p in PASS.values():
        L = p['mat'].node_tree.links
        if which == 'full': L.new(p['bs'].outputs[0], p['out'].inputs[0]); continue
        if which == 'orm': # rugosidade em G, metal em B
            c = p['mat'].node_tree.nodes.new('ShaderNodeCombineColor'); [L.new(v, c.inputs[i]) if hasattr(v, 'is_output') else setattr(c.inputs[i], 'default_value', v) for i, v in ((1, p['rough']), (2, p['metal']))]; c.inputs[0].default_value = 1; L.new(c.outputs[0], p['em'].inputs[0])
        else: L.new(p['color'], p['em'].inputs[0]) if hasattr(p['color'], 'is_output') else None
        L.new(p['em'].outputs[0], p['out'].inputs[0])

def bake(o, size=1024, high=None, cage=.0012, samples=6):
    """Assa cor, rugosidade/metal e normal num material só. Com `high`, transfere o detalhe da malha densa."""
    S = bpy.context.scene; S.cycles.samples = samples; S.cycles.use_denoising = False; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.uv_layers.new(name='UV'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.004, area_weight=.2, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    if high: high.select_set(True); base = bpy.data.materials.new(o.name + '_tmp'); base.use_nodes = True; o.data.materials.clear(); o.data.materials.append(base)
    for i, m in enumerate(o.data.materials): # booleanas deixam espaços vazios
        if m is None: o.data.materials[i] = next(q for q in o.data.materials if q)
    img = {}
    for ps, cs in (('color', 'sRGB'), ('orm', 'Non-Color'), ('normal', 'Non-Color')):
        im = img[ps] = bpy.data.images.new(f'{o.name}_{ps}', size, size, alpha=False); im.colorspace_settings.name = cs
        for m in o.data.materials: n = m.node_tree.nodes.get('_bk') or m.node_tree.nodes.new('ShaderNodeTexImage'); n.name = '_bk'; n.image = im; m.node_tree.nodes.active = n
        _route('full' if ps == 'normal' else ps); S.render.bake.margin = 6; S.render.bake.use_selected_to_active = bool(high); S.render.bake.cage_extrusion = cage; S.render.bake.max_ray_distance = cage * 2.5
        bpy.ops.object.bake(type='NORMAL' if ps == 'normal' else 'EMIT'); im.filepath_raw = f'{OUT}/{o.name}_{ps}.png'; im.file_format = 'PNG'; im.save()
    _route('full'); m = bpy.data.materials.new(o.name); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    t = lambda im: (lambda n: (setattr(n, 'image', im), n)[1])(N.new('ShaderNodeTexImage')); L.new(t(img['color']).outputs[0], b.inputs['Base Color']); sp = N.new('ShaderNodeSeparateColor'); L.new(t(img['orm']).outputs[0], sp.inputs[0]); L.new(sp.outputs[1], b.inputs['Roughness']); L.new(sp.outputs[2], b.inputs['Metallic']); nm = N.new('ShaderNodeNormalMap'); L.new(t(img['normal']).outputs[0], nm.inputs['Color']); L.new(nm.outputs[0], b.inputs['Normal'])
    o.data.materials.clear(); o.data.materials.append(m); [setattr(p, 'material_index', 0) for p in o.data.polygons]; return o

def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
def views(tag, center=(0, 0, 0), size=.24, cams=(('lado', (1, 0, .05)), ('costas', (.02, -1, .12)), ('topo', (0, -.02, 1)), ('tres-quartos', (.8, -1, .6))), res=620, samples=20):
    S = bpy.context.scene; S.cycles.samples = samples; S.cycles.use_denoising = True; S.render.resolution_x = res; S.render.resolution_y = int(res * .72); S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'
    if not S.world: S.world = bpy.data.worlds.new('w')
    S.world.use_nodes = True; S.world.node_tree.nodes['Background'].inputs[0].default_value = (.32, .34, .37, 1); S.world.node_tree.nodes['Background'].inputs[1].default_value = .55; C = Vector(center); tmp = []
    for i, (d, e, s) in enumerate((((1.2, -.7, 1.3), 5.5, .35), ((-1.4, -.4, .7), 2.4, .5), ((.1, 1.4, .9), 4, .3))): l = bpy.data.lights.new('k', 'AREA'); l.energy = e * (size / .24) ** 2; l.size = s * size / .24; q = bpy.data.objects.new('k', l); q.location = C + Vector(d) * size * 2; q.rotation_euler = (C - q.location).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(q); tmp.append(q)
    cd = bpy.data.cameras.new('c'); cd.lens = 85; cam = bpy.data.objects.new('c', cd); S.collection.objects.link(cam); S.camera = cam; tmp.append(cam); cd.clip_start = .005; fs = []
    for n, d in cams: cam.location = C + Vector(d).normalized() * size * 2.6; cam.rotation_euler = (C - cam.location).to_track_quat('-Z', 'Y').to_euler(); S.render.filepath = f'{OUT}/{tag}-{n}.png'; bpy.ops.render.render(write_still=True); fs.append(S.render.filepath)
    [bpy.data.objects.remove(t) for t in tmp]
    from PIL import Image; w, h = Image.open(fs[0]).size; c = min(2, len(fs)); sh = Image.new('RGB', (w * c, h * math.ceil(len(fs) / c))); [sh.paste(Image.open(f), ((i % c) * w, i // c * h)) for i, f in enumerate(fs)]; sh.save(f'{OUT}/{tag}.jpg', quality=90)
def export(path, objs):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_image_format='AUTO')
