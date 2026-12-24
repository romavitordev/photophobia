"""Mão adulta (≈190 mm) esculpida do zero: falanges, metacarpos, tendões, unhas e pregas.
Espaço local da mão direita: punho na origem, +Y dedos, +Z dorso, -X polegar. A pose fecha cada dedo até encostar no objeto."""
from common import *; from sdf import *
F = [dict(b=(-.0265, .088, .003), L=(.045, .026, .0225), r=(.0101, .0091, .0081, .0068), sp=.10), dict(b=(-.0045, .0925, .0055), L=(.050, .030, .0235), r=(.0103, .0093, .0083, .007), sp=.02), dict(b=(.0165, .0875, .0035), L=(.046, .028, .0235), r=(.0097, .0087, .0077, .0066), sp=-.06), dict(b=(.0345, .077, -.0015), L=(.036, .0205, .0205), r=(.0087, .0076, .0067, .0057), sp=-.16)]
TH, TR = (.046, .034, .029), (.0135, .0113, .0106, .008)
def frame(Y, X): Y = A(Y) / np.linalg.norm(Y); X = A(X) - Y * (A(X) @ Y); X /= np.linalg.norm(X); return np.stack([X, Y, np.cross(X, Y)], 1)
class Hand:
    def __init__(s, R, idx_at, obj, curl=None, thumb=(), fore=(0, -1, 0), stop=(95, 105, 70), tight=.0012, sp=(0, 0, 0, 0)):
        s.R = A(R); s.o = A(idx_at) - s.R @ A(F[0]['b']); s.W = lambda p: A(p) @ s.R.T + s.o; s.fore = A(fore) @ s.R; s.fore /= np.linalg.norm(s.fore); s.J, s.D, s.ang = [], [], []
        for i, f in enumerate(F):
            c = (curl or {}).get(i); ang = [0., 0., 0.]
            def fk(a):
                p = [A(f['b'])]; ds = []; t = 0; y = f['sp'] + sp[i]
                for k in range(3): t += math.radians(a[k]); d = A((-math.sin(y) * math.cos(t), math.cos(y) * math.cos(t), -math.sin(t))); ds.append(A((-math.sin(y) * math.sin(t), math.cos(y) * math.sin(t), math.cos(t)))); p.append(p[-1] + d * f['L'][k])
                return p, ds
            if c: ang = list(c)
            else:
                for k in range(3):
                    while ang[k] < stop[k]:
                        tr = ang.copy(); tr[k] += 2; tr[k + 1:] = [min(25, tr[k] * .4)] * (2 - k); p, _ = fk(tr); u = np.linspace(.15, 1, 8)[:, None]; q = p[k] * (1 - u) + p[k + 1] * u; r = f['r'][k] + (f['r'][k + 1] - f['r'][k]) * u[:, 0]
                        if (obj(s.W(q)) - r).min() < -tight: break
                        ang = tr
            p, d = fk(ang); s.J.append(p); s.D.append(d); s.ang.append(ang)
        c = A((-.019, .022, -.007)); s.T = [c]
        for t, L in zip(thumb, TH): q = (A(t) - s.o) @ s.R; d = q - s.T[-1]; s.T.append(s.T[-1] + d / np.linalg.norm(d) * L)
        a, b = s.T[2] - s.T[1], s.T[3] - s.T[2]; out = s.T[2] - (A((0, .07, -.02))); s.Td = []
        for u in (s.T[1] - s.T[0], a, b): u = u / np.linalg.norm(u); w = out - u * (out @ u); s.Td.append(w / np.linalg.norm(w))
    def palm(s, P):
        cp = [(-.013, .004, 0), (-.004, .004, .002), (.006, .004, .001), (.015, .005, -.002)]; d = None
        for f, c in zip(F, cp): m = smin(cone(P, c, f['b'], .0125, .0098), cone(P, A(c) + A((0, .012, -.007)), A(f['b']) + A((0, -.012, -.0065)), .011, .0085), .01); d = m if d is None else smin(d, m, .011)
        d = smin(d, ell(P, (.026, .036, -.0095), (.0125, .034, .0125)), .012); d = smin(d, cone(P, (-.012, .012, -.008), s.T[0] * .35 + s.T[1] * .65, .0135, .0135), .016); fo = s.fore; q = P - fo * .012; t = np.clip(q @ fo, -.03, .2); v = q - t[:, None] * fo; X = A((1, 0, 0)) - fo * fo[0]; X /= np.linalg.norm(X); Z = np.cross(X, fo); w = np.hypot(v @ X / 1.42, v @ Z) - (.0188 + np.clip(t, 0, .2) * .06)
        w = smax(w, -(q @ fo) - .016, .012); w = np.maximum(w, (P @ fo) - .1); d = smin(d, w * .8, .018); d = smin(d, ell(P, A((.0225, 0, .0085)) + fo * .016, (.008, .010, .007)), .009)
        for f, c in zip(F, cp): b = A(f['b']); d = smin(d, cone(P, A(c) + A((0, .02, .0118)), b + A((0, -.004, .0092)), .0016, .0022), .0055); d = smin(d, ell(P, b + A((0, -.001, .0035)), (.0088, .0092, .0082)), .007)
        for a, b in (((.012, .022, .0122), (.0085, .058, .0128)), ((.0085, .058, .0128), (.0265, .076, .0098)), ((-.012, .03, .0118), (-.0145, .066, .0128))): d = smin(d, cone(P, a, b, .0011, .0011), .003)
        return d
    def finger(s, P, J, D, r, pad=1):
        d = None
        for k in range(len(J) - 1):
            a, b = J[k], J[k + 1]; tip = k == len(J) - 2; e = b - (b - a) / np.linalg.norm(b - a) * r[k + 1] if tip else b; m = cone(P, a, e, r[k], r[k + 1] * (1 if tip else .97)); c = a * .48 + b * .52; L = np.linalg.norm(b - a); u = (b - a) / L; X = np.cross(u, D[k]); R = np.stack([X, u, D[k]], 1)
            m = smin(m, ell(P, c - D[k] * r[k] * .28, (r[k] * .88, L * .40, r[k] * .84), R), .004); m = smin(m, ell(P, a + D[k] * r[k] * .10, (r[k] * 1.04, r[k] * 1.05, r[k] * .98), R), .004) if k else m; d = m if d is None else smin(d, m, .0028)
        return d
    def f(s, P):
        d = s.palm(P); fs = [s.finger(P, j, D, f['r']) for j, D, f in zip(s.J, s.D, F)]; w = None
        for i, g in enumerate(fs): near = np.linalg.norm(P - s.J[i][0], axis=1); k = np.clip(.013 - near * .22, .0012, .012); h = np.maximum(k - np.abs(d - g), 0) / k; d = np.minimum(d, g) - h * h * k * .25
        t = s.finger(P, s.T, s.Td, TR); near = np.linalg.norm(P - s.T[0], axis=1); k = np.clip(.022 - near * .26, .0012, .018); h = np.maximum(k - np.abs(d - t), 0) / k; return np.minimum(d, t) - h * h * k * .25
    def build(s, name, h=.0008, mirror=False):
        pts = np.concatenate([np.stack(s.J).reshape(-1, 3), np.stack(s.T), [s.fore * .085, (0, 0, 0)]]); lo, hi = pts.min(0) - .034, pts.max(0) + .034; v, fc, _ = mesh(s.f, lo, hi, h); n = normals(s.f, v); N = len(v); disp = np.zeros(N, np.float32); col = np.tile(A((.40, .215, .145)), (N, 1)); rough = np.full(N, .5, np.float32)
        lerp = lambda c, m: col.__setitem__(slice(None), col * (1 - m[:, None]) + A(c) * m[:, None]); sm = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); g = lambda x, w: np.exp(-(x / w) ** 2)
        mott = vnoise(v, 130, 1) * .6 + vnoise(v, 320, 2) * .4; lerp((.47, .20, .135), sm(mott, .42, .8) * .55); lerp((.27, .145, .095), sm(vnoise(v, 85, 5), .6, .85) * .2)
        palmar = sm(-n[:, 2], .1, .7); lerp((.50, .285, .205), palmar * .5); disp -= .00022 * g(vnoise(v, 210, 8) - .5, .055) * (1 - palmar) # pregas finas da pele
        chains = [(j, D, f['r'], a) for j, D, f, a in zip(s.J, s.D, F, s.ang)] + [(s.T, s.Td, TR, (0, 20, 20))]; dist = np.stack([s.finger(v, j, D, r) for j, D, r, _ in chains], 1); own = dist.argmin(1); on = dist.min(1) < .0011
        for i, (J, D, r, an) in enumerate(chains):
            I = np.where((own == i) & on)[0]
            if not len(I): continue
            p = v[I]; nn = n[I]
            for k in range(3):
                a, b = J[k], J[k + 1]; L = np.linalg.norm(b - a); u = (b - a) / L; t = (p - a) @ u; dz = nn @ D[k]; X = np.cross(u, D[k]); lat = (p - a) @ X; loc = np.linalg.norm(p - a - np.clip(t, 0, L)[:, None] * u, axis=1) < r[k] * 1.5; dor = sm(dz, .15, .7) * loc; pal = sm(-dz, .0, .6) * loc
                if k: # juntas
                    fl = 1 - .65 * min(1, an[k] / 80); wob = .0007 * np.sin(lat * 900 + i * 2 + k); c = np.zeros(len(I))
                    for o in (-.0042, -.0021, -.0004, .0017, .0036): c += g(t + wob + o + lat * lat * 40 * np.sign(o), .00042)
                    disp[I] -= .00042 * fl * np.minimum(c, 1) * dor; kn = g(t, .0062) * dor; col[I] = col[I] * (1 - kn[:, None] * .45) + A((.47, .17, .12)) * kn[:, None] * .45; cr = np.minimum(c, 1) * dor * .5 * fl; col[I] *= 1 - cr[:, None] * .5
                    pc = (g(t + wob, .0006) + .6 * g(t - .0022, .0005)) * pal; disp[I] -= .0006 * pc; col[I] *= 1 - .45 * np.minimum(pc, 1)[:, None]
                if k == 2:
                    w = r[2] * .86; uu = (t - L * .44) / (L * .58); arch = np.abs(lat) / w; edge = np.minimum(1 - arch, np.minimum(uu * 1.9 - .22 * (arch ** 2) , 9)); nz = sm(dz, .1, .32) * loc * sm(edge, 0, .10); rim = g(edge - .02, .075) * sm(dz, .05, .3) * loc * (uu > -.1); disp[I] *= 1 - nz; disp[I] += .00035 * nz + .0011 * nz * sm(uu, .86, 1.05) - .00055 * rim
                    lun = nz * (1 - sm(uu, .14, .3)); tipw = nz * sm(uu, .84, .9); m = nz[:, None]; c = A((.52, .265, .205)) * (1 - lun[:, None] * .3) + A((.6, .47, .4)) * lun[:, None] * .3; c = c * (1 - tipw[:, None]) + A((.42, .34, .26)) * tipw[:, None]; col[I] = col[I] * (1 - m) + c * m; rough[I] = rough[I] * (1 - nz) + .28 * nz; col[I] *= 1 - .6 * (rim * (1 - nz * .7))[:, None]
                    ft = sm(t, L * .3, L) * (1 - nz); col[I] = col[I] * (1 - ft[:, None] * .4) + A((.50, .205, .145)) * ft[:, None] * .4
        for f in F: b = A(f['b']); m = g(np.linalg.norm(v - b - A((0, 0, .008)), axis=1), .010); lerp((.48, .18, .125), m * .5)
        dirt = sm(vnoise(v, 60, 9) * .6 + vnoise(v, 240, 4) * .4, .56, .78); lerp((.10, .07, .05), dirt * .20); v = v + n * disp[:, None]; w = s.W(v)
        if mirror: w[:, 0] *= -1; fc = fc[:, ::-1]
        me = bpy.data.meshes.new(name); me.vertices.add(N); me.vertices.foreach_set('co', w.astype(np.float32).ravel()); me.loops.add(len(fc) * 3); me.loops.foreach_set('vertex_index', fc.astype(np.int32).ravel()); me.polygons.add(len(fc)); me.polygons.foreach_set('loop_start', np.arange(len(fc), dtype=np.int32) * 3); me.update(calc_edges=True); me.validate()
        at = me.color_attributes.new('Pele', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.concatenate([col, rough[:, None]], 1).astype(np.float32).ravel()); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); smooth(o, 180); me.materials.append(PASS['Pele']['mat'] if 'Pele' in PASS else skin()); return o
    def sleeve(s, name, mirror=False, length=.30, h=.0021, bend=(0, 0, 0)):
        fo = s.R @ s.fore; o0 = s.o + fo * .030; X = s.R @ A((1, 0, 0)); X -= fo * (X @ fo); X /= np.linalg.norm(X); Z = np.cross(X, fo); B = A(bend)
        def f(P):
            t = (P - o0) @ fo; tc = np.clip(t, 0, length); q = P - o0 - fo * tc[:, None] - B * (tc[:, None] / length) ** 2; a, b = q @ X, q @ Z; an = np.arctan2(b, a); r = .0290 + .072 * tc + .0045 * np.exp(-((t - .034) / .011) ** 2)
            fold = .0030 * np.sin(tc * 170 + np.sin(an * 2 + tc * 30) * 1.7 + an) + .0018 * np.sin(tc * 330 + an * 3 + np.sin(an * 3) * 2); fold = fold * .45 + .013 * (vnoise(np.stack([an * 14, tc * 420, an * 0 + tc * 60], 1).astype(np.float32), .1, 3) - .5) + .005 * (vnoise(P, 90, 6) - .5); fold *= np.clip((t - .036) / .03, 0, 1) * np.exp(-tc * 1.5); rib = .0007 * np.abs(np.sin(an * 26)) * (t < .032); d = np.hypot(a / 1.17, b) - r - fold - rib; sh = smax(np.maximum(d, np.maximum(-t, t - length)), -np.maximum(d + .0048, t - .020), .0010); return sh * .75
        e = o0 + fo * length + B; lo, hi = np.minimum(o0, e) - .062, np.maximum(o0, e) + .062; v, fc, _ = mesh(f, lo, hi, h); 
        if mirror: v[:, 0] *= -1; fc = fc[:, ::-1]
        o = obj(name, v, [tuple(map(int, q)) for q in fc], PASS['Jaqueta']['mat'] if 'Jaqueta' in PASS else pbr('Jaqueta', (.030, .034, .036), 0, .88, grime=.45, bump='grain', var=.25)); return smooth(o, 180)
def skin(): return pbr('Pele', (.4, .2, .14), 0, .5, grime=.12, bump='skin', attr='Pele')
def decimate(o, n): m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, n / tris(o)); return smooth(apply(o), 180)
def pistol_hands(h=.0008):
    def grip(P, hx=.0158, y0=0, hy=.0215, r=.009): Q = P.copy(); Q[:, 1] -= -.0215 + (P[:, 2] + .055) * .17 + y0; return rbox(Q, (0, 0, -.075), (hx, hy, .05), r)
    R = frame((.27, .95, -.08), (.02, -.16, -.98)); r = Hand(R, (.0300, -.0215, -.0375), grip, curl={0: (17, 52, 30)}, thumb=((-.010, -.062, -.034), (-.0225, -.034, -.0245), (-.0225, .02, -.0245)), fore=(.13, -.96, -.26), sp=(-.02, 0, 0, 0))
    outer = lambda P: grip(P, .027, .0095, .0335, .015); R2 = frame((.02, .86, -.50), (0, -.50, -.86)); l = Hand(R2, (.0400, .004, -.0450), outer, thumb=((.028, -.040, -.048), (.027, -.006, -.038), (.0245, .05, -.0315)), fore=(.42, -.86, -.30), sp=(-.05, 0, 0, .05)); return r, l
def camera_hands():
    from dslr import body_sdf; R = frame((-.10, .95, .22), (.05, .22, -.96)); r = Hand(R, (.0800, .0130, .0165), body_sdf, curl={0: (56, 62, 30)}, thumb=((.0700, -.0390, -.0120), (.0580, -.0400, .0130), (.0320, -.0380, .0230)), fore=(.34, -.80, -.48), sp=(.24, 0, 0, 0))
    lens = lambda P: cylz(P, (.008, .07, 0), .0385, .06); R2 = frame((-.70, .70, .02), (-.70, -.70, 0)); l = Hand(R2, (.0220, .0790, -.0520), lens, thumb=((.0540, .0400, -.0330), (.0560, .0580, -.0060), (.0490, .0690, .0170)), fore=(.42, -.72, -.50)); return r, l
if __name__ == '__main__':
    reset(); from dslr import build; build(); r, l = camera_hands(); print('angulos', r.ang, l.ang); r.build('Mao_D', .0014); l.build('Mao_E', .0014, True); r.sleeve('Manga_D', h=.003); l.sleeve('Manga_E', True, h=.003)
    views('maos-dslr', (0, .02, 0), .33, cams=(('olho', (-.03, -1, .75)), ('frente', (.35, 1, .1)), ('lado-d', (1, -.2, .1)), ('lado-e', (-1, .1, -.1))), res=640, samples=6)
