// Als Monster: Arme abreißen und Körper halbieren
import * as THREE from 'three';
import { height } from './world.js';

const CUT = -0.34;   // Schnitthöhe im Körper (Bauch)
const flesh = new THREE.MeshStandardMaterial({ color: 0x8a0a12, roughness: 0.2, emissive: 0x250000 });
const gutMat = new THREE.MeshStandardMaterial({ color: 0xc25a66, roughness: 0.2, emissive: 0x240406 });
const boneMat = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.4 });
const ball = new THREE.SphereGeometry(1, 12, 8), rod = new THREE.CylinderGeometry(1, 1, 1, 8), loop = new THREE.TorusGeometry(1, 0.3, 6, 12, 4.5);

function add(parent, geo, mat, x, y, z, sx, sy = sx, sz = sx) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); parent.add(m); return m;
}
// offene Wunde: Fleisch, Knochenstumpf, Gedärm
function wound(parent, y, down, r, guts) {
  add(parent, ball, flesh, 0, y, 0.04, r, 0.035, r * 0.8);
  add(parent, rod, boneMat, 0, y + down * 0.06, 0.1, 0.025, 0.14, 0.025);
  for (let i = 0; i < guts; i++) add(parent, loop, gutMat, Math.sin(i * 2.3) * 0.07, y + down * (0.04 + i * 0.035), Math.cos(i * 1.7) * 0.05, 0.05).rotation.set(i, i * 2, i * 0.7);
}
// Körper an der Schnitthöhe in zwei Netze trennen
function half(body, top) {
  const group = new THREE.Group(), v = new THREE.Vector3();
  for (const mesh of body.children) {
    if (!mesh.isMesh || mesh.isInstancedMesh) continue;
    mesh.updateMatrix();
    const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    geo.applyMatrix4(mesh.matrix);
    const p = geo.attributes.position, keep = [];
    for (let i = 0; i < p.count; i += 3) {
      const y = (v.fromBufferAttribute(p, i).y + p.getY(i + 1) + p.getY(i + 2)) / 3;
      if ((y >= CUT) === top) keep.push(i, i + 1, i + 2);
    }
    if (!keep.length) continue;
    const part = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(geo.attributes)) {
      const out = new a.array.constructor(keep.length * a.itemSize);
      keep.forEach((k, n) => out.set(a.array.subarray(k * a.itemSize, (k + 1) * a.itemSize), n * a.itemSize));
      part.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize, a.normalized));
    }
    const m = new THREE.Mesh(part, mesh.material); m.userData.own = true; group.add(m);
    geo.dispose();
  }
  return group;
}

export function createDismember(scene, gore) {
  let pieces = [];
  // Ansatzpunkt für eine Fontäne: folgt dem Teil, auch wenn es sich dreht
  const spout = (parent, x, y, z, rz) => { const s = new THREE.Object3D(); s.position.set(x, y, z); s.rotation.z = rz; parent.add(s); return s; };
  function piece(obj, v, spin, floor) {
    scene.add(obj);
    const p = { obj, v, spin, floor, life: 20, holder: -1, rest: false };
    pieces.push(p);
    while (pieces.length > 14) remove(pieces.shift());
    return p;
  }
  function remove(p) { p.obj.traverse(o => o.userData.own && o.geometry.dispose()); p.obj.removeFromParent(); }

  function arm(n, i, holder) {
    const meshes = [...n.g.arms[i], n.g.hands[i]], shoulder = n.g.arms[i][3].position, obj = new THREE.Group();
    obj.position.copy(shoulder);
    for (const m of meshes) { const c = m.clone(); c.position.sub(shoulder); obj.add(c); m.visible = false; }
    add(obj, ball, flesh, 0, 0, 0, 0.09 * n.size);
    add(obj, rod, boneMat, 0, 0.07, 0, 0.022, 0.12, 0.022);
    const s = i ? 1 : -1;
    piece(obj, new THREE.Vector3(s, 2, 0), 5 * s, 0.1).holder = holder;
    gore.burst(shoulder, 0.5);
    gore.fountain(spout(n.g.body, s * 0.27, -0.21, 0.04, -s * Math.PI / 2));
    gore.fountain(spout(obj, 0, 0, 0, 0));
  }

  function halve(n) {
    n.g.body.updateMatrixWorld(true);
    const centre = n.g.body.localToWorld(new THREE.Vector3(0, CUT, 0));
    for (const top of [true, false]) {
      const obj = new THREE.Group(), inner = half(n.g.body, top);
      obj.position.copy(centre); obj.quaternion.copy(n.g.body.quaternion);
      inner.scale.copy(n.g.body.scale); inner.position.y = -CUT * n.g.body.scale.y; obj.add(inner);
      wound(inner, CUT, top ? -1 : 1, 0.17, top ? 7 : 4);
      if (top) {                                     // Kopf und Arme bleiben oben dran
        obj.updateMatrixWorld(true);
        for (const m of [n.g.head, ...n.g.arms.flat(), ...n.g.hands]) if (m.visible) obj.attach(m.clone());
      }
      const side = new THREE.Vector3(top ? 1.3 : -1.3, top ? 3.5 : 1.2, 0).applyQuaternion(n.g.body.quaternion);
      piece(obj, side, top ? -3 : 2, top ? 0.25 : 0.2);
      gore.fountain(spout(inner, 0, CUT, 0.04, top ? Math.PI : 0));
    }
    gore.burst(centre, 1.8);
  }

  function update(dt, hands) {
    pieces = pieces.filter(p => {
      const o = p.obj;
      if (p.holder >= 0 && hands[p.holder].grip) { o.position.copy(hands[p.holder].p); return true; }
      p.holder = -1;
      if ((p.life -= dt) <= 0) { remove(p); return false; }
      if (p.rest) return true;
      p.v.y -= 9.81 * dt; o.position.addScaledVector(p.v, dt); o.rotateZ(p.spin * dt);
      const floor = height(o.position.x, o.position.z) + p.floor;
      if (o.position.y < floor) { o.position.y = floor; p.rest = true; gore.burst(o.position, 0.15); }
      return true;
    });
  }
  function clear() { pieces.forEach(remove); pieces = []; }
  return { arm, halve, update, clear };
}
