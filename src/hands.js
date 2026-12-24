// Mãos enluvadas empunhando a pistola, no mesmo processo de escultura da presença.
import * as THREE from 'three';
import { nets, seg, un } from './body.js';
const path = (x, y, z, pts, r, r2 = r) => { let d = 9; for (let i = 0; i < pts.length - 1; i++) { const a = i / (pts.length - 1), b = (i + 1) / (pts.length - 1); d = un(d, seg(x, y, z, pts[i], pts[i + 1], r + (r2 - r) * a, r + (r2 - r) * b), .004); } return d; };
const glove = (x, y, z) => {
  let R = path(x, y, z, [[.014, -.03, .044], [.012, .022, .046]], .021, .02); R = un(R, seg(x, y, z, [.018, -.025, .055], [.036, -.062, .13], .025, .027), .025);
  for (const [i, q] of [.006, -.014, -.033].entries()) R = un(R, path(x, y, z, [[.026, q, .034], [.0265, q, -.006], [.012, q - .001, -.026], [-.016, q - .001, -.022]], .0105 - i * .0006, .0085), .006);
  R = un(R, path(x, y, z, [[.024, .024, .034], [.0235, .029, -.012], [.014, .028, -.045], [.001, .027, -.05]], .01, .0078), .006); R = un(R, path(x, y, z, [[.004, .03, .05], [-.018, .04, .028], [-.0225, .042, -.008]], .012, .0092), .008);
  let L = path(x, y, z, [[-.034, -.032, .024], [-.032, .014, .026]], .02, .018); L = un(L, seg(x, y, z, [-.038, -.03, .04], [-.07, -.082, .13], .024, .027), .025);
  for (const [i, q] of [.008, -.012, -.031, -.049].entries()) L = un(L, path(x, y, z, [[-.036, q, .012], [-.032, q - .002, -.026], [-.006, q - .003, -.044], [.024, q - .002, -.037], [.038, q, -.014]], .0106 - i * .0006, .0085), .006);
  L = un(L, path(x, y, z, [[-.032, .018, .034], [-.031, .031, .002], [-.0265, .036, -.034]], .0115, .009), .008); return un(R, L, .002) + .0006 * Math.sin(x * 420 + y * 300) * Math.sin(z * 380);
};
const sleeve = (x, y, z) => { const w = .0035 * Math.sin(z * 120 + y * 60 + Math.sin(x * 90) * 1.4) + .002 * Math.sin(z * 260 + x * 80); return Math.min(seg(x, y, z, [.036, -.062, .128], [.12, -.21, .42], .036, .052), seg(x, y, z, [-.07, -.082, .128], [-.2, -.25, .42], .036, .052)) + w; };
export function buildHands(normalA, normalB) {
  const mk = (f, lo, hi, h, m) => { const n = nets(f, lo, hi, h), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(n.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n.N, 3)); const uv = []; for (let i = 0; i < n.P.length; i += 3) uv.push(n.P[i] * 5 + n.P[i + 1] * 2, n.P[i + 2] * 5); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(n.I); return new THREE.Mesh(g, m); };
  return [mk(glove, [-.105, -.12, -.066], [.07, .07, .17], .0028, new THREE.MeshLambertMaterial({ color: 0x2b2420, normalMap: normalA })), mk(sleeve, [-.26, -.31, .08], [.18, .02, .44], .0065, new THREE.MeshLambertMaterial({ color: 0x272c33, normalMap: normalB }))];
}
