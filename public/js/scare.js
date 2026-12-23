// Jumpscare: der Kopf des Monsters schießt direkt vor die Kamera (auch in VR)
import * as THREE from 'three';
import { scream } from './audio.js';

let face = null, age = 0;
export function jumpscare(camera, head) {
  if (face) return;
  face = new THREE.Group(); age = 0;
  const copy = head.clone(); copy.visible = true; copy.position.set(0, 0, 0); copy.rotation.set(0, Math.PI, 0); copy.scale.setScalar(1);
  const light = new THREE.PointLight(0xff2010, 4, 3); light.position.set(0, -0.3, 0.45);
  face.add(copy, light); camera.add(face); scream(); setTimeout(scream, 350);
  document.body.classList.add('scare'); setTimeout(() => document.body.classList.remove('scare'), 1400);
}
export function updateScare(dt) {
  if (!face) return;
  age += dt;
  const k = Math.min(1, age / 0.12), shake = 0.035;          // blitzschnell heran, dann zittern
  face.children[1].intensity = Math.random() * 9;
  face.position.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, -2.5 + k * 1.95 + Math.abs(Math.sin(age * 11)) * 0.12);   // schnappt mehrmals zu
  face.rotation.z = (Math.random() - 0.5) * 0.25;
  face.scale.setScalar(1 + k * 0.5);
  if (age > 1.4) { face.removeFromParent(); face = null; }
}

// Körperteile im Comic-Stil: Gehirn, Augen, Knochen (Größe 1 = etwa eine Faust)
const flat = color => new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false, fog: false, toneMapped: false });
export function makeGib(kind, order = 0) {
  const g = new THREE.Group(), own = color => { const m = flat(color); if (!order) { m.transparent = false; m.depthTest = true; } return m; };
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.renderOrder = order; g.add(m); return m; };
  if (kind === 'brain') {                               // zwei Hälften mit Windungen
    const pink = own(0xe8889a), dark = own(0xa84a62);
    for (const side of [-1, 1]) {
      add(new THREE.SphereGeometry(0.045, 14, 10), pink, side * 0.028).scale.set(0.75, 0.85, 1.15);
      for (let i = 0; i < 5; i++) {
        const fold = add(new THREE.TorusGeometry(0.016 + (i % 2) * 0.006, 0.0045, 6, 14, 4.4), dark, side * 0.055, Math.sin(i * 2.1) * 0.022, -0.036 + i * 0.018);
        fold.rotation.set(i * 0.7, Math.PI / 2, i * 1.9);
      }
      for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(0.014, 0.004, 6, 12, 4), dark, side * 0.025, 0.037, -0.035 + i * 0.023).rotation.set(Math.PI / 2, 0, i * 2);
    }
  } else if (kind === 'eye') {
    add(new THREE.SphereGeometry(0.028, 12, 10), own(0xf2eee4));
    add(new THREE.SphereGeometry(0.012, 10, 8), own(0x2a5a30), 0, 0, 0.022);
    add(new THREE.CylinderGeometry(0.005, 0.003, 0.06), own(0x8a0008), 0, 0, -0.05).rotation.x = Math.PI / 2;
  } else {                                              // Knochen
    const bone = own(0xe8dcc0);
    add(new THREE.CylinderGeometry(0.01, 0.01, 0.09, 8), bone);
    for (const y of [-0.045, 0.045]) for (const x of [-0.01, 0.01]) add(new THREE.SphereGeometry(0.014, 8, 6), bone, x, y);
  }
  return g;
}

// Kopf ab: rote Fontäne, Tropfen und rotes Bild (die Kamera dreht sich nicht, damit in VR niemandem schlecht wird)
let blood = null;
const dropGeo = new THREE.SphereGeometry(1, 8, 6);
const red = color => new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false, fog: false, toneMapped: false });
export function headRip(camera) {
  if (blood) return;
  const group = new THREE.Group(), veil = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), red(0x6a0005));
  veil.material.side = THREE.BackSide; veil.material.opacity = 0; veil.renderOrder = 999;
  const mats = [red(0xc4000c), red(0x8a0008)];
  const drops = Array.from({ length: 220 }, (_, i) => {
    const m = new THREE.Mesh(dropGeo, mats[i % 2]); m.renderOrder = 1000; m.visible = false; group.add(m);
    // Start unten am Hals, spritzt in Schüben nach oben
    return { m, start: Math.random() * 1.1, size: 0.006 + Math.random() ** 3 * 0.022, p: new THREE.Vector3((Math.random() - 0.5) * 0.12, -0.42, -0.7),
      v: new THREE.Vector3((Math.random() - 0.5) * 0.9, 0.7 + Math.random() * 1.1, (Math.random() - 0.5) * 0.3) };
  });
  const gibs = ['brain', 'eye', 'eye', 'bone', 'bone', 'brain'].map((kind, i) => {
    const m = makeGib(kind, 1001); m.visible = false; group.add(m);
    const side = i % 2 ? 1 : -1;
    return { m, p: new THREE.Vector3(side * 0.04, -0.4, -0.65), v: new THREE.Vector3(i ? side * (0.15 + i * 0.07) : 0, i ? 1 + Math.random() * 0.5 : 1.25, 0),
      spin: new THREE.Vector3(Math.random() * 4 - 2, Math.random() * 6 - 3, Math.random() * 4 - 2) };
  });
  group.add(veil); camera.add(group); blood = { group, veil, mats, drops, gibs, t: -0.5 };
}
export function updateBlood(dt) {
  if (!blood) return;
  const t = blood.t += dt, fade = Math.max(0, Math.min(1, (2.8 - t) / 0.8));
  blood.veil.material.opacity = Math.max(0, Math.min(0.55, t)) * fade;
  for (const m of blood.mats) m.opacity = fade;
  for (const d of blood.drops) {
    if (t < d.start - 0.5) continue;
    d.m.visible = true; d.v.y -= 2.4 * dt; d.p.addScaledVector(d.v, dt); d.m.position.copy(d.p);
    d.m.scale.set(d.size, d.size * (1 + Math.min(2.5, Math.abs(d.v.y) * 1.6)), d.size);     // Tropfen ziehen sich in die Länge
  }
  for (const b of blood.gibs) {                        // fliegen langsamer als die Tropfen, damit man sie sieht
    if (t < -0.1) continue;
    b.m.visible = true; b.v.y -= 1.3 * dt; b.p.addScaledVector(b.v, dt); b.m.position.copy(b.p);
    b.m.rotation.x += b.spin.x * dt; b.m.rotation.y += b.spin.y * dt; b.m.rotation.z += b.spin.z * dt;
    b.m.traverse(o => { if (o.material) o.material.opacity = fade; });
  }
  if (t > 2.8) {
    for (const b of blood.gibs) b.m.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    blood.group.removeFromParent(); blood.veil.geometry.dispose(); blood.veil.material.dispose();
    for (const m of blood.mats) m.dispose(); blood = null;
  }
}
