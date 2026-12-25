"""Corpos inteiros da perseguidora, do zelador e do glutão, do zero ao GLB que o jogo carrega.
Uso: OUT=pasta QUEM=presenca|zelador|glutao blender -b --python corpo.py
As juntas têm de ser iguais às de src/body.js: é lá que os pesos dos ossos são calculados."""
from rosto import *; import hand, time
from hand import Hand, frame, decimate
QUEM = os.environ['QUEM']; T0 = time.time(); log = lambda *a: print(f'[{time.time() - T0:4.0f}s]', *a, flush=True)
J0 = dict(hips=(0, .98, 0), spine=(0, 1.12, 0), chest=(0, 1.34, 0), neck=(0, 1.54, -.005), head=(0, 1.63, .005), shoulder=(.185, 1.475, 0), elbow=(.285, 1.17, -.01), hand=(.335, .87, .03), tip=(.36, .66, .05), hip=(.092, .96, 0), knee=(.11, .52, .012), foot=(.118, .09, -.02))
JP = dict(J0, neck=(0, 1.545, -.012), head=(0, 1.715, -.012), shoulder=(.158, 1.468, -.004), elbow=(.232, 1.125, -.014), hand=(.272, .790, .030), tip=(.290, .545, .050), hip=(.086, .96, 0), knee=(.098, .52, .012), foot=(.105, .09, -.02))
JG = dict(J0, shoulder=(.27, 1.47, 0), elbow=(.45, 1.2, -.01), hand=(.545, .94, .04), tip=(.575, .69, .06), hip=(.15, .94, 0), knee=(.175, .5, .015), foot=(.185, .09, -.02))
CFG = dict(presenca=dict(J=JP, k=PRESENCA, dy=.075, tris=(15000, 14000)), zelador=dict(J=J0, k=ZELADOR, dy=0., tris=(15000, 14000)), glutao=dict(J=JG, k=GLUTAO, dy=0., tris=(17000, 15000)))[QUEM]
J, K, DY = CFG['J'], CFG['k'], CFG['dy']; TOM = TONS[QUEM]; J = {a: A(b) for a, b in J.items()}
def espelha(P): return np.stack([np.sqrt(P[:, 0] ** 2 + 1e-7), P[:, 1], P[:, 2]], 1)
def crista(P, s, seed): return 1 - np.abs(2 * vnoise(np.asarray(P, np.float32), s, seed) - 1)

# ---------- roupa
def pregas(P, Q, forte=1.): # dobras: apertadas nas juntas, longas no resto
    y = P[:, 1]; W = P + .018 * np.stack([vnoise(P, 14, 3), vnoise(P, 14, 4), vnoise(P, 14, 5)], 1); jt = lambda c, r: g(np.linalg.norm(Q - c, axis=1), r)
    jun = np.clip(jt(J['elbow'], .085) + jt(J['knee'], .10) + 1.1 * jt(J['foot'] + A((0, .06, 0)), .085) + .8 * jt(J['shoulder'] + A((-.03, -.07, 0)), .07) + .8 * jt(J['hip'] + A((0, -.03, .05)), .075) + .7 * jt(J['hand'] + A((0, .06, 0)), .05), 0, 1.3); cint = g(y - 1.03, .06) * (Q[:, 0] < .2)
    a = crista(np.stack([W[:, 0] * 9 + y * 5, y * 34, W[:, 2] * 9], 1), 1., 11) ** 2.2; b = crista(np.stack([W[:, 0] * 17 + y * 6, y * 5.5, W[:, 2] * 17], 1), 1., 12) ** 2.4; c = crista(W, 26, 13) ** 2
    return forte * (.0085 * a * jun + .0050 * b * (1 - np.clip(jun, 0, .8)) + .0050 * a * cint + .0016 * c - .003)
def roupa(P):
    P = np.asarray(P, np.float32); Q = espelha(P); f = QUEM == 'presenca'; y = P[:, 1]; w = .90 if f else 1.
    t = ell(Q, (0, 1.345, -.006), (.150 * w, .200, .099)); t = smin(t, cone(Q, (0, 1.20, .0), (0, 1.0, .004), .098 if f else .110, .106 if f else .122), .09); t = smin(t, ell(Q, (.055, 1.375, .058), (.056, .050, .036 if f else .032)), .05); t = smin(t, ell(Q, (.075, 1.36, -.07), (.06, .09, .03)), .05); t = smin(t, cone(Q, (.024, 1.532, -.020), J['shoulder'] + A((-.020, -.010, 0)), .040, .047), .055); t = smin(t, ell(Q, (.046 if f else .052, .95, -.032), (.070 if f else .082, .085, .080 if f else .090)), .05)
    if not f: t = smin(t, ell(Q, (0, 1.09, .045), (.108, .085, .090)), .06) # barriga
    e, h = J['elbow'], J['hand']; u = (h - e) / np.linalg.norm(h - e); punho = h - u * .012; arm = cone(Q, J['shoulder'] + A((-.010, -.014, 0)), e, .046 if f else .052, .038 if f else .044); arm = smin(arm, cone(Q, e, punho, .039 if f else .044, .0315 if f else .036), .03); arm = smin(arm, cone(Q, punho - u * .040, punho, .0345 if f else .039, .0335 if f else .038), .004)
    leg = smin(cone(Q, J['hip'], J['knee'], .072 if f else .084, .054 if f else .060), cone(Q, J['knee'], J['foot'] + A((-.002, .015, 0)), .053 if f else .059, .052 if f else .056), .04); pr = pregas(P, Q)
    if f: # camisa por fora da calça
        bar = np.maximum(smin(ell(Q, (0, .975, .0), (.128, .150, .104)), t, .05) - .004 + .006 * np.sin(np.arctan2(P[:, 2], P[:, 0]) * 7 + 1), .862 + .012 * np.sin(P[:, 0] * 40) - y); t = np.minimum(t, bar)
    d = smin(smin(t, arm, .035) - pr * .9, leg - pr, .022 if not f else .006); d = smax(d, .052 - y, .006)
    r = np.hypot(P[:, 0] / 1.02, P[:, 2] + .014 - (y - 1.52) * -.35); alt = 1.545 + (.012 if f else .0) - .55 * np.clip(P[:, 2] + .02, 0, .08); R = .0585 + (1.56 - y) * .30 + .004 * np.sin(P[:, 0] * 60); d = smin(d, np.maximum(r - R - .001 + .55 * np.clip(alt - .012 - y, 0, .1), np.maximum(y - alt + .006, alt - .085 - y)), .026); gola = np.maximum(np.abs(r - R) - .0032, np.maximum(y - alt - .012, alt - .016 - y)); d = smin(d, np.maximum(gola, P[:, 2] - .040), .006) # gola, só atrás e dos lados
    if not f:
        d = np.minimum(d, np.maximum(d - .0028, np.maximum(np.abs(Q[:, 0] - .078) - .040, np.maximum(np.abs(y - 1.355) - .045, -P[:, 2])))); d = smin(d, np.maximum(d - .004, np.maximum(np.abs(y - 1.035) - .017, Q[:, 0] - .20)), .003)
        d = np.where((np.abs(P[:, 0]) < .003) & (P[:, 2] > 0) & (y > .95), d + .0004, d)
    else: d = np.minimum(d, np.maximum(d - .0022, np.maximum(np.abs(P[:, 0]) - .016, np.maximum(-P[:, 2], .885 - y))))
    s = smin(cone(Q, J['foot'] + A((.002, -.036, -.032)), J['foot'] + A((.018, -.050, .155)), .044, .035), cone(Q, J['foot'], J['foot'] + A((.002, -.035, -.01)), .044, .046), .025); s = smin(s, np.maximum(s - .006, y - .020), .002); return np.minimum(d, smax(s, .003 - y, .003))
def cor_roupa(v, n):
    y, z = v[:, 1], v[:, 2]; X = np.abs(v[:, 0]); N = len(v); a = vnoise(v, 9, 1) * .6 + vnoise(v, 31, 2) * .4; tr = (vnoise(v, 900, 3) - .5); f = QUEM == 'presenca'; col = np.zeros((N, 3), np.float32); ro = np.full(N, .9, np.float32); mix = lambda c, m: col.__setitem__(slice(None), col * (1 - np.clip(m, 0, 1)[:, None]) + A(c) * np.clip(m, 0, 1)[:, None])
    if f:
        col[:] = A((.105, .118, .122)); mix((.070, .068, .056), sm(a, .4, .7) * .7); mix((.045, .034, .022), sm(vnoise(v, 6, 9), .55, .8) * .6 + sm(-y, -1.0, -.86) * .35); calca = (y < .875) & (X < .23) | (y < .845) & (X < .2); col[calca] = A((.020, .021, .026)); col[calca] *= (.7 + .7 * a[calca])[:, None]; bt = np.hypot(v[:, 0], np.mod(y, .078) - .039); b = sm(-bt, -.0062, -.0054) * (z > .02) * (y > .9) * (y < 1.5); mix((.22, .20, .17), b); mix((.05, .04, .03), sm(-bt, -.0016, -.0009) * (z > .02) * (y > .9) * (y < 1.5)); s = sm(vnoise(v * A((1, .45, 1)), 9, 21) * .55 + vnoise(v, 38, 22) * .28 + vnoise(v, 130, 23) * .17, .565, .62) * sm(y, 1.03, 1.10); mix((.030, .006, .004), s * (.55 + .45 * vnoise(v, 60, 24))); ro -= .25 * s
    else:
        col[:] = A((.046, .066, .086)); col *= (.62 + .75 * a)[:, None]; mix((.16, .15, .125), sm(vnoise(v, 7, 5) * .7 + vnoise(v, 40, 6) * .3, .56, .74) * .4); q = np.maximum(np.abs(X - .078) - .040, np.abs(y - 1.355) - .045); mix((.022, .032, .045), g(q + .0025, .0010) * (z > 0)); mix((.13, .12, .10), g(v[:, 0], .0024) * (z > 0) * (y > .97)); mix((.022, .032, .045), g(np.abs(y - 1.035) - .014, .0010) * (X < .2)); wd = np.linalg.norm((v - A((.095, 1.075, .1))) * A((1, .75, .7)), axis=1) + (vnoise(v, 24, 7) - .5) * .10 + (vnoise(v, 80, 8) - .5) * .05 + (vnoise(v, 260, 9) - .5) * .02; s = sm(-wd, -.128, -.106) * (.7 + .3 * vnoise(v, 50, 10)); mix((.055, .006, .005), s); ro -= .35 * s; bt = np.hypot(v[:, 0] - .095, y - 1.075); mix((.004, .002, .002), sm(-bt, -.0095, -.0065) * (z > .04))
    sap = y < .098; col[sap] = A((.026, .020, .016)) if f else A((.022, .021, .020)); ro[sap] = .42; col *= (1 + .5 * tr)[:, None]; mix((.05, .042, .032), sm(-y, -.26, -.02) * .45 * a * 1.6); dp = tr * .00030 * ~sap; return col, ro, dp

# ---------- corpo nu do glutão
def pernas_g(Q, P):
    l = smin(cone(Q, J['hip'], J['knee'], .160, .108), cone(Q, J['knee'], (.182, .13, -.015), .104, .082), .05); l = smin(l, ell(Q, (.115, .9, -.13), (.17, .16, .15)), .07); y = P[:, 1]; W = P + .02 * np.stack([vnoise(P, 12, 3), vnoise(P, 12, 4), vnoise(P, 12, 5)], 1); a = crista(np.stack([W[:, 0] * 8 + y * 4, y * 26, W[:, 2] * 8], 1), 1., 11) ** 2.2; b = crista(np.stack([W[:, 0] * 15, y * 5, W[:, 2] * 15], 1), 1., 12) ** 2.2; j = np.clip(g(y - .5, .12) + g(y - .16, .09), 0, 1); l -= .011 * a * j + .006 * b * (1 - j) - .003; return smax(l, .118 + .022 * np.sin(np.arctan2(P[:, 2], Q[:, 0] - .18) * 5 + P[:, 0] * 9) + .02 * vnoise(P, 40, 6) - y, .003)
def tronco_g(Q, P):
    t = ell(Q, (0, 1.36, -.02), (.25, .2, .17)); t = smin(t, ell(Q, (0, 1.12, .10), (.335, .26, .30)), .10); t = smin(t, ell(Q, (0, .925, .14), (.275, .12, .235)), .045); t = smin(t, ell(Q, (.118, 1.330, .135), (.118, .098, .100)), .026); t = smin(t, ell(Q, (.25, 1.03, -.04), (.125, .115, .16)), .05); t = smin(t, ell(Q, (.24, 1.18, -.03), (.115, .07, .14)), .03)
    for c, r in (((.11, 1.24, -.17), (.17, .055, .06)), ((.1, 1.38, -.15), (.16, .06, .06)), ((.10, 1.11, -.17), (.17, .05, .07))): t = smin(t, ell(Q, c, r), .028)
    t = smin(t, cone(Q, (.03, 1.53, -.02), J['shoulder'], .085, .105), .08); t = smin(t, cone(Q, (0, 1.44, -.015), (0, 1.56, -.02), .130, .104), .06); t = smax(t, -ell(Q, (0, 1.07, .41), (.022, .015, .06)), .03); return t + .0035 * (vnoise(P, 22, 4) - .5)
def braco_g(Q, P): a = cone(Q, J['shoulder'], J['elbow'], .108, .080); a = smin(a, ell(Q, (.365, 1.27, -.05), (.080, .10, .072)), .05); a = smin(a, cone(Q, J['elbow'], J['hand'] - (J['hand'] - J['elbow']) * .02, .078, .037), .04); return smin(a, ell(Q, J['elbow'] + A((.02, -.06, .01)), (.062, .085, .062)), .04)
def nu(P):
    P = np.asarray(P, np.float32); Q = espelha(P); ft = smin(cone(Q, (.185, .05, -.06), (.200, .036, .145), .054, .042), cone(Q, J['foot'], (.185, .05, -.03), .058, .058), .03)
    ft = smin(ft, cone(Q, J['foot'], (.180, .22, -.012), .056, .070), .03)
    for i in range(5): ft = smin(ft, cone(Q, (.163 + i * .0195, .026, .160 - i * .006), (.163 + i * .0215, .019, .212 - i * .013), .0155 - i * .0014, .0125 - i * .0012), .006)
    return np.minimum(smin(smin(tronco_g(Q, P), braco_g(Q, P), .045), pernas_g(Q, P), .008), smax(ft, .002 - P[:, 1], .003))
def escorrido(v): # o que desceu da boca pelo queixo, pela papada e pelo peito
    y = v[:, 1]; larg = .025 + .084 * sm(-y, -1.62, -1.30) - .045 * sm(-y, -1.15, -.98); e = np.abs(v[:, 0] + .034 * (vnoise(v, 13, 51) - .5) + .012 * (vnoise(v, 48, 55) - .5)) / larg; fio = vnoise(np.stack([v[:, 0] * 75, y * 5, v[:, 2] * 9], 1), 1., 52) - .5; gr = vnoise(v, 70, 53) - .5; fim = .5 * sm(-y, -1.25, -.95)
    return sm(1.0 - e + 2.1 * fio + .55 * gr - fim, .28, .42) * (v[:, 2] > .02) * sm(-y, -1.690, -1.668) * (.75 + .25 * vnoise(v, 45, 54))
def cor_nu(v, n):
    Q = espelha(v); y, z, X = v[:, 1], v[:, 2], Q[:, 0]; N = len(v); col = np.tile(A(TOM['claro']), (N, 1)); ro = np.full(N, .56, np.float32); mix = lambda c, m: col.__setitem__(slice(None), col * (1 - np.clip(m, 0, 1)[:, None]) + A(c) * np.clip(m, 0, 1)[:, None]); m = vnoise(v, 7, 1) * .6 + vnoise(v, 24, 2) * .4; mix(TOM['escuro'], sm(m, .38, .7) * .75)
    ve = np.abs(vnoise(v + .06 * np.stack([vnoise(v, 9, 5), vnoise(v, 9, 6), vnoise(v, 9, 7)], 1), 11, 3) - .5); mix((.060, .050, .075), g(ve, .016) * .5 * sm(vnoise(v, 4, 8), .35, .6)); mix(TOM['sangue'], sm(vnoise(v, 45, 10), .62, .8) * .4)
    dp = (vnoise(v, 520, 4) - .5) * .0004 - .0006 * g(vnoise(v, 130, 8) - .5, .05); est = g(vnoise(np.stack([v[:, 0] * 60, y * 9, z * 14], 1), 1., 15) - .5, .05) * sm(-y, -1.18, -1.0) * sm(y, .88, .98) * (z > 0); dp -= .0011 * est; mix((.20, .11, .10), est * .5) # estrias
    np_ = np.sqrt((X - .125) ** 2 + (y - 1.312) ** 2); mix((.085, .040, .033), sm(-np_, -.027, -.021) * (z > .05)); dp += .0035 * sm(-np_, -.0085, -.005) * (z > .05); pel = crista(np.stack([v[:, 0] * 60, y * 13, z * 30], 1), 3.2, 17); mix((.03, .025, .02), sm(pel, .93, .985) * sm(-X, -.17, -.05) * sm(y, .95, 1.1) * sm(-y, -1.47, -1.36) * (z > .05) * .8)
    suj = sm(vnoise(v, 5, 21) * .7 + vnoise(v, 27, 22) * .3, .47, .68); mix((.045, .034, .022), suj * .62); ro += .3 * suj; esc = escorrido(v); mix((.036, .005, .0035), esc * .93); ro = ro * (1 - esc) + .26 * esc # o que escorreu da boca
    pt = (pernas_g(Q, v) < np.minimum(tronco_g(Q, v), braco_g(Q, v)) + .001) & (y > .09) & (y < 1.02) & (X < .42) & (np.minimum(tronco_g(Q, v), 1) > -.0005); tr = vnoise(v, 700, 3); c = A((.040, .036, .028)) * (.55 + .8 * vnoise(v, 10, 31))[:, None]; s = sm(vnoise(v, 8, 33) * .5 + vnoise(v, 34, 34) * .3 + vnoise(v, 120, 35) * .2, .56, .61); c = c * (1 - s[:, None] * .8) + A((.032, .006, .004)) * s[:, None] * .8; col = np.where(pt[:, None], c * (.7 + .6 * tr)[:, None], col); ro = np.where(pt, .92, ro); dp = np.where(pt, (tr - .5) * .0004, dp); return col, ro, dp
# Cabeça do glutão: um rosto comum, pequeno demais, engolido pela gordura.
FE, FC, FR = .64, A((0, 1.7150, .1200)), A((0, 1.6950, .0900)); la = lambda P: (P - FC) / FE + FR; ca = lambda v: (v - FR) * FE + FC
def cabeca_g(P):
    P = np.asarray(P, np.float32); Q = espelha(P); b = ell(Q, (0, 1.755, -.020), (.108, .115, .118)); b = smin(b, ell(Q, (.062, 1.672, .030), (.068, .066, .078)), .04); b = smin(b, ell(Q, (0, 1.655, .060), (.075, .055, .068)), .035); b = smin(b, cone(Q, (0, 1.42, -.015), (0, 1.66, -.030), .122, .096), .04); b = smin(b, ell(Q, (0, 1.606, .046), (.106, .034, .086)), .022); b = smin(b, ell(Q, (0, 1.560, .040), (.124, .036, .096)), .024)
    for h, r in ((1.668, .078), (1.622, .088), (1.576, .096)): b = smin(b, ell(Q, (0, h, -.092), (r, .023, .042)), .018)
    b = smin(b, ell(Q, (.0, 1.765, .070), (.062, .032, .036)), .035); ear = ell(Q - A((.108, 1.705, -.015)), (0, 0, 0), (.012, .026, .017)); b = smin(b, smax(ear, -ell(Q, (.120, 1.707, -.008), (.008, .014, .009)), .004), .010); b += .0025 * (vnoise(P, 30, 4) - .5)
    q = la(P); f = face(q, K) * FE; masc = ell(P, FC + A((0, -.004, .022)), (.0400, .0560, .0620)); return smin(smax(b, -masc, .020), smax(f, ell(P, FC + A((0, -.004, -.02)), (.0460, .0640, .0900)), .008), .013)

# ---------- mãos: o mesmo código das mãos do jogador, soltas ao lado do corpo
def maos(escala=1., dedos=1., curva=1.):
    F0 = [dict(f, L=tuple(l * dedos for l in f['L'])) for f in hand.F]; antes, hand.F = hand.F, F0; w = J['hand'] * A((-1, 1, 1)); d = (J['tip'] - J['hand']) * A((-1, 1, 1)); d /= np.linalg.norm(d); R = frame(d, (.18, 0, -1)); up = (J['elbow'] - J['hand']) * A((-1, 1, 1)); L = lambda p: w + R @ A(p); q = curva
    h = Hand(R, L(F0[0]['b']), lambda p: np.full(len(p), 9., np.float32), curl={0: (14 * q, 20 * q, 12 * q), 1: (18 * q, 26 * q, 15 * q), 2: (22 * q, 29 * q, 17 * q), 3: (24 * q, 32 * q, 18 * q)}, thumb=(L((-.043, .050, -.016)), L((-.050, .083, -.026)), L((-.046, .112, -.036))), fore=tuple(up / np.linalg.norm(up)), sp=(.03, 0, -.03, -.05)); out = []
    for m in (False,):
        o = h.build('tmp', .00105, m); me = o.data; v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); f = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', f); c = np.empty(len(v) * 4, np.float32); me.color_attributes['Pele'].data.foreach_get('color', c); c = c.reshape(-1, 4); bpy.data.objects.remove(o); W = w * A((-1, 1, 1)) if m else w; v = (v - W) * escala + W; suj = sm(vnoise(v, 38, 41), .45, .75)[:, None] * (.75 if QUEM == 'glutao' else .35 if QUEM == 'presenca' else .15); col = c[:, :3] * (A(TOM['claro']) / A((.42, .235, .165))) ; col = col * (1 - suj) + A((.05, .028, .02)) * suj; f = f.reshape(-1, 3); out += [('d', v, f, col, c[:, 3]), ('e', v * A((-1, 1, 1)), f[:, ::-1], col, c[:, 3])]
    hand.F = antes; return out

# ---------- cabelo em mechas
MECHA = [] # por vértice do cabelo: (número da mecha, posição ao longo dela)
def mechas(guias, r0, cor, lados=4, seed=3):
    V, F, C = [], [], []; ini = int(MECHA[-1][:, 0].max()) + 1 if MECHA else 0; b = 0; rs = np.random.RandomState(seed)
    for ig, p in enumerate(guias):
        n = len(p); MECHA.append(np.stack([np.full(n * lados, ini + ig), np.repeat(np.linspace(0, 1, n), lados)], 1)); t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9; o = p - A((0, 1.72 + DY, -.01)); o -= (o * t).sum(1, keepdims=True) * t; o /= np.linalg.norm(o, axis=1, keepdims=True) + 1e-9; s = np.cross(t, o); u = np.linspace(0, 1, n); r = r0 * (.75 + .6 * rs.rand()) * np.minimum(1, (1.03 - u) * 2.4) ** .8; a = np.linspace(0, 2 * np.pi, lados, endpoint=False) + .78
        V.append((p[:, None] + s[:, None] * (np.cos(a)[None, :, None] * r[:, None, None] * 1.5) + o[:, None] * (np.sin(a)[None, :, None] * r[:, None, None] * .55)).reshape(-1, 3)); F += [(b + i * lados + j, b + i * lados + (j + 1) % lados, b + (i + 1) * lados + (j + 1) % lados, b + (i + 1) * lados + j) for i in range(n - 1) for j in range(lados)]; C.append(np.tile(A(cor) * (.55 + .9 * rs.rand()), (n * lados, 1)) * np.repeat(.75 + .5 * rs.rand(n), lados)[:, None]); b += n * lados
    return np.concatenate(V).astype(np.float32), F, np.concatenate(C).astype(np.float32)
def empurra(p, c, r): q = (p - c) / r; L = np.linalg.norm(q); return c + q / L * r if L < 1 else p
def cabelo():
    rs = np.random.RandomState(8); G = []; d = A((0, DY, 0)); C, R = A((0, 1.765, -.010)) + d, A((.0775, .0830, .0945))
    if QUEM == 'presenca': # comprido, molhado, repartido ao meio
        for i in range(290):
            s = 1 if i % 2 else -1; az = rs.uniform(-.12, 3.22); el = rs.uniform(.15, 1.0) if az > .8 else rs.uniform(.44, 1.0); hd = A((s * np.sin(az) * np.cos(el * 1.45), np.sin(el * 1.45), np.cos(az) * np.cos(el * 1.45))); p = C + hd * R; v = A((s * (.9 if az < 1.7 else .12), -.25, np.cos(az) * .3 - .1)); v /= np.linalg.norm(v); L = rs.uniform(.40, .62); n = 11; pts = [p.copy()]; fio = rs.rand() < .05
            for j in range(n - 1):
                v = v * .55 + A((0, -1, 0)) * .45 + rs.normal(0, .05, 3); v /= np.linalg.norm(v); p = p + v * L / (n - 1); p = empurra(p, C, R * 1.015); p = empurra(p, A((0, 1.345, -.006)), A((.168, .235, .128))); p = empurra(p, A((s * .11, 1.47, -.005)), A((.10, .062, .072)))
                if not fio and p[2] > .02 and p[1] < 1.785 + DY and abs(p[0]) < .066: p[0] = s * (.066 + .006 * rs.rand())
                pts.append(p.copy())
            G.append(np.array(pts))
        return mechas(G, .0042, (.016, .013, .012), 3)
    if QUEM == 'zelador': # ralo, dos lados, e alguns fios atravessados no topo
        for i in range(330):
            s = 1 if i % 2 else -1; az = rs.uniform(1.15, 3.1); el = rs.uniform(-.28, .30); hd = A((s * np.sin(az) * np.cos(el), np.sin(el), np.cos(az) * np.cos(el))); p = C + hd * R * .985; v = A((s * .02, -.75, -.6)); pts = [p.copy()]
            for j in range(5): v = v + rs.normal(0, .14, 3); v /= np.linalg.norm(v); p = empurra(p + v * rs.uniform(.005, .009), C, R * 1.006); pts.append(p.copy())
            G.append(np.array(pts))
        for i in range(34):
            a0 = rs.uniform(-.5, .6); pts = []
            for u in np.linspace(-1.05, .85, 9): h = A((np.sin(u) * np.cos(a0), np.cos(u), np.sin(a0) * .9 * np.cos(u * .6))); h /= np.linalg.norm(h); pts.append(C + h * R * (.999 + .003 * rs.rand()))
            G.append(np.array(pts))
        a = mechas(G, .0008, (.25, .24, .225), 3); S = []
        for s in (-1, 1):
            for i in range(46): u = rs.rand(); p = A((s * (.013 + .036 * u), 1.7555 + .0045 * np.sin(u * 2.6) + rs.uniform(-.0028, .0028), .0905 - .020 * u ** 1.6)); v = A((s * .7, .35 - .5 * u, .25)); S.append(np.array([p, p + v * .005, p + v * .0095 + A((0, -.0012, 0)), p + v * .0135 + A((0, -.003, -.001))]))
        b = mechas(S, .00065, (.24, .23, .215), 3); return np.concatenate([a[0], b[0]]), a[1] + [tuple(i + len(a[0]) for i in q) for q in b[1]], np.concatenate([a[2], b[2]])
    C, R = A((0, 1.755, -.020)), A((.110, .117, .120))
    for i in range(70): # meia dúzia de fios colados de suor
        az, el = rs.uniform(-.7, .9), rs.uniform(.75, 1.2); hd = A((np.sin(az) * np.cos(el), np.sin(el), np.cos(az) * np.cos(el))); p = C + hd * R; v = A((np.sin(az) * .7, -.3, .8)); pts = [p.copy()]
        for j in range(6): v = v * .8 + A((0, -.25, .05)) + rs.normal(0, .12, 3); v /= np.linalg.norm(v); p = empurra(p + v * .010, C, R * 1.004); pts.append(p.copy())
        G.append(np.array(pts))
    return mechas(G, .00065, (.03, .025, .02), 3)

# ---------- montagem: alta -> baixa -> bake
REG = dict(corpo=1, cabeca=0, olho_d=4, olho_e=5, dentes=6, mao_d=8, mao_e=8, cabelo=9); DENS = dict(corpo=1., cabeca=2.3, olho_d=5., olho_e=5., dentes=1.5, mao_d=1.45, mao_e=1.45, cabelo=.55)
def dados(o): me = o.data; v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); return np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
def principal():
    fina = float(os.environ.get('H', .0010)); S = reset(); gpu(); alta = {}
    fc = nu if QUEM == 'glutao' else roupa; v, f = malha(fc, (-.72 if QUEM == 'glutao' else -.42, -.01, -.36), (.72 if QUEM == 'glutao' else .42, 1.72 if QUEM == 'glutao' else 1.60, .50), .0040); n = normals(fc, v, .001); c, r, dp = (cor_nu if QUEM == 'glutao' else cor_roupa)(v, n); alta['corpo'] = poe('corpo_a', v + n * dp[:, None], f, c, r); log('corpo', len(v))
    if QUEM == 'glutao':
        v, f = malha(cabeca_g, (-.170, 1.44, -.150), (.170, 1.885, .180), fina * 1.15); n = normals(cabeca_g, v); q = la(v); perto = sm(-ell(v, FC + A((0, -.004, .0)), (.046, .064, .09)), -.004, .006); c, r, dp = pinta(q, n, K, TOM); c2, r2, d2 = pinta(v * A((1, 1, 1)) + A((3, 0, 0)), n, K, dict(TOM, corado=0, fundo=0)); c = c * perto[:, None] + c2 * (1 - perto[:, None]); r = r * perto + .44 * (1 - perto); dp = dp * FE * perto + d2 * (1 - perto)
        bx = q - A((0, 1.655, .09)); bb = sm(-np.sqrt((bx[:, 0] * .8) ** 2 + (bx[:, 1] + .010) ** 2) + (vnoise(v, 90, 3) - .5) * .035 + (vnoise(v, 260, 4) - .5) * .012, -.040, -.030) * (q[:, 2] > .055); m = np.clip(bb * .8 + escorrido(v), 0, 1)[:, None]; c = c * (1 - m) + A((.036, .005, .0035)) * m; r = r * (1 - m[:, 0]) + .24 * m[:, 0]; v = v + n * dp[:, None]
    else:
        v, f, c, r = cabeca(K, TOM, fina, topo=1.862, base=1.42 if DY else 1.47)
        if QUEM == 'presenca': cr = ell(v, (0, 1.765, -.010), (.0745, .080, .0915)); cab = sm(v[:, 1] - .55 * np.clip(v[:, 2], 0, 1) + .022 * (vnoise(v * A((1, .3, .3)), 260, 7) - .5), 1.744, 1.772) * (np.abs(cr) < .018); c = c * (1 - cab[:, None] * .9) + A((.018, .015, .014)) * cab[:, None] * .9
        v = v + A((0, DY, 0))
    alta['cabeca'] = poe('cabeca_a', v, f, c, r); log('cabeça', len(v)); T = (lambda p: ca(p)) if QUEM == 'glutao' else (lambda p: p + A((0, DY, 0)))
    for s, nm in ((-1, 'olho_d'), (1, 'olho_e')): v, f, c, r = globo(K, s, OLHOS[QUEM], veias=.35 if QUEM == 'zelador' else .6); alta[nm] = poe(nm + '_a', T(v), f, c, r)
    kd = dict(presenca=dict(cor=(.74, .68, .55), irreg=.12, alto=.92), zelador=dict(cor=(.62, .50, .31), irreg=.45), glutao=dict(cor=(.60, .49, .29), irreg=.3))[QUEM]; v, f, c, r, arc = dentes(K, **kd); arcada = (T(v), arc); alta['dentes'] = poe('dentes_a', T(v), f, c, r)
    for nm, v, f, c, r in maos(*dict(presenca=(1., 1.32, .8), zelador=(1., 1., 1.), glutao=(1.34, .92, 1.))[QUEM]): alta['mao_' + nm] = poe(f'mao_{nm}_a', v, f, c, r)
    v, f, c = cabelo(); fios = np.concatenate(MECHA); corfio = c; alta['cabelo'] = poe('cabelo_a', v, f, c, np.full(len(v), .34 if QUEM == 'presenca' else .6, np.float32)); log('partes prontas')
    if os.environ.get('SO_ALTA'): retrato(f'{OUT}/corpo-{QUEM}.jpg', [(0, .05, 1), (.8, .1, 1), (-.7, .1, -1)], (0, .93, 0), 1.85, res=760, amostras=24); retrato(f'{OUT}/busto-{QUEM}.jpg', [(0, 0, 1), (.8, .05, 1), (1, 0, 0)], (0, 1.66 + DY * .8, 0), .34 if QUEM != 'glutao' else .42, res=760, amostras=32); return log('fim')
    alvo = dict(corpo=CFG['tris'][0], cabeca=CFG['tris'][1], dentes=3600, mao_d=4200, mao_e=4200); baixa = {}
    for s, nm in ((-1, 'olho_d'), (1, 'olho_e')): v, f, *_ = globo(K, s, OLHOS[QUEM], nu=36, nv=30); baixa[nm] = poe(nm, T(v), f, np.zeros((len(v), 3)), np.zeros(len(v)))
    for nm, o in alta.items():
        if nm in baixa: continue
        b = o.copy(); b.data = o.data.copy(); b.name = b.data.name = nm; S.collection.objects.link(b); b = decimate(b, alvo[nm]) if nm in alvo else b; baixa[nm] = b
    for nm, b in baixa.items(): # UV por parte, com mais textura onde o jogador olha
        me = b.data; me.color_attributes.remove(me.color_attributes['Pele']); me.materials.clear(); v = dados(b); q = la(v) if QUEM == 'glutao' else v - A((0, DY, 0)); jw = np.zeros(len(v), np.float32); rg = np.full(len(v), REG[nm], np.float32)
        if nm == 'cabeca': jw = queixo(q, K) * (sm(-ell(v, FC, (.06, .085, .10)), -.02, .01) * .6 + .4 if QUEM == 'glutao' else 1)
        if nm == 'dentes': from scipy.spatial import cKDTree; jw = arcada[1][cKDTree(arcada[0]).query(v)[1]].astype(np.float32); rg = rg + jw
        for a, x in (('_jaw', jw), ('_reg', rg / 16)): me.attributes.new(a, 'FLOAT', 'POINT').data.foreach_set('value', np.asarray(x, np.float32))
        me.uv_layers.new(name='UV')
        if nm == 'cabelo': continue
        if nm[:4] == 'olho': # só a metade da frente, projetada de frente: a íris fica inteira numa ilha
            import bmesh; B_ = bmesh.new(); B_.from_mesh(me); zc = max(q.co.y for q in B_.verts) * .5 + min(q.co.y for q in B_.verts) * .5; bmesh.ops.delete(B_, geom=[q for q in B_.verts if q.co.y > zc + .001], context='VERTS'); lu = B_.loops.layers.uv.active
            for q in B_.faces:
                for l in q.loops: l[lu].uv = (l.vert.co.x * DENS[nm] * .2, l.vert.co.z * DENS[nm] * .2)
            B_.to_mesh(me); B_.free(); continue
        bpy.ops.object.select_all(action='DESELECT'); b.select_set(True); bpy.context.view_layer.objects.active = b; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
        uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); me.calc_loop_triangles(); lt = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', lt); lt = lt.reshape(-1, 3); vt = np.empty(len(lt) * 3, np.int32); me.loop_triangles.foreach_get('vertices', vt); vt = vt.reshape(-1, 3); a, bb, cc = uv[lt[:, 0]], uv[lt[:, 1]], uv[lt[:, 2]]; au = np.abs((bb[:, 0] - a[:, 0]) * (cc[:, 1] - a[:, 1]) - (bb[:, 1] - a[:, 1]) * (cc[:, 0] - a[:, 0])).sum(); av = np.linalg.norm(np.cross(v[vt[:, 1]] - v[vt[:, 0]], v[vt[:, 2]] - v[vt[:, 0]]), axis=1).sum(); uv *= np.sqrt(av / au) * DENS[nm] * .2; me.uv_layers[0].data.foreach_set('uv', uv.ravel())
    bpy.ops.object.select_all(action='DESELECT'); [b.select_set(True) for a, b in baixa.items() if a != 'cabelo']; bpy.context.view_layer.objects.active = baixa['corpo']; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=.0016, margin_method='FRACTION', rotate=True, scale=True, shape_method='CONVEX'); bpy.ops.object.mode_set(mode='OBJECT'); nf = int(fios[:, 0].max()) + 1
    for a, b in baixa.items(): # os 3% de cima do atlas ficam para o cabelo
        me = b.data; uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); vi = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi); uv = np.stack([(fios[vi, 0] + .5) / nf, .976 + .018 * fios[vi, 1]], 1).astype(np.float32) if a == 'cabelo' else uv * A((1, .968)); me.uv_layers[0].data.foreach_set('uv', uv.ravel())
    log('uv', {a: tris(b) for a, b in baixa.items()})
    N_ = int(os.environ.get('TEX', 2048)); M = bpy.data.materials['Vertice']; Nd, L = M.node_tree.nodes, M.node_tree.links; out = next(q for q in Nd if q.type == 'OUTPUT_MATERIAL'); bs = next(q for q in Nd if q.type == 'BSDF_PRINCIPLED'); at = next(q for q in Nd if q.type == 'ATTRIBUTE'); em = Nd.new('ShaderNodeEmission'); cb = Nd.new('ShaderNodeCombineColor'); L.new(at.outputs['Alpha'], cb.inputs[1]); mb = bpy.data.materials.new('baixa'); mb.use_nodes = True; tx = mb.node_tree.nodes.new('ShaderNodeTexImage'); mb.node_tree.nodes.active = tx; [b.data.materials.append(mb) for b in baixa.values()]; img = {}
    S.render.bake.use_selected_to_active = True; S.render.bake.margin = 5; S.render.bake.use_clear = False; S.world = S.world or bpy.data.worlds.new('w'); S.world.light_settings.distance = .06
    for ps in ('cor', 'rug', 'normal', 'ao'):
        im = img[ps] = bpy.data.images.new(ps, N_, N_, alpha=False, float_buffer=False); im.colorspace_settings.name = 'sRGB' if ps == 'cor' else 'Non-Color'; im.generated_color = (.5, .5, 1, 1) if ps == 'normal' else (1, 1, 1, 1) if ps == 'ao' else (.5, .5, .5, 1); tx.image = im; S.cycles.samples = 48 if ps == 'ao' else 4
        if ps == 'cor': L.new(at.outputs['Color'], em.inputs[0]); L.new(em.outputs[0], out.inputs[0])
        elif ps == 'rug': L.new(cb.outputs[0], em.inputs[0]); L.new(em.outputs[0], out.inputs[0])
        else: L.new(bs.outputs[0], out.inputs[0])
        for nm, b in baixa.items():
            if nm == 'cabelo' or ps == 'ao' and nm in ('dentes', 'olho_d', 'olho_e'): continue
            for o in bpy.data.objects: o.hide_render = not (o in alta.values() if ps == 'ao' else o == alta[nm]) and o != b
            cg = dict(corpo=.010, cabeca=.0032, mao_d=.0022, mao_e=.0022).get(nm, .0012); S.render.bake.cage_extrusion = cg; S.render.bake.max_ray_distance = cg * 2.4; bpy.ops.object.select_all(action='DESELECT'); alta[nm].hide_render = b.hide_render = False; alta[nm].select_set(True); b.select_set(True); bpy.context.view_layer.objects.active = b; b.visible_shadow = b.visible_diffuse = b.visible_glossy = b.visible_camera = False; bpy.ops.object.bake(type=dict(cor='EMIT', rug='EMIT', normal='NORMAL', ao='AO')[ps])
        log('bake', ps)
    px = {a: np.array(i.pixels[:], np.float32).reshape(N_, N_, 4) for a, i in img.items()}; ao = np.clip(px['ao'][..., :1], 0, 1); c = px['cor']; c[..., :3] *= .42 + .58 * ao; img['cor'].pixels.foreach_set(c.ravel()); r = px['rug']; r[..., 0] = 1; r[..., 2] = 0; y0 = int(.971 * N_); col = np.zeros((nf, 3)); np.add.at(col, fios[:, 0].astype(int), corfio); col /= np.bincount(fios[:, 0].astype(int))[:, None]; idx = np.minimum((np.arange(N_) + .5) / N_ * nf, nf - 1).astype(int); s = np.where(col < .0031308, col * 12.92, 1.055 * np.maximum(col, 1e-6) ** (1 / 2.4) - .055)[idx]; c[y0:, :, :3] = np.clip(s[None] * np.linspace(.72, 1.05, N_ - y0)[:, None, None], 0, 1); r[y0:, :, 1] = .34 if QUEM == 'presenca' else .6; nn = px['normal']; nn[y0:, :, :3] = (.5, .5, 1); img['normal'].pixels.foreach_set(nn.ravel()); img['cor'].pixels.foreach_set(c.ravel()); img['rug'].pixels.foreach_set(r.ravel()); [i.update() for i in img.values()]
    for a in ('cor', 'rug', 'normal'): img[a].filepath_raw = f'{OUT}/{a}.png'; img[a].file_format = 'PNG'; img[a].save()
    nt = mb.node_tree; b0 = next(q for q in nt.nodes if q.type == 'BSDF_PRINCIPLED'); tx.image = img['cor']; nt.links.new(tx.outputs[0], b0.inputs['Base Color']); t2 = nt.nodes.new('ShaderNodeTexImage'); t2.image = img['rug']; sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t2.outputs[0], sp.inputs[0]); nt.links.new(sp.outputs[1], b0.inputs['Roughness']); nt.links.new(sp.outputs[2], b0.inputs['Metallic']); t3 = nt.nodes.new('ShaderNodeTexImage'); t3.image = img['normal']; nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(t3.outputs[0], nm.inputs['Color']); nt.links.new(nm.outputs[0], b0.inputs['Normal']); mb.name = 'Corpo'
    for o in alta.values(): bpy.data.objects.remove(o)
    for o in bpy.data.objects: o.hide_render = False; o.visible_shadow = o.visible_diffuse = o.visible_glossy = o.visible_camera = True
    o = join(QUEM, list(baixa.values())); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.export_scene.gltf(filepath=f'{OUT}/corpo_{QUEM}.glb', export_format='GLB', use_selection=True, export_yup=True, export_attributes=True, export_image_format='AUTO'); bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/corpo_{QUEM}.blend', compress=True); log('glb', tris(o), 'triângulos', os.path.getsize(f'{OUT}/corpo_{QUEM}.glb') // 1024, 'KB')
    retrato(f'{OUT}/final-{QUEM}.jpg', [(0, .05, 1), (.8, .1, 1), (-.7, .1, -1)], (0, .93, 0), 1.85, res=700, amostras=16); retrato(f'{OUT}/finalb-{QUEM}.jpg', [(0, 0, 1), (.8, .05, 1)], (0, 1.66 + DY * .8, 0), .36, res=700, amostras=16); log('fim')
principal()
