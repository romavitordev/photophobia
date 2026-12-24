// Conjuntos em primeira pessoa: mãos + pistola e mãos + DSLR (modelados em tools/blender).
import * as THREE from 'three';
export function rigView(gltf) {
  const g = new THREE.Group(); g.add(gltf); g.part = (n) => gltf.getObjectByName(n); g.mats = new Set();
  gltf.traverse((o) => { if (!o.isMesh) return; o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; if (o.material.normalMap) for (const k of ['map', 'normalMap', 'roughnessMap']) if (o.material[k]) o.material[k].anisotropy = 8; g.mats.add(o.material); });
  // A luz da lanterna nasce a centímetros das mãos: compensa a exposição sem perder brilho nem relevo.
  g.light = { value: 1 }; g.fill = { value: .3 }; for (const m of g.mats) m.onBeforeCompile = (s) => { s.uniforms.uView = g.light; s.uniforms.uFill = g.fill; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uView, uFill;').replace('#include <opaque_fragment>', 'outgoingLight = (outgoingLight - totalEmissiveRadiance) * uView + totalEmissiveRadiance + diffuseColor.rgb * vec3(1., .9, .76) * uFill * (.35 + .65 * clamp(normal.y * .6 + normal.z * .5 + normal.x * .25, 0., 1.)) * (1. - .55 * roughnessFactor * metalnessFactor);\n#include <opaque_fragment>'); };
  g.visible = false; return g;
}
