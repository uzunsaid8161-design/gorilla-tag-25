// Grubenwächter in Teile zerlegt: Beine mit Hüfte und Knie, Arme schwingen gegenläufig
import * as THREE from 'three';

export function rigWarden(model) {
  const meshes = []; model.updateMatrixWorld(true); model.traverse(o => o.isMesh && meshes.push(o));
  const rig = new THREE.Group(), joint = (parent, x, y, px = 0, py = 0) => { const g = new THREE.Group(); g.position.set(x - px, y - py, 0); g.userData.at = [x, y]; parent.add(g); return g; };
  const body = joint(rig, 0, 0);
  const legs = [-1, 1].map(s => { const hip = joint(rig, s * 0.33, 0.98); return { hip, knee: joint(hip, s * 0.33, 0.5, s * 0.33, 0.98) }; });
  const arms = [-1, 1].map(s => joint(rig, s * 0.7, 2.25));
  const targets = [body, legs[0].hip, legs[0].knee, legs[1].hip, legs[1].knee, ...arms];
  for (const mesh of meshes) {
    const geo = (mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()).applyMatrix4(mesh.matrixWorld);
    const p = geo.attributes.position, lists = targets.map(() => []);
    for (let i = 0; i < p.count; i += 3) {
      const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, side = x < 0 ? 0 : 1;
      const k = Math.abs(x) > 0.68 && y < 2.4 ? 5 + side : y < 0.98 ? 1 + side * 2 + (y < 0.5 ? 1 : 0) : 0;
      lists[k].push(i, i + 1, i + 2);
    }
    targets.forEach((t, k) => {
      if (!lists[k].length) return;
      const part = new THREE.BufferGeometry();
      for (const [name, a] of Object.entries(geo.attributes)) {
        const out = new a.array.constructor(lists[k].length * a.itemSize);
        lists[k].forEach((v, n) => out.set(a.array.subarray(v * a.itemSize, (v + 1) * a.itemSize), n * a.itemSize));
        part.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize, a.normalized));
      }
      part.translate(-t.userData.at[0], -t.userData.at[1], 0);
      const m = new THREE.Mesh(part, mesh.material); m.castShadow = true; t.add(m);
    });
  }
  let phase = 0;
  rig.walk = dist => {                       // Schritte passen zur gelaufenen Strecke, kein Rutschen
    phase += Math.min(dist, 0.3) * 3.4;
    legs.forEach((l, i) => { const a = phase + i * Math.PI; l.hip.rotation.x = -Math.sin(a) * 0.55; l.knee.rotation.x = Math.max(0, Math.cos(a)) * 0.8; });
    arms.forEach((a, i) => a.rotation.x = Math.sin(phase + i * Math.PI) * 0.35);
    rig.position.y = Math.abs(Math.cos(phase)) * 0.07;
    rig.rotation.z = Math.sin(phase) * 0.025;
  };
  return rig;
}
