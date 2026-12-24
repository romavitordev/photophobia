"""Escultura por campo de distância em numpy. Pontos P: (N,3)."""
import numpy as np
from skimage.measure import marching_cubes
A = lambda v: np.asarray(v, np.float32)
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
def smax(a, b, k): return -smin(-a, -b, k)
def cone(P, a, b, r1, r2): a, b = A(a), A(b); d = b - a; q = P - a; t = np.clip(q @ d / (d @ d), 0, 1); return np.linalg.norm(q - t[:, None] * d, axis=1) - (r1 + (r2 - r1) * t)
def ell(P, c, r, R=None):
    q = P - A(c); q = q @ A(R) if R is not None else q; r = A(r); k = np.linalg.norm(q / r, axis=1); g = np.linalg.norm(q / (r * r), axis=1); return k * (k - 1) / np.maximum(g, 1e-6)
def rbox(P, c, h, r): q = np.abs(P - A(c)) - A(h) + r; return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
def cylz(P, c, r, h, ax=1, rd=.001): q = P - A(c); o = [i for i in range(3) if i != ax]; d = np.stack([np.hypot(q[:, o[0]], q[:, o[1]]) - r + rd, np.abs(q[:, ax]) - h + rd], 1); return np.linalg.norm(np.maximum(d, 0), axis=1) + np.minimum(d.max(1), 0) - rd
def mesh(f, lo, hi, h):
    lo, hi = A(lo), A(hi); n = np.ceil((hi - lo) / h).astype(int) + 1; ax = [lo[i] + np.arange(n[i], dtype=np.float32) * h for i in range(3)]; V = np.empty(n, np.float32); st = 24
    for i in range(0, n[0], st): g = np.stack(np.meshgrid(ax[0][i:i + st], ax[1], ax[2], indexing='ij'), -1); V[i:i + st] = f(g.reshape(-1, 3)).reshape(g.shape[:3])
    v, fc, nr, _ = marching_cubes(V, 0, spacing=(h,) * 3); return (v + lo).astype(np.float32), fc[:, ::-1], None
def normals(f, v, e=.0004):
    n = np.stack([f(v + A(d) * e) - f(v - A(d) * e) for d in np.eye(3)], 1); return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def vnoise(P, s, seed=0):
    Q = P * s + seed * 17.3; i = np.floor(Q).astype(np.int64); f = Q - i; f = f * f * (3 - 2 * f); o = 0
    for c in range(8): d = np.array([c & 1, c >> 1 & 1, c >> 2 & 1]); j = i + d; H = (j[:, 0] * 73856093 ^ j[:, 1] * 19349663 ^ j[:, 2] * 83492791 ^ seed * 7919) & 0xffff; H = ((H * 40503 + 12345) & 0xffff) / 65535.; o = o + H * np.prod(np.where(d, f, 1 - f), 1)
    return o
