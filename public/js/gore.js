// Gore: Blutspritzer, Halsfontäne, Flecken am Boden, Pfütze, Fleischbrocken und Gedärm
import * as THREE from 'three';
import { height } from './world.js';

export function createGore(scene, low) {
  const N_DROP = low ? 320 : 1400, N_SPLAT = low ? 180 : 700, N_CHUNK = low ? 40 : 110;
  const wet = (color, glow) => new THREE.MeshStandardMaterial({ color, roughness: 0.2, emissive: glow });
  const blood = wet(0x9a0008, 0x2a0000), meat = wet(0x7a0f14, 0x1c0000), gut = wet(0xc25a66, 0x240406);
  const flatBlood = new THREE.MeshBasicMaterial({ color: 0x5c0006, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });

  // Fleck mit ausgefranstem Rand
  const shape = new THREE.Shape();
  for (let i = 0; i <= 24; i++) {
    const a = i / 24 * Math.PI * 2, r = i % 24 === 0 ? 1 : 0.6 + Math.random() * 0.7;
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  const splatGeo = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);

  const pool = (geo, mat, n) => {
    const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; scene.add(m);
    return m;
  };
  const dropMesh = pool(new THREE.SphereGeometry(1, 6, 4), blood, N_DROP);
  const splatMesh = pool(splatGeo, flatBlood, N_SPLAT);
  const meatMesh = pool(new THREE.DodecahedronGeometry(1, 0), meat, N_CHUNK);
  const gutMesh = pool(new THREE.TorusGeometry(1, 0.35, 6, 12, 4.2), gut, N_CHUNK);

  const slots = n => Array.from({ length: n }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), size: 0, rest: false }));
  const drops = slots(N_DROP), splats = slots(N_SPLAT), meats = slots(N_CHUNK), guts = slots(N_CHUNK);
  const next = new Map();
  const take = list => { const i = next.get(list) || 0; next.set(list, (i + 1) % list.length); return list[i]; };   // älteste werden ersetzt
  const o = new THREE.Object3D(), rnd = s => (Math.random() - 0.5) * s;
  let fountains = [], puddles = [];

  function drop(at, vx, vy, vz, size = 0.012 + Math.random() ** 2 * 0.03) {
    const d = take(drops); d.p.copy(at); d.v.set(vx, vy, vz); d.size = size; d.life = 4;
  }
  function splat(x, z, size, life = 40) {
    const s = take(splats); s.p.set(x, height(x, z) + 0.015 + Math.random() * 0.01, z); s.r.set(0, Math.random() * 6.3, 0); s.size = size; s.life = life;
  }
  function chunk(list, at, size) {
    const c = take(list); c.p.copy(at); c.v.set(rnd(4), 1.5 + Math.random() * 3, rnd(4)); c.r.set(rnd(6), rnd(6), rnd(6));
    c.size = size; c.life = 20; c.rest = false;
  }

  // Explosion an einer Stelle; amount 1 = Kopf ab
  function burst(at, amount = 1) {
    for (let i = 0; i < N_DROP * 0.35 * amount; i++) drop(at, rnd(4), Math.random() * 3.5 - 0.5, rnd(4));
    for (let i = 0; i < 16 * amount; i++) chunk(meats, at, 0.025 + Math.random() * 0.05);
    for (let i = 0; i < 9 * amount; i++) chunk(guts, at, 0.035 + Math.random() * 0.03);
  }
  // Halsfontäne, die mit dem Körper mitkippt, dazu eine wachsende Pfütze
  function fountain(body) {
    fountains.push({ body, t: 0, acc: 0 });
    puddles.push({ body, t: 0, s: take(splats) });
    if (fountains.length > 8) fountains.shift();
  }

  const neck = new THREE.Vector3(), dir = new THREE.Vector3(), spot = new THREE.Vector3(), turn = new THREE.Quaternion();
  function update(dt) {
    fountains = fountains.filter(f => {
      f.t += dt;
      const beat = Math.max(0, Math.sin(f.t * 9)), power = 1 - f.t / 3.5;       // pumpt im Herzschlag
      if (power <= 0) return false;
      f.body.localToWorld(neck.set(0, -0.04, 0));
      dir.set(0, 1, 0).applyQuaternion(f.body.getWorldQuaternion(turn));
      f.acc += dt * (low ? 60 : 160) * beat * power;
      for (; f.acc >= 1; f.acc--) {
        const k = 1.5 + 2.5 * power;
        drop(neck, dir.x * k + rnd(0.7), dir.y * k + rnd(0.7), dir.z * k + rnd(0.7));
      }
      return true;
    });
    puddles = puddles.filter(u => {
      u.t += dt;
      const b = u.body.getWorldPosition(spot);
      u.s.p.set(b.x, height(b.x, b.z) + 0.03, b.z); u.s.size = 0.1 + Math.min(1, u.t / 5) * 1.1; u.s.life = 40;
      return u.t < 5.5;
    });

    drops.forEach((d, i) => {
      if (d.life > 0) {
        d.life -= dt; d.v.y -= 9.81 * dt; d.p.addScaledVector(d.v, dt);
        if (d.p.y < height(d.p.x, d.p.z)) { if (Math.random() < 0.4) splat(d.p.x, d.p.z, d.size * (3 + Math.random() * 5)); d.life = 0; }
      }
      const s = d.life > 0 ? d.size : 0;
      o.position.copy(d.p); o.rotation.set(0, 0, 0);
      if (s) o.lookAt(d.p.x + d.v.x, d.p.y + d.v.y, d.p.z + d.v.z);
      o.scale.set(s, s, s * (1 + d.v.length() * 0.5)); o.updateMatrix(); dropMesh.setMatrixAt(i, o.matrix);
    });
    splats.forEach((d, i) => {
      d.life -= dt;
      const s = d.life > 0 ? d.size * Math.min(1, d.life / 5) : 0;
      o.position.copy(d.p); o.rotation.copy(d.r); o.scale.set(s, 1, s); o.updateMatrix(); splatMesh.setMatrixAt(i, o.matrix);
    });
    for (const [list, mesh] of [[meats, meatMesh], [guts, gutMesh]]) {
      list.forEach((c, i) => {
        c.life -= dt;
        if (c.life > 0 && !c.rest) {
          c.v.y -= 9.81 * dt; c.p.addScaledVector(c.v, dt); c.r.x += c.v.z * dt * 3; c.r.z -= c.v.x * dt * 3;
          const floor = height(c.p.x, c.p.z) + c.size * 0.5;
          if (c.p.y < floor) { c.p.y = floor; c.rest = true; c.r.set(Math.PI / 2, 0, c.r.z); splat(c.p.x, c.p.z, c.size * 3.5); }
        }
        const s = c.life > 0 ? c.size * Math.min(1, c.life / 3) : 0;
        o.position.copy(c.p); o.rotation.copy(c.r); o.scale.setScalar(s); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
      });
    }
    for (const m of [dropMesh, splatMesh, meatMesh, gutMesh]) m.instanceMatrix.needsUpdate = true;
  }
  function clear() {
    for (const list of [drops, splats, meats, guts]) for (const d of list) d.life = 0;
    fountains = []; puddles = []; update(0);
  }
  clear();
  return { burst, fountain, update, clear };
}
