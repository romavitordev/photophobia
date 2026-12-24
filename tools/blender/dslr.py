"""DSLR genérica (sem marca) com lente 24-70 e flash externo. Corpo 138 × 105 × 76 mm; eixo óptico em x=-.008, z=0."""
from common import *; from sdf import *
CX = -.008
def body_sdf(P):
    d = rbox(P, (0, 0, -.006), (.0675, .0215, .0405), .009); q = P.copy(); q[:, 1] += (P[:, 2] + .006) * .10
    d = smin(d, rbox(q, (.0505, .0285, -.0085), (.0175, .0235, .0385), .0145), .013); d = smin(d, rbox(P, (.052, .030, .0255), (.0165, .0205, .0085), .008), .012)
    q = P - A((CX, 0, .036)); s = 1 + np.clip(q[:, 2], 0, .03) * 16; q = np.stack([q[:, 0] * s, q[:, 1], q[:, 2]], 1); d = smin(d, rbox(q, (0, .003, .008), (.0345, .0265, .0165), .0065) * .75, .009)
    d = smin(d, ell(P, (.053, -.0205, .010), (.0135, .0075, .026)), .010); d = smin(d, cylz(P, (CX, .0215, 0), .0355, .0045, rd=.002), .006); d = smax(d, -cylz(P, (CX, .034, 0), .0245, .012), .001)
    d = smax(d, -rbox(P, (.012 + CX, -.0245, -.0125), (.0405, .0030, .0285), .002), .0012); return d
def build():
    mag = pbr('Magnesio', (.017, .0172, .018), .15, .52, wear=dict(color=(.16, .15, .14), rough=.35, k=.6, r=.0012), bump='grain'); lea = pbr('Borracha_Couro', (.012, .012, .0125), 0, .72, bump='leather'); rub = pbr('Borracha', (.013, .013, .013), 0, .78, bump='grain', grime=.35); btn = pbr('Botao', (.022, .022, .023), 0, .45, wear=dict(color=(.09, .09, .09), metal=0, rough=.3, k=.5, r=.0005)); met = pbr('Aco_Mount', (.42, .42, .41), 1, .26, bump='none', grime=.2); wh = pbr('Marcacao', (.62, .62, .6), 0, .5, grime=.1, bump='none'); org = pbr('Anel', (.42, .035, .02), 0, .4, grime=.1, bump='none'); blk = pbr('Interior_Lente', (.003, .003, .003), 0, .85, grime=0, bump='none'); dif = pbr('Difusor', (.55, .56, .57), 0, .22, grime=.12, bump='none')
    v, f, _ = mesh(body_sdf, (-.074, -.036, -.052), (.074, .060, .068), .00115); b = obj('Corpo', v, [tuple(map(int, q)) for q in f], mag); b.data.materials.append(lea); b.data.materials.append(blk)
    co = np.array([p.center for p in b.data.polygons]); no = np.array([p.normal for p in b.data.polygons]); x, y, z = co.T
    le = (z < .0165) & (z > -.0395) & (((y > -.013) & ((x > .031) | (x < -.052) | (y < .0225)) & (np.hypot(x - CX, z) > .0375)) | ((x > .0445) & (z < .012))) & (np.abs(no[:, 2]) < .8); well = (np.hypot(x - CX, z) < .0243) & (y > .02); b.data.polygons.foreach_set('material_index', (le * 1 + well * 2).astype(np.int32)); smooth(b, 180); m = b.modifiers.new('d', 'DECIMATE'); m.ratio = 20000 / tris(b); apply(b); smooth(b, 180); P = [b]
    add = P.append; c = lambda n, p, r, h, ax, mt, bv=.0004, s=40: add(bevel(cyl(n, p, r, h, ax, mt, s), bv, 2))
    # costas
    gl = pbr('Tela', (.006, .0065, .008), 0, .12, grime=.15, bump='none'); add(bevel(box('Moldura_LCD', (.012 + CX, -.0232, -.0125), (.0785, .0024, .0545), btn), .0009)); lcd = box('LCD', (.012 + CX, -.02455, -.0125), (.0700, .0003, .0467), gl)
    e = bevel(box('Ocular', (CX, -.0265, .0395), (.0375, .0115, .0245), rub), .0052, 5); cut(e, bevel(box('o', (CX, -.0325, .0395), (.0215, .012, .0125), blk), .002, 3)); add(e); add(box('Ocular_Vidro', (CX, -.0272, .0395), (.021, .0006, .012), gl))
    for i, zz in enumerate((.0105, -.0015, -.0135, -.0255)): c('Botao_Tras', (-.0505, -.0222, zz), .0034, .0028, 'y', btn)
    for xx, zz, r in ((.0345 + .003, .0265, .0036), (.0495, .0265, .0036), (.0615, .0245, .0036), (.0520, -.0245, .0085), (.0520, -.0245, .0037), (.0520, -.0005, .0038)): c('Botao_Tras', (xx, -.0232 - (.0012 if r < .005 else 0), zz), r, .0036, 'y', btn)
    dial = lathe('Dial_Tras', [(0, -.0045), (.0088, -.0045), (.0095, -.0038), (.0095, .0038), (.0088, .0045), (0, .0045)], btn, 48, 'x', (.0560, -.0168, .0335)); add(smooth(dial))
    # topo
    c('Dial_Modo_Base', (-.0500, .001, .0365), .0125, .004, 'z', btn); dm = lathe('Dial_Modo', [(0, 0), (.0112, 0), (.0112, .0068), (.0102, .0078), (0, .0078)], btn, 96, 'z', (-.0500, .001, .0382)); co = dm.data.vertices
    for q in co: a = math.atan2(q.co.y - .001, q.co.x + .05); r = math.hypot(q.co.y - .001, q.co.x + .05); k = 1 + (.035 if r > .0105 and math.sin(a * 32) > 0 else 0); q.co.x = -.05 + (q.co.x + .05) * k; q.co.y = .001 + (q.co.y - .001) * k
    add(smooth(dm))
    for i in range(8): a = i * math.pi / 4 + .2; add(box('Marca', (-.05 + .0077 * math.cos(a), .001 + .0077 * math.sin(a), .0461), (.0021, .0021 if i % 2 else .0008, .0002), wh))
    add(bevel(box('Painel_Topo', (.0465, -.001, .0355), (.0300, .0235, .0016), gl), .0005)); add(cyl('Anel_Disparo', (.0525, .0405, .0335), .0078, .003, 'z', met)); c('Disparador', (.0525, .0405, .0352), .0056, .003, 'z', btn, .0009); dt = lathe('Dial_Frente', [(0, -.0042), (.0062, -.0042), (.0066, .0042), (0, .0042)], btn, 40, 'x', (.0525, .0305, .0335)); add(smooth(dt)); c('Botao_ISO', (.043, .0245, .0352), .0026, .0022, 'z', btn)
    shoe = box('Sapata', (CX, -.002, .0615), (.0215, .0190, .0022), met); add(bevel(shoe, .0004, 2)); [add(box('Sapata_Aba', (CX + s * .0098, -.002, .0634), (.0022, .019, .003), met)) for s in (-1, 1)]
    for s in (-1, 1): add(smooth(lathe('Argola', [(.0022, -.0006), (.0036, -.0006), (.0036, .0006), (.0022, .0006), (.0022, -.0006)], met, 24, 'y', (s * .0700, .002, .0245))))
    # lente: perfil torneado + anéis canelados
    L = lambda n, pr, mt, sg=96: add(smooth(lathe(n, pr, mt, sg, 'y', (CX, 0, 0)))); L('Mount', [(.0275, .0255), (.0335, .0255), (.0335, .0285), (.0275, .0285)], met); L('Barrilete', [(.0330, .0285), (.0345, .0300), (.0345, .0350), (.0365, .0370), (.0365, .1130), (.0378, .1150), (.0378, .1240), (.0366, .1255), (.0348, .1255), (.0342, .1230), (.0325, .1180), (.0305, .1130), (.0275, .1080)], mag); L('Anel_Vermelho', [(.0380, .1172), (.0381, .1174), (.0381, .1184), (.0380, .1186), (.0370, .1179)], org)
    for y0, y1, n in ((.0410, .0640, 60), (.0790, .1040, 72)):
        o = lathe('Anel_Lente', [(.0364, y0), (.0383, y0 + .0008), (.0383, y1 - .0008), (.0364, y1)], rub, n * 4, 'y', (CX, 0, 0))
        for i, q in enumerate(o.data.vertices):
            a = math.atan2(q.co.z, q.co.x - CX); r = math.hypot(q.co.z, q.co.x - CX); k = 1 + (.030 if r > .0375 and math.cos(a * n) > 0 else 0); q.co.x = CX + (q.co.x - CX) * k; q.co.z *= k
        add(smooth(o, 25))
    for i in range(6): a = math.radians(60 + i * 12); o = box('Escala', (0, .0715, .0367), (.0024, .0032 if i % 2 else .0016, .0003), wh); o.data.transform(Matrix.Rotation(a - math.pi / 2, 4, 'Y')); o.data.transform(Matrix.Translation((CX, 0, 0))); add(o)
    L('Aro_Interno', [(.0275, .1080), (.0275, .1040), (0, .1040)], blk); g = lathe('Vidro_Lente', [(.0276, .1085)] + [(.0276 * math.cos(t), .1085 + .0075 * math.sin(t)) for t in [i * math.pi / 16 for i in range(1, 8)]] + [(0, .116)], pbr('Vidro', (.006, .007, .012), 0, .04, grime=0, bump='none'), 48, 'y', (CX, 0, 0)); add(smooth(g, 180))
    # flash externo: pé, corpo e cabeça
    add(bevel(box('Flash_Pe', (CX, -.002, .0680), (.0225, .0230, .0085), btn), .001)); add(bevel(box('Flash_Corpo', (CX, -.0055, .1000), (.0590, .0330, .0560), mag), .0055, 5)); add(bevel(box('Flash_Pescoco', (CX, -.002, .1300), (.0360, .0270, .0100), btn), .002)); add(bevel(box('Flash_Cabeca', (CX, .0070, .1525), (.0700, .0800, .0400), mag), .0050, 5)); add(bevel(box('Flash_Janela', (CX, .0472, .1525), (.0610, .0030, .0310), dif), .0012)); [add(box('Flash_Friso', (CX, .0489, .1525 + i * .0042), (.0585, .0006, .0007), dif)) for i in range(-3, 4)]
    add(bevel(box('Flash_Visor', (CX, -.0222, .1100), (.0390, .0014, .0190), gl), .0005)); [c('Flash_Botao', (CX - .0165 + i * .0110, -.0222, .0860), .0036, .0026, 'y', btn) for i in range(4)]
    led = bevel(cyl('LED', (CX + .0245, -.0224, .0945), .0021, .0020, 'y', pbr('LED', (.35, .02, .01), 0, .3, grime=0, bump='none'), 20), .0004, 2)
    return [join('Corpo_Camera', P), lcd, led]
if __name__ == '__main__': reset(); o = build(); print([(x.name, tris(x)) for x in o]); views('dslr', (0, .03, .03), .27, cams=(('costas', (-.05, -1, .35)), ('frente', (.55, 1, .3)), ('lado', (1, .05, .1)), ('topo', (0, -.25, 1))), res=640, samples=10)
