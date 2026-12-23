// Gorillas mit einer Hand packen, schleppen, werfen. Harter Aufprall: sie zerfallen wie Spielzeugfiguren.
import * as THREE from 'three';
import { height, collide } from './world.js';
import { sound } from './audio.js';
import { hush } from './bots.js';

const HARD = 5.5;   // ab diesem Tempo (m/s) ist der Aufprall tödlich
export function createCarry(scene) {
  const parts = [], stars = [], V = () => new THREE.Vector3(), normal = V(), probe = V();
  const starGeo = new THREE.OctahedronGeometry(0.07), starMat = new THREE.MeshBasicMaterial({ color: 0xffd23a });
  function toss(list, obj, speed, life, floor) {
    scene.add(obj);
    list.push({ obj, life, floor, v: V().set(Math.random() - 0.5, 0.3 + Math.random(), Math.random() - 0.5).multiplyScalar(speed) });
  }
  function breakApart(n) {
    const g = n.g;
    for (const m of [g.head, g.body]) if (m.visible) toss(parts, m.clone(), 4, 8, 0.2);
    g.arms.forEach((arm, i) => {
      const obj = new THREE.Group(); obj.position.copy(arm[3].position);
      for (const m of [...arm, g.hands[i]]) if (m.visible) { const c = m.clone(); c.position.sub(obj.position); obj.add(c); }
      toss(parts, obj, 5, 8, 0.15);
    });
    for (let k = 0; k < 24; k++) { const s = new THREE.Mesh(starGeo, starMat); s.position.copy(n.head); toss(stars, s, 5, 1.2, 0.05); }
    for (const o of g.root.children) o.visible = false;
    n.dead = 6; n.holder = -1; n.vel.set(0, 0, 0); n.carried = null; hush(n);
    sound('bounce'); sound('coin');
  }
  function grab(n, hand, at) {
    hush(n);
    const offset = n.head.clone().sub(at).clampLength(0, 0.45);
    n.carried = { hand, offset, last: n.head.clone(), v: V() };
    sound('grunt');
  }
  function release(n, velocity) {
    const c = n.carried; if (!c) return;
    c.hand = -1; if (velocity) c.v.copy(velocity);
  }
  // Gepackter oder fliegender Gorilla
  function move(n, dt, time, hands) {
    const c = n.carried, h = n.head;
    if (c.hand >= 0 && !hands[c.hand].grip) c.hand = -1;
    if (c.hand >= 0) {
      c.offset.lerp(probe.set(0, -0.15, 0), Math.min(1, dt * 4));
      h.copy(hands[c.hand].p).add(c.offset);
      h.y = Math.max(h.y, height(h.x, h.z) + 0.35);                     // schleift über den Boden
      c.v.lerp(probe.subVectors(h, c.last).divideScalar(Math.max(dt, 0.001)), 0.45);
    } else {
      c.v.y -= 9.81 * dt; h.addScaledVector(c.v, dt);
      const speed = c.v.length(), floor = height(h.x, h.z) + 0.35;
      const wall = collide(probe.copy(h), 0.25, normal);
      if (h.y <= floor || wall) {
        h.y = Math.max(h.y, floor);
        if (speed > HARD) return breakApart(n);
        n.carried = null; n.stun = 3; n.seen = null; n.goal = null; n.foot = null; n.wait = 1.5;
        if (wall) h.copy(probe);
        n.pos = V().set(h.x, height(h.x, h.z) + 0.6, h.z); n.vel2?.set(0, 0, 0);
        return;
      }
    }
    c.last.copy(h);
    n.hands.forEach((hand, i) => hand.p.set(h.x + (i ? 0.35 : -0.35), Math.max(height(h.x, h.z) + 0.1, h.y - 0.65 + Math.sin(time * 12 + i * 3) * 0.12), h.z));
    n.g.root.visible = true; n.g.update(h, n.q, n.hands);
    for (const [up, low] of n.g.arms) for (const a of [up, low]) a.scale.x = a.scale.z = 0.1 * n.size * 1.15;
  }
  function update(dt) {
    for (const list of [parts, stars]) for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i], o = p.obj; p.life -= dt;
      p.v.y -= 9.81 * dt; o.position.addScaledVector(p.v, dt);
      const floor = height(o.position.x, o.position.z) + p.floor;
      if (o.position.y < floor) { o.position.y = floor; p.v.y = Math.abs(p.v.y) * 0.4; p.v.x *= 0.6; p.v.z *= 0.6; if (p.v.y < 0.5) p.v.set(0, 0, 0); }
      if (p.v.lengthSq()) { o.rotation.x += dt * 5; o.rotation.z += dt * 3; }
      if (p.life <= 0) { scene.remove(o); list.splice(i, 1); }
    }
  }
  function clear() { for (const list of [parts, stars]) { list.forEach(p => scene.remove(p.obj)); list.length = 0; } }
  return { grab, release, move, update, clear };
}
