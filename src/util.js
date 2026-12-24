import * as THREE from 'three';
export const LAYER = { WORLD: 0, GHOST: 2, PHOTO: 3, EYE: 4 }; // GHOST: só no visor · PHOTO: só na foto revelada · EYE: a olho nu, some na foto
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Raio contra caixas (paredes/móveis). Devolve a distância do primeiro impacto.
export function rayBoxes(boxes, o, d, max = 60, onlyOpaque = false) {
  let best = max;
  for (const b of boxes) {
    if (b.off || (onlyOpaque && b.low)) continue;
    let t0 = 0, t1 = best;
    for (const [p, v, lo, hi] of [[o.x, d.x, b.x0, b.x1], [o.y, d.y, b.y0, b.y1], [o.z, d.z, b.z0, b.z1]]) {
      if (Math.abs(v) < 1e-7) { if (p < lo || p > hi) { t0 = 1; t1 = 0; break; } continue; }
      let a = (lo - p) / v, c = (hi - p) / v; if (a > c) [a, c] = [c, a];
      t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) break;
    }
    if (t0 <= t1 && t0 > 0 && t0 < best) best = t0;
  }
  return best;
}
export function pushOut(boxes, p, r) {
  for (let k = 0; k < 2; k++) for (const b of boxes) {
    if (b.off || b.y1 < 0.3 || b.y0 > 1.7) continue;
    const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1);
    const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-9) { const d = Math.sqrt(d2); p.x = cx + (dx / d) * r; p.z = cz + (dz / d) * r; }
    else {
      const e = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z], i = e.indexOf(Math.min(...e));
      if (i === 0) p.x = b.x0 - r; else if (i === 1) p.x = b.x1 + r; else if (i === 2) p.z = b.z0 - r; else p.z = b.z1 + r;
    }
  }
}
export const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
