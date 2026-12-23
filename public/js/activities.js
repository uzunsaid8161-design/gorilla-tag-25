// Was friedliche Bots tun: Bäume klettern, Schneeballschlacht, Erze abbauen
import * as THREE from 'three';
import { colliders, height, MAP } from './world.js';
import { sound } from './audio.js';

const UP = new THREE.Vector3(0, 1, 0), ballGeo = new THREE.SphereGeometry(0.09, 10, 8), rockGeo = new THREE.DodecahedronGeometry(0.35);
const snow = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x334455 }), stone = new THREE.MeshStandardMaterial({ color: 0x6a6a72, flatShading: true });
const gold = new THREE.MeshStandardMaterial({ color: 0xffc21a, emissive: 0x805000, metalness: 0.8, roughness: 0.3 }), wood = new THREE.MeshStandardMaterial({ color: 0x6b4226 });
const balls = [];

const ZONES = { deep: { type: 'mine', x: 0, z: -22 }, frost: { type: 'snow', x: -12, z: -18 } };
const isTrunk = c => Math.abs(c.a.x - c.b.x) < 1 && Math.abs(c.a.z - c.b.z) < 1 && Math.abs(c.b.y - c.a.y) > 3 && c.r > 0.2 && c.r < 1.6;
function nearestTrunk(p) {
  let best = null, d = 30;
  for (const c of colliders) if (isTrunk(c)) { const e = Math.hypot(c.a.x - p.x, c.a.z - p.z); if (e < d) { d = e; best = c; } }
  return best;
}
export function stopActivity(n) {
  if (!n.act) return;
  for (const o of n.act.props) o.removeFromParent();
  n.act = null; n.goal = null;
}
function start(scene, n, npcs) {
  const zone = ZONES[MAP], type = zone?.type || 'climb';
  if (zone && Math.hypot(n.pos.x - zone.x, n.pos.z - zone.z) > 12) {      // ins Arbeitsgebiet setzen
    const w = n.index * 2.4, r = 3 + (n.index % 4) * 1.6;
    n.pos.set(zone.x + Math.cos(w) * r, 0, zone.z + Math.sin(w) * r); n.foot = null;
  }
  const a = { type, t: 0, props: [], cool: 1 };
  if (type === 'climb') { a.trunk = nearestTrunk(n.pos); if (!a.trunk) return; }
  if (type === 'snow') a.foe = npcs.filter(o => o !== n && !o.isMonster && o.pos && o.head.distanceTo(n.head) < 25)[0];
  if (type === 'mine') {
    const x = n.pos.x + Math.random() * 4 - 2, z = n.pos.z + Math.random() * 4 - 2, rock = new THREE.Mesh(rockGeo, stone);
    rock.position.set(x, height(x, z) + 0.25, z); scene.add(rock);
    for (let i = 0; i < 4; i++) { const g = new THREE.Mesh(ballGeo, gold); g.position.set(Math.cos(i * 1.7) * 0.26, 0.12 + i * 0.05, Math.sin(i * 1.7) * 0.26); rock.add(g); }
    const pick = new THREE.Group(), handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.6), wood), tip = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.06), stone);
    handle.rotation.x = Math.PI / 2; handle.position.z = -0.25; tip.position.z = -0.52; pick.add(handle, tip); scene.add(pick);
    a.rock = rock; a.pick = pick; a.props.push(rock, pick);
  }
  n.act = a;
}
// vor walk(): wohin der Bot laufen will
export function planActivity(scene, n, npcs, dt) {
  if (!n.pos) return;      // direkt nach Map-/Moduswechsel: walk() setzt die Position erst im selben Bild
  if (!n.act) { if ((n.rest = (n.rest ?? Math.random() * 6) - dt) > 0) return; start(scene, n, npcs); }
  const a = n.act; if (!a) return;
  const spot = a.type === 'climb' ? a.trunk.a : a.type === 'mine' ? a.rock.position : a.foe?.head || n.pos;
  const reach = a.type === 'climb' ? a.trunk.r + 0.9 : a.type === 'mine' ? 0.9 : 9;
  a.there = Math.hypot(spot.x - n.pos.x, spot.z - n.pos.z) < reach; a.spot = spot;
  if (a.there) { n.goal = null; n.wait = 0.3; a.t += dt; } else { n.wait = 0; n.goal = { x: spot.x, z: spot.z, t: 5 }; if ((a.walk = (a.walk || 0) + dt) > 20) a.t = 99; }
}
// nach walk(): Kopf und Hände für die Tätigkeit stellen
export function poseActivity(scene, n, dt, time, cam) {
  const a = n.act; if (!a) return;
  if (a.t > (a.type === 'climb' ? 14 : 12)) { stopActivity(n); n.rest = ZONES[MAP] ? 1 : 4 + Math.random() * 6; return; }
  if (!a.there) { if (a.pick) a.pick.position.copy(n.hands[1].p); return; }
  const dx = a.spot.x - n.pos.x, dz = a.spot.z - n.pos.z, d = Math.hypot(dx, dz) || 1, fx = dx / d, fz = dz / d;
  n.yaw = Math.atan2(-fx, -fz); n.q.setFromAxisAngle(UP, n.yaw);
  const set = (i, side, forward, y) => { n.hands[i].p.set(n.head.x + fx * forward - fz * side, y, n.head.z + fz * forward + fx * side); n.hands[i].q.copy(n.q); };
  const near = Math.hypot(cam.x - n.pos.x, cam.z - n.pos.z) < 14;
  if (a.type === 'climb') {
    const top = Math.min(4.5, Math.abs(a.trunk.b.y - a.trunk.a.y) - 1), h = Math.min(top, a.t * 0.8, (14 - a.t) * 1.2), r = a.trunk.r + 0.38, base = height(a.spot.x, a.spot.z);
    n.head.set(a.spot.x - fx * r, base + 0.9 + h, a.spot.z - fz * r);
    const moving = h < top;
    set(0, -0.3, 0.28, n.head.y + (moving ? Math.sin(time * 6) * 0.3 : 0.05)); set(1, 0.3, 0.28, n.head.y - (moving ? Math.sin(time * 6) * 0.3 : -0.05));
  } else if (a.type === 'snow') {
    a.cool -= dt;
    const back = a.cool < 0.45;                         // ausholen, dann werfen
    set(1, 0.4, back ? -0.35 : 0.3, n.head.y + (back ? 0.35 : -0.2));
    if (a.cool <= 0) {
      a.cool = 1.6 + Math.random();
      const m = new THREE.Mesh(ballGeo, snow); m.position.copy(n.hands[1].p); scene.add(m);
      const to = a.foe?.head || new THREE.Vector3(n.head.x + fx * 8, n.head.y, n.head.z + fz * 8), T = 0.8;
      balls.push({ m, life: 1.2, v: to.clone().sub(m.position).divideScalar(T).add(new THREE.Vector3(0, 4.9 * T, 0)) });
    }
  } else {
    const swing = (a.t * 1.4) % 1, up = swing < 0.7 ? swing / 0.7 : 1 - (swing - 0.7) / 0.3;
    set(1, 0.18, 0.55 - up * 0.25, height(n.pos.x, n.pos.z) + 0.45 + up * 0.9);
    a.pick.position.copy(n.hands[1].p); a.pick.quaternion.copy(n.q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(up * 1.4 - 0.6, 0, 0)));
    if (swing < a.last) { a.rock.scale.multiplyScalar(0.96); if (near) sound('slap', 0.3); }
    a.last = swing;
  }
}
export function updateBalls(dt) {
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i]; b.v.y -= 9.81 * dt; b.m.position.addScaledVector(b.v, dt); b.life -= dt;
    if (b.life <= 0 || b.m.position.y < height(b.m.position.x, b.m.position.z)) { b.m.removeFromParent(); balls.splice(i, 1); }
  }
}
