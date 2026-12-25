"""Rostos quase-humanos esculpidos do zero por campo de distância.
Espaço do jogo: metros, +Y cima, +Z frente. Olhos em y=1,735; queixo em 1,612; topo em 1,846.
Cada personagem é um conjunto de proporções: o rosto é humano e plausível, com um traço fora do lugar."""
from common import *; from sdf import *
import numpy as np
sm = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
g = lambda x, w: np.exp(-(x / w) ** 2)
ZERO = dict(olho=.0122, ex=.0315, ey=1.735, ez=.0665, abre=(.0058, .0046), canto=.0145, incl=.0012, boca=.026, sorriso=.0, folga=.0042, labio=1., nariz=1., orelha=1., bochecha=1., osso=1., velho=0., gordo=0., torto=1.)
PRESENCA = dict(ZERO, olho=.0146, ex=.0338, ez=.0640, abre=(.0088, .0076), canto=.0172, incl=.0006, boca=.0435, sorriso=.0165, folga=.0036, pescoco=.0440, labio=.8, nariz=.86, bochecha=.35, osso=1.25)
ZELADOR = dict(ZERO, olho=.0124, abre=(.0062, .0052), incl=-.0004, boca=.0275, sorriso=.0022, labio=.72, nariz=1.16, orelha=1.14, pescoco=.0465, bochecha=.6, osso=1.12, velho=1.)
GLUTAO = dict(ZERO, olho=.0112, ex=.0300, abre=(.0052, .0044), boca=.0255, sorriso=.0030, labio=1.12, nariz=.95, bochecha=1.35, gordo=1.)

def malha(f, lo, hi, h, b=8):
    """marching cubes que só calcula em detalhe perto da superfície."""
    lo, hi = A(lo), A(hi); nb = np.ceil((hi - lo) / (h * b)).astype(int); n = nb * b; H = h * b
    ax = [lo[i] + (np.arange(nb[i], dtype=np.float32) + .5) * H for i in range(3)]; C = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3); dc = np.concatenate([f(C[i:i + 200000]) for i in range(0, len(C), 200000)]).reshape(nb)
    V = np.repeat(np.repeat(np.repeat(dc, b, 0), b, 1), b, 2).astype(np.float32); on = np.argwhere(np.abs(dc) < H * 1.7); o = (np.stack(np.meshgrid(*[np.arange(b)] * 3, indexing='ij'), -1)).reshape(-1, 3)
    for i in range(0, len(on), 500): I = (on[i:i + 500, None] * b + o[None]).reshape(-1, 3); V[I[:, 0], I[:, 1], I[:, 2]] = f((lo + I * h).astype(np.float32))
    v, fc, _, _ = marching_cubes(V, 0, spacing=(h,) * 3); return (v + lo).astype(np.float32), fc[:, ::-1]

def linha_boca(X, k): # altura e profundidade da linha entre os lábios
    t = X / k['boca']; return 1.6615 + k['sorriso'] * np.clip(t, 0, 1.2) ** 2.2 - .0012 * g(t, .25), .0945 - 9.5 * np.clip(X, 0, .06) ** 2 - .10 * np.clip(X - .03, 0, .03)
def caminho(Q, pts, rs, k):
    d = None
    for i in range(len(pts) - 1): m = cone(Q, pts[i], pts[i + 1], rs[i], rs[i + 1]); d = m if d is None else smin(d, m, k)
    return d

def face(P, k):
    P = np.asarray(P, np.float32); s = k['torto']; x = P[:, 0] + s * .0011 * np.sin(P[:, 1] * 34 + 1); y = P[:, 1] + s * .018 * P[:, 0]; z = P[:, 2]; X = np.sqrt(x * x + 1e-7); Q = np.stack([X, y, z], 1); e, os, vl, gd = k['olho'], k['osso'], k['velho'], k['gordo']
    d = ell(Q, (0, 1.765, -.010), (.0745, .080, .0915)); d = smin(d, ell(Q, (0, 1.778, .030), (.058, .052, .050)), .03); d = smin(d, ell(Q, (0, 1.70, .026), (.054, .072, .054)), .03)
    d = smin(d, ell(Q, (0, 1.666, .050), (.041, .034, .0410)), .030); d = smin(d, ell(Q, (.036, 1.690, .046), (.026, .032, .032)), .026); d = smin(d, cone(Q, (.057, 1.703, .014), (.050, 1.662, .010), .0125, .0135), .022); d = smin(d, cone(Q, (.053, 1.664, .0), (.018, 1.630, .066), .0150, .0140), .024); d = smin(d, ell(Q, (0, 1.6265, .0765), (.0175, .0142, .0140)), .014); d = smin(d, ell(Q, (0, 1.650, .024), (.044, .024, .05)), .022)
    d = smin(d, ell(Q, (.0505, 1.708, .053), (.0175, .0095, .0175)) - .0018 * (os - 1), .020); d = smin(d, cone(Q, (.055, 1.709, .046), (.069, 1.716, -.002), .0050, .0042), .026) # maçã do rosto
    d = smin(d, ell(Q, (.036, 1.682, .062), (.020, .022, .016 * k['bochecha'])), .020)
    d = smax(d, -ell(Q, (.0640, 1.680, .058), (.0105, .023, .018)), .040) if k['bochecha'] < .8 else d # face encovada
    d = smax(d, -ell(Q, (.083, 1.762, .055), (.016, .026, .03)), .03) # têmpora
    d = smin(d, cone(Q, (.012, 1.7535, .0825), (.047, 1.7570, .0600), .0058, .0040), .018); d = smin(d, ell(Q, (0, 1.757, .083), (.013, .010, .008)), .012) # supercílio
    # órbita
    c = (k['ex'], k['ey'], k['ez']); d = smax(d, -ell(Q, (c[0] - .001, c[1] + .001, c[2] + .022), (.0190, .0135, .0150)), .014)
    # nariz
    n = k['nariz']; d = smin(d, caminho(Q, [(0, 1.742, .0700), (0, 1.716, .0770), (0, 1.692, .0850)], [.0095, .0130 * n, .0158 * n], .01), .012); d = smin(d, caminho(Q, [(0, 1.744, .0835), (0, 1.718, .0955 + .003 * (n - 1) * 4), (0, 1.694, .1065 + .012 * (n - 1))], [.0058, .0060 * n, .0074 * n], .006), .011); d = smin(d, ell(Q, (0, 1.6915, .1085 + .012 * (n - 1)), (.0086 * n, .0074 * n, .0080)), .005); d = smin(d, ell(Q, (.0112 * n, 1.6880, .0975), (.0058 * n, .0064, .0098)), .0055); d = smin(d, cone(Q, (0, 1.6845, .104), (0, 1.6795, .0945), .0030, .0034), .004)
    d = smax(d, -ell(Q, (.0060 * n, 1.6822, .1015), (.0034 * n, .0036, .0062)), .0022); d = smax(d, -cone(Q, (.0178 * n, 1.690, .099), (.0165 * n, 1.6825, .0985), .0010, .0010), .005)
    # lábios seguindo a linha da boca
    w = k['boca']; T = np.array([0, .18, .45, .75, 1.]) * w; ym, zm = linha_boca(T, k); L = k['labio']; d = smin(d, caminho(Q, [(T[i], ym[i], zm[i] - .0165) for i in range(5)], [.0150, .0150, .0145, .0140, .0120], .008), .020); u = [(T[i], ym[i] + a, zm[i] + b) for i, (a, b) in enumerate(((.0050, .0006), (.0060, .0008), (.0044, -.0004), (.0026, -.0014), (.0008, -.0030)))]; lo = [(T[i], ym[i] - a, zm[i] + b) for i, (a, b) in enumerate(((.0064, -.0008), (.0063, -.0008), (.0052, -.0014), (.0032, -.0022), (.0008, -.0034)))]
    d = smin(d, caminho(Q, u, [.0040 * L, .0042 * L, .0036 * L, .0027 * L, .0014], .003), .0050); d = smin(d, caminho(Q, lo, [.0052 * L, .0052 * L, .0046 * L, .0033 * L, .0014], .003), .0052)
    d = smax(d, -cone(Q, (0, 1.679, .0985), (0, 1.6700, .1005), .0012, .0020), .004); d = smax(d, -ell(Q, (0, 1.6425, .0935), (.0150, .0032, .0060)), .008) # filtro e sulco do queixo
    d = smin(d, ell(Q, (w + .004, linha_boca(np.array([w]), k)[0][0] - .001, linha_boca(np.array([w]), k)[1][0] - .003), (.0040, .0075, .0035)), .011) # comissura
    if k['sorriso'] > .01: d = smin(d, ell(Q, (.0470, 1.697, .058), (.0150, .0105, .0135)), .018) # o sorriso empurra a bochecha
    # sulco nasolabial e bolsas
    d = smax(d, -caminho(Q, [(.0165, 1.6935, .0945), (.0265, 1.680, .0905), (w * .55 + .0225, 1.6640 + k['sorriso'] * .7, .0830 - .22 * max(0, w - .026))], [.0008, .0014, .0010], .003), .0075 + .003 * vl)
    if vl: d = smin(d, ell(Q, (.0400, 1.6480, .054), (.0110, .0135, .0110)), .016); d = smin(d, ell(Q, (.0310, 1.7190, .0715), (.0120, .0042, .0060)), .009)
    # orelha
    o = k['orelha']; q = Q - A((.0765, 1.7180, -.012)); q = np.stack([q[:, 0] - .34 * np.maximum(-q[:, 2], 0) + .45 * np.maximum(-q[:, 1] - .006, 0), q[:, 1] + .22 * q[:, 2], q[:, 2]], 1); r = np.hypot(q[:, 1] / (.0300 * o), (q[:, 2] - .10 * np.minimum(q[:, 1], 0)) / ((.0180 + .16 * np.clip(q[:, 1], -.03, .012)) * o)); ear = np.maximum(np.abs(q[:, 0] - .0050) - .0030 - .0019 * g(r - .84, .15) + .0013 * g(r - .55, .20), (r - 1) * .017); d = smin(d, ell(Q, (.0700, 1.7160, -.004), (.0085, .0150, .0085)), .008); d = smin(d, ear, .0070); d = smax(d, -ell(Q, (.0815, 1.7150, -.0040), (.0060, .0068, .0052)), .004)
    # pescoço
    d = smin(d, cone(Q, (0, 1.400, -.006), (0, 1.672, -.030), k.get('pescoco', .0500), k.get('pescoco', .0500) * .96), .030); d = smin(d, cone(Q, (.010, 1.460, .030), (.058, 1.690, -.030), .0066, .0085), .013); d = smin(d, ell(Q, (0, 1.578, .024), (.0100, .0135, .0095)), .020) if vl else d
    if gd: d = smin(d, ell(Q, (0, 1.612, .048), (.046, .020, .040)), .020)
    # pálpebras: casca em volta do globo, com a abertura em amêndoa
    q = Q - A(c); ty = q[:, 1] - k['incl'] * (q[:, 0] / k['canto']); tx = np.clip(q[:, 0] / k['canto'], -1.25, 1.25); up = k['abre'][0] * (1 - np.abs(tx) ** 2.3 * np.where(tx < 0, 1., 1.)) + .0008 * tx * (tx < 0) ; dn = -k['abre'][1] * (1 - np.abs(tx) ** 2.0); R = np.linalg.norm(q, axis=1)
    lid = R - (e + .0021 + .0007 * g(ty - up - .0012, .0016) + .0005 * g(ty - dn + .0010, .0014)); lid = np.maximum(lid, -q[:, 2] - .002); d = smin(d, lid, .0052)
    d += .0011 * g(ty - up - .0052, .0011) * sm(q[:, 2], -.002, .006) * sm(-np.abs(tx), -1.25, -.8) # dobra da pálpebra
    fenda = np.maximum(np.maximum(ty - up, dn - ty), np.maximum(-q[:, 2] - .001, np.abs(q[:, 0]) - k['canto'])); d = smax(d, -fenda, .0009)
    d = smin(d, np.linalg.norm(q - A((-k['canto'] * .96, -.0004, e * .60)), axis=1) - .0021, .0015) # carúncula
    # boca: fenda entre os lábios e cavidade atrás deles
    yl, zl = linha_boca(X, k); f0 = np.sqrt(np.clip(1 - (X / w) ** 2, 0, 1)); fd = np.maximum(np.abs(y - yl) - k['folga'] * f0, np.maximum(X - w, .055 - z)); d = smax(d, -fd, .0016)
    cav = ell(Q, (0, 1.6605, .046), (max(.029, w * .80), .0190, .0400)); d = smax(d, -np.maximum(cav, z - zl + .0065), .003); return d

def cranio(P, k): return face(P, k)
def queixo(v, k): # quanto cada ponto acompanha a mandíbula (0 a 1)
    X = np.abs(v[:, 0]); yl, _ = linha_boca(X, k); out = sm(X, k['boca'] * .86, k['boca'] * 1.45); band = .0012 + .022 * out; w = sm(yl - v[:, 1], -band, band); arco = np.sqrt(np.clip(1 - (X / (1.12 * k['boca'])) ** 2, 0, 1)); w = w * (arco + (1 - arco) * sm(yl - v[:, 1], .002, .036)); return w * sm(v[:, 2], -.030, .030) * sm(v[:, 1] + .35 * np.clip(v[:, 2] - .01, 0, .05), 1.578, 1.612)

def pinta(v, n, k, tom):
    """Cor (linear) e rugosidade da pele, mais o relevo fino. tom: claro, escuro, sangue, olheira."""
    X = np.abs(v[:, 0]); y, z = v[:, 1], v[:, 2]; N = len(v); col = np.tile(A(tom['claro']), (N, 1)); ro = np.full(N, tom.get('rugoso', .52), np.float32); dp = np.zeros(N, np.float32)
    mix = lambda c, m: col.__setitem__(slice(None), col * (1 - np.clip(m, 0, 1)[:, None]) + A(c) * np.clip(m, 0, 1)[:, None]); m1 = vnoise(v, 60, 1) * .6 + vnoise(v, 170, 2) * .4; mix(tom['escuro'], sm(m1, .42, .78) * .6); frente = sm(z, .02, .06)
    dist = lambda a, r: g(np.sqrt((X - a[0]) ** 2 + (y - a[1]) ** 2 + (z - a[2]) ** 2), r)
    mix(tom['sangue'], (dist((0, 1.692, .110), .012) * .55 + dist((.045, 1.700, .066), .018) * .40 + dist((.082, 1.715, -.01), .02) * .45 + dist((0, 1.627, .09), .012) * .25) * tom.get('corado', 1)); mix(tom['sangue'], sm(vnoise(v, 420, 6), .62, .8) * .28)
    er = np.sqrt((X - k['ex']) ** 2 + ((y - k['ey'] + .003) * 1.2) ** 2); mix(tom['olheira'], g(er, k['olho'] * 1.55) * frente * tom.get('fundo', .7))
    q = np.stack([X - k['ex'], y - k['ey'], z - k['ez']], 1); R = np.linalg.norm(q, axis=1); borda = (R < k['olho'] + .0014) * (q[:, 2] > 0); mix((.30, .075, .06), borda * .8); ro = np.where(borda, .22, ro) # borda úmida
    yl, zl = linha_boca(X, k); w = k['boca']; f = np.sqrt(np.clip(1 - (X / (w * 1.02)) ** 2, 0, 1)); L = k['labio']; dy = y - yl; lab = np.where(dy > 0, sm(-dy, -.0098 * L * f - .0010, -.0076 * L * f), sm(dy, -.0128 * L * f - .0010, -.0100 * L * f)) * (X < w * 1.02) * (z > zl - .012) * (f > .05); mix(tom['labio'], lab * .85); ro = ro * (1 - lab) + tom.get('molhado', .36) * lab; dp -= .00022 * lab * g(vnoise(np.stack([v[:, 0] * 9, y * 1.2, z * 0], 1), 240, 3) - .5, .10)
    dentro = (z < zl - .0060) * (np.abs(dy) < .021) * (X < max(.030, w * .82)) * (z > .004) * (n[:, 2] * 0 + 1); cav = ell(np.stack([X, y, z], 1), (0, 1.6605, .046), (max(.029, w * .80), .0190, .0400)); den = dentro * (cav < .0012); mix((.055, .008, .007), den); ro = np.where(den > 0, .3, ro)
    # poros e rugas
    fora = 1 - np.clip(lab + den + borda, 0, 1); poro = vnoise(v, 900, 4); dp += (poro - .5) * .00016 * fora * tom.get('poros', 1); dp -= .00020 * g(vnoise(v, 300, 8) - .5, .06) * fora * tom.get('poros', 1); vl = tom.get('rugas', 0.)
    if vl:
        wob = .0022 * np.sin(v[:, 0] * 70 + 1) + .0012 * np.sin(v[:, 0] * 190); testa = np.zeros(N)
        for i, h0 in enumerate((1.7685, 1.7765, 1.785, 1.794, 1.802)): testa += g(y - h0 - wob * (1 + .2 * i) - X * .10, .00085) * (.7 + .5 * vnoise(v, 45, 20 + i))
        gal = np.zeros(N); a = np.arctan2(y - k['ey'], X - k['ex'] - .006); rr = np.hypot(X - k['ex'] - .006, y - k['ey'])
        for a0 in (-.55, -.28, -.02, .25, .5): gal += g((a - a0 - .1 * np.sin(rr * 300)) * rr, .0007) * sm(rr, .010, .014) * sm(-rr, -.032, -.018)
        bol = sum(g(y - k['ey'] + h + 14 * (X - k['ex']) ** 2 * -1, .0007) * g(X - k['ex'], .015) for h in (.0125, .0165, .0205)); gl = (g(X - .0052 - (y - 1.752) * .12, .0009) * g(y - 1.756, .009)); pes = sum(g(y - h - .004 * np.sin(v[:, 0] * 35) + .25 * X, .0010) for h in (1.598, 1.584, 1.569, 1.553)) * sm(z, -.01, .02) * (y < 1.606)
        lv = sum(g(X - a0 - .0003 * np.sin(y * 900), .0005) for a0 in (.004, .0085, .013, .0175)) * g(y - 1.6735, .0045) * frente; rug = np.clip(testa * frente * sm(X, .062, .045) + gal * frente + .8 * bol * frente + gl * frente + pes + .6 * lv, 0, 1.4); dp -= .00075 * vl * rug * fora; col *= 1 - (.42 * vl * np.clip(rug, 0, 1) * fora)[:, None]
    return col, ro, dp

def globo(k, lado, cor, veias=.5, pupila=.0021, iris=.0058, nu=160, nv=90):
    """Olho com íris de verdade: raios, anel escuro e veias. Fica solto da cabeça para o olhar seguir o jogador."""
    e = k['olho']; a = np.linspace(0, 2 * np.pi, nu, endpoint=False); t = np.linspace(0, np.pi, nv); T, AA = np.meshgrid(t, a, indexing='ij'); d = np.stack([np.sin(T) * np.cos(AA), np.sin(T) * np.sin(AA), np.cos(T)], -1).reshape(-1, 3).astype(np.float32); r = np.hypot(d[:, 0], d[:, 1]) * e; r = np.where(d[:, 2] > 0, r, 9); R = e + .0009 * sm(-r, -iris * 1.1, -iris * .3); v = d * R[:, None]
    F = [(i * nu + j, (i + 1) * nu + j, (i + 1) * nu + (j + 1) % nu, i * nu + (j + 1) % nu) for i in range(nv - 1) for j in range(nu)]; ang = np.arctan2(d[:, 1], d[:, 0]); N = len(v); col = np.tile(A((.46, .42, .375)), (N, 1)); mix = lambda c, m: col.__setitem__(slice(None), col * (1 - m[:, None]) + A(c) * m[:, None]); dv = np.abs(vnoise(np.stack([np.cos(ang) * 4, np.sin(ang) * 4, r * 260], 1).astype(np.float32), 1.6, 3 + lado) - .5); mix((.42, .035, .022), veias * g(dv, .035) * sm(r, iris * 1.05, e * .95) * (r < 5)); mix((.45, .16, .12), veias * .6 * sm(r, e * .7, e) * (r < 5))
    raio = vnoise(np.stack([np.cos(ang) * 9, np.sin(ang) * 9, r * 90], 1).astype(np.float32), 2.2, 9); c0, c1 = A(cor[0]), A(cor[1]); ic = c0 * (1 - raio[:, None]) + c1 * raio[:, None]; ic = ic * (.55 + .7 * sm(r, pupila, iris * .75))[:, None]; m = sm(-r, -iris, -iris * .93); col = col * (1 - m[:, None]) + ic * m[:, None]; mix((.012, .012, .014), g(r - iris * .97, iris * .085) * .85); mix((.002, .002, .002), sm(-r, -pupila * 1.08, -pupila)); return v + A((lado * k['ex'], k['ey'], k['ez'])), F, col, np.full(N, .07, np.float32)

def dentes(k, cor=(.52, .43, .29), n=7, larg=None, alto=1., irreg=.3):
    """Duas arcadas, dente a dente. Devolve (v, f, cor, rugosidade, arcada) com arcada 0 em cima e 1 embaixo."""
    V, F, C, B = [], [], [], []; b = 0; w = larg or max(.0245, k['boca'] * .74); rs = np.random.RandomState(5)
    for arc in (0, 1):
        t = 0.
        for i in range(n):
            lw = ((.0084, .0066, .0076, .0068, .0066, .0090, .0090) if arc == 0 else (.0054, .0058, .0066, .0068, .0068, .0096, .0096))[i] * w / .0245; xm = t + lw / 2; t += lw * .97
            for s in (-1, 1):
                a = xm / w * .92; cx = w * np.sin(min(a, 1.45)); cz = .0800 - (.0 if arc == 0 else .0022) - .0400 * (1 - np.cos(min(a, 1.45))); yaw = min(a, 1.45) * .95; h = (.0098, .0086, .0102, .0082, .0076, .0070, .0068)[i] * alto * (1 if arc == 0 else .86) * (1 + irreg * .18 * (rs.rand() - .5)); dy = irreg * .0012 * (rs.rand() - .5); th = .0034 if i < 3 else .0062
                yc = 1.6612 + k['sorriso'] * min(1, xm / k['boca']) ** 2.2 * .75; y0 = yc + (h / 2 - .0012 if arc == 0 else -h / 2 - .0006) + dy; ro = irreg * .10 * (rs.rand() - .5); m = 5; u = np.linspace(-1, 1, m)
                q = np.array([(p, q_, r_) for p in u for q_ in u for r_ in u if max(abs(p), abs(q_), abs(r_)) == 1.]); nrm = q / (np.abs(q) ** 5).sum(1, keepdims=True) ** (1 / 5); q = nrm * A((lw * .49, h / 2, th / 2)); q[:, 0] *= 1 - .14 * np.clip((q[:, 1] * (1 if arc == 0 else -1)) / (h / 2), -1, 1); from scipy.spatial import ConvexHull; hu = ConvexHull(q); fc = hu.simplices.copy(); nn = np.cross(q[fc[:, 1]] - q[fc[:, 0]], q[fc[:, 2]] - q[fc[:, 0]]); fl = (nn * q[fc].mean(1)).sum(1) < 0; fc[fl] = fc[fl][:, ::-1]
                cr, sr = np.cos(ro), np.sin(ro); q = np.stack([q[:, 0] * cr - q[:, 1] * sr, q[:, 0] * sr + q[:, 1] * cr, q[:, 2]], 1); cy, sy = np.cos(yaw), np.sin(yaw); gum = np.clip(q[:, 1] * (1 if arc == 0 else -1) / (h / 2), -1, 1); q = np.stack([q[:, 0] * cy + q[:, 2] * sy, q[:, 1], -q[:, 0] * sy + q[:, 2] * cy], 1) + A((cx, y0, cz)); c = np.tile(A(cor) * (.82 + .3 * rs.rand()), (len(q), 1)); mg = sm(gum, .25, 1.)[:, None]; c = c * (1 - mg * .7) + A((.16, .07, .03)) * mg * .7
                if s < 0: q[:, 0] *= -1; fc = fc[:, ::-1]
                V.append(q); F.append(fc + b); C.append(c); B.append(np.full(len(q), arc)); b += len(q)
        # gengiva
        m, r = 26, 8; a = np.linspace(-1.4, 1.4, m); pa = np.linspace(0, 2 * np.pi, r, endpoint=False); yc = 1.6612 + k['sorriso'] * np.clip(w * np.abs(np.sin(a)) / k['boca'], 0, 1) ** 2.2 * .75 + (.0105 if arc == 0 else -.0100) * alto; cen = np.stack([w * np.sin(a) * .98, yc, .0785 - .0022 * arc - .0400 * (1 - np.cos(a))], 1); out = np.stack([np.sin(a), a * 0, np.cos(a)], 1); q = (cen[:, None] + out[:, None] * (np.cos(pa) * .0040)[None, :, None] + A((0, 1, 0)) * (np.sin(pa) * .0052)[None, :, None]).reshape(-1, 3)
        V.append(q); F.append(np.array([t for i in range(m - 1) for j in range(r) for t in ((i * r + j, i * r + (j + 1) % r, (i + 1) * r + j), (i * r + (j + 1) % r, (i + 1) * r + (j + 1) % r, (i + 1) * r + j))]) + b); C.append(np.tile(A((.17, .035, .03)), (len(q), 1))); B.append(np.full(len(q), arc)); b += len(q)
    # língua
    P = lambda p: ell(p, (0, 1.6485, .046), (.0185, .0072, .0300)); v, fc = malha(P, (-.024, 1.636, .010), (.024, 1.660, .082), .0014); V.append(v); F.append(fc + b); C.append(np.tile(A((.20, .05, .042)), (len(v), 1)) * (.8 + .4 * vnoise(v, 500, 2))[:, None]); B.append(np.full(len(v), 1)); v = np.concatenate(V).astype(np.float32); return v, np.concatenate(F), np.concatenate(C), np.full(len(v), .24, np.float32), np.concatenate(B)

def cabeca(k, tom, h=.0011, f=None, topo=1.862, base=1.50):
    f = f or (lambda P: face(P, k)); v, fc = malha(f, (-.108, base, -.125), (.108, topo, .130), h); n = normals(f, v); c, r, dp = pinta(v, n, k, tom); return v + n * dp[:, None], fc, c, r

# ---------- Blender
def fora(v, f):
    """Deixa as faces de cada pedaço solto viradas para fora. Avesso, o pedaço assa escuro e faz sombra em si mesmo no jogo."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    f = np.asarray(f, np.int32); f = np.concatenate([f[:, :3], f[:, [0, 2, 3]]]) if f.shape[1] == 4 else f.copy(); n, r = connected_components(coo_matrix((np.ones(len(f) * 2), (np.r_[f[:, 0], f[:, 1]], np.r_[f[:, 1], f[:, 2]])), shape=(len(v),) * 2), directed=False); r = r[f[:, 0]]; k = np.bincount(r, minlength=n); c = np.stack([np.bincount(r, v[f].mean(1)[:, i], n) for i in range(3)], 1) / np.maximum(k, 1)[:, None]; q = v[f] - c[r][:, None]
    vol = np.bincount(r, (q[:, 0] * np.cross(q[:, 1], q[:, 2])).sum(1), n); m = vol[r] < 0; f[m] = f[m][:, ::-1]; return f
def poe(nome, v, f, col=None, ro=None): # espaço do jogo -> Blender
    v = np.asarray(v, np.float32); f = fora(v.astype(np.float64), f); w = np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1); me = bpy.data.meshes.new(nome)
    me.vertices.add(len(w)); me.vertices.foreach_set('co', w.ravel()); me.loops.add(len(f) * 3); me.loops.foreach_set('vertex_index', f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(len(f), dtype=np.int32) * 3); me.update(calc_edges=True)
    if col is not None: at = me.color_attributes.new('Pele', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.concatenate([col, ro[:, None]], 1).astype(np.float32).ravel())
    o = bpy.data.objects.new(nome, me); bpy.context.scene.collection.objects.link(o); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.materials.append(material()); return o
def material():
    m = bpy.data.materials.get('Vertice')
    if m: return m
    m = bpy.data.materials.new('Vertice'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = next(q for q in N if q.type == 'BSDF_PRINCIPLED'); a = N.new('ShaderNodeAttribute'); a.attribute_name = 'Pele'; L.new(a.outputs['Color'], b.inputs['Base Color']); L.new(a.outputs['Alpha'], b.inputs['Roughness']); return m
def gpu():
    S = bpy.context.scene; S.render.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX', 'CUDA'):
        try: p.compute_device_type = t; p.get_devices(); [setattr(d, 'use', d.type == t) for d in p.devices]; S.cycles.device = 'GPU'; return t
        except Exception as e: print('gpu', t, e)
def retrato(arq, vistas, alvo, tam, res=640, amostras=32, luz=1.):
    """vistas: [(x, y, z)] no espaço do jogo, direção de onde a câmera olha. Uma luz dura de lanterna e um contorno frio."""
    from PIL import Image; S = bpy.context.scene; S.cycles.samples = amostras; S.cycles.use_denoising = True; S.render.resolution_x = S.render.resolution_y = res; S.view_settings.view_transform = 'AgX'; W = S.world or bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True; bg = next(n for n in W.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.05, .06, .07, 1); bg.inputs[1].default_value = .6; B = lambda p: Vector((p[0], -p[2], p[1])); C = B(alvo); fs = []; cd = bpy.data.cameras.new('c'); cd.lens = 70; cd.clip_start = .01; cam = bpy.data.objects.new('c', cd); S.collection.objects.link(cam); S.camera = cam; ls = []
    for e, sz, dr in ((26, .10, (.35, .45, 1)), (9, .5, (-1, .4, .1)), (7, .3, (.6, .8, -1))): l = bpy.data.lights.new('k', 'AREA'); l.size = sz * tam * 2; l.energy = e * luz * tam * tam * 1.6; q = bpy.data.objects.new('k', l); S.collection.objects.link(q); q.location = C + B(dr).normalized() * tam * 2.4; q.rotation_euler = (C - q.location).to_track_quat('-Z', 'Y').to_euler(); ls.append(q)
    for i, d in enumerate(vistas): cam.location = C + B(d).normalized() * tam * 2.15; cam.rotation_euler = (C - cam.location).to_track_quat('-Z', 'Y').to_euler(); S.render.filepath = f'{OUT}/_{i}.png'; bpy.ops.render.render(write_still=True); fs.append(Image.open(S.render.filepath).convert('RGB'))
    sh = Image.new('RGB', (res * len(fs), res)); [sh.paste(q, (i * res, 0)) for i, q in enumerate(fs)]; sh.save(arq, quality=92); [bpy.data.objects.remove(q) for q in ls + [cam]]

TONS = dict(
    presenca=dict(claro=(.44, .37, .335), escuro=(.31, .25, .24), sangue=(.36, .17, .16), olheira=(.12, .065, .085), labio=(.25, .085, .085), corado=.45, fundo=.85, rugoso=.44, poros=.8),
    zelador=dict(claro=(.50, .325, .245), escuro=(.42, .235, .17), sangue=(.50, .17, .12), olheira=(.30, .15, .13), labio=(.36, .15, .12), corado=.9, fundo=.55, rugoso=.47, poros=.35, rugas=.8),
    glutao=dict(claro=(.31, .285, .235), escuro=(.19, .175, .145), sangue=(.32, .13, .10), olheira=(.13, .075, .075), labio=(.27, .08, .065), corado=.8, fundo=.6, rugoso=.42, poros=1.2))
# No jogo, a lanterna fica a um palmo do rosto: a pele precisa ser mais escura do que seria num retrato.
for _n, _e in (('presenca', .62), ('zelador', .74), ('glutao', .56)): TONS[_n].update({a: tuple(x * _e for x in TONS[_n][a]) for a in ('claro', 'escuro', 'sangue', 'olheira', 'labio')})
OLHOS = dict(presenca=((.055, .075, .085), (.20, .25, .27)), zelador=((.05, .12, .20), (.22, .40, .52)), glutao=((.05, .028, .012), (.17, .095, .035)))
if __name__ == '__main__':
    import time; t = time.time(); reset(); print('gpu', gpu()); nome = os.environ['QUEM']; k = dict(presenca=PRESENCA, zelador=ZELADOR, glutao=GLUTAO)[nome]
    v, f, c, r = cabeca(k, TONS[nome], h=float(os.environ.get('H', .0014))); print('cabeça', len(v), round(time.time() - t, 1)); poe('Cabeca', v, f, c, r)
    for s in (-1, 1): poe('Olho', *globo(k, s, OLHOS[nome], veias=.35 if nome == 'zelador' else .6))
    v, f, c, r, _ = dentes(k); poe('Dentes', v, f, c, r); retrato(f'{OUT}/rosto-{nome}.jpg', [(0, 0, 1), (.7, .05, 1), (1, 0, .05)], (0, 1.70, .0), .26); print('fim', round(time.time() - t, 1))
