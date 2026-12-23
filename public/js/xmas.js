import { emote, animateEmote } from './emotes.js';
import { planActivity, poseActivity, stopActivity, updateBalls } from './activities.js';
// Weihnachtsupdate: Schnee, Baum, Geschenke, herumlaufende Gorillas, Adventskalender
import * as THREE from 'three';
import { height, collide } from './world.js';
import { Gorilla } from './gorilla.js';
import { makeMonster } from './monster.js';
import { sound } from './audio.js';
import { walk, say, hush } from './bots.js';
import { makeGib } from './scare.js';
import { createGore } from './gore.js';
import { createDismember } from './dismember.js';
import { createCarry } from './carry.js';
import { individual, sizeOf } from './individual.js';
import { detail, shape } from './detail.js';
import { MAP } from './world.js';

const NAMES = ['Bobo', 'Kiki', 'Momo', 'Nana', 'Coco', 'Lulu', 'Pipo', 'Zuzu', 'Tika', 'Moki'];
const TREE = { x: 0, z: -7 };
export function buildXmas(scene, low) {
  const y0 = height(TREE.x, TREE.z), tree = new THREE.Group(); tree.position.set(TREE.x, y0, TREE.z); scene.add(tree);
  const mat = (color, glow = 0) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, emissive: color, emissiveIntensity: glow });
  const add = (geo, m, x, y, z, parent = tree) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  add(new THREE.CylinderGeometry(0.25, 0.3, 0.8), mat(0x6b4226), 0, 0.4, 0);
  const green = mat(0x14713a, 0.08);
  [[1.6, 1.6, 1.4], [1.25, 1.4, 2.3], [0.9, 1.3, 3.1]].forEach(([r, h, y]) => add(new THREE.ConeGeometry(r, h, 14), green, 0, y, 0));
  const star = add(new THREE.OctahedronGeometry(0.25), mat(0xffd23a, 1.5), 0, 4, 0);
  const bulb = new THREE.SphereGeometry(0.07, 8, 6), colors = [0xff3b30, 0xffd60a, 0x32ade6, 0xff66c4].map(c => mat(c, 1.6));
  for (let i = 0; i < 48; i++) { const t = i / 48, a = t * Math.PI * 9, r = 1.55 * (1 - t) + 0.25; add(bulb, colors[i % 4], Math.cos(a) * r, 0.9 + t * 2.7, Math.sin(a) * r); }
  const box = new THREE.BoxGeometry(1, 1, 1), red = mat(0xc81e2d), gold = mat(0xf2b824, 0.2), blue = mat(0x2464c8);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9, s = 0.3 + (i % 3) * 0.1, x = Math.cos(a) * 1.9, z = Math.sin(a) * 1.9, y = height(TREE.x + x, TREE.z + z) - y0 + s / 2;
    add(box, [red, blue, green][i % 3], x, y, z).scale.setScalar(s);
    add(box, gold, x, y, z).scale.set(s * 1.04, s * 1.04, s * 0.18);
  }

  // NPC-Gorillas mit Weihnachtsmützen, Knöchelgang im Kreis
  const npcs = Array.from({ length: low ? 5 : 10 }, (_, i) => {
    const g = new Gorilla(scene, NAMES[i]);
    const type = i % 3;                            // 0 normal, 1 groß, 2 schnell
    const size = [1.15, 1.35, 1][type], speed = [2.4, 1.8, 3.1][type];
    g.setLook(i % 3, 7, false);                   // freundlich: Gorilla mit Weihnachtsmütze
    const stump = null;
    if (!low) detail(g.root); shape(g, false, low);
    return { cool: 1 + i * 2, talk: 0, wave: 0, met: false, size, speed, pos: null, disguised: false, isMonster: false, name: NAMES[i], index: i, stump, dead: 0, holder: -1, vel: new THREE.Vector3(), g, r: 3.5 + i * 1.1, a: i * 2.1, v: (i % 2 ? -1 : 1) * 0.9, head: new THREE.Vector3(), q: new THREE.Quaternion(), hands: [0, 1].map(() => ({ p: new THREE.Vector3(), q: new THREE.Quaternion() })) };
  });

  // Schnee folgt der Kamera
  const N = low ? 300 : 1200, pos = new Float32Array(N * 3);
  for (let i = 0; i < N * 3; i++) pos[i] = Math.random() * 30;
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const x = c.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#fff0'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
  const snow = new THREE.Points(geo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 0.09, transparent: true, depthWrite: false }));
  snow.frustumCulled = false; scene.add(snow);

  const puffs = [], puffGeo = new THREE.SphereGeometry(0.05, 6, 4);
  const gore = createGore(scene, low), cutter = createDismember(scene, gore), carry = createCarry(scene), belly = new THREE.Vector3();
  function halve(n) {
    stopActivity(n); hush(n);
    cutter.halve(n);
    n.dead = 6; n.holder = -1; n.vel.set(0, 0, 0);
    for (const o of n.g.root.children) o.visible = false;
    sound('bounce'); sound('coin');
  }
  function behead(n, hand) {
    stopActivity(n);
    hush(n);
    n.dead = 6; n.holder = hand; n.vel.set(0, 3, 0);
    for (const o of n.g.root.children) o.visible = o === n.g.head || o === n.g.body;
    if (n.stump) n.stump.visible = true;
    gore.burst(n.head); gore.fountain(n.g.body);
    ['brain', 'eye', 'eye', 'bone', 'bone'].forEach(kind => {      // Teile fliegen raus und bleiben kurz liegen
      const m = makeGib(kind); m.scale.setScalar(1.8); m.position.copy(n.head); scene.add(m);
      gibs.push({ m, life: 5, v: new THREE.Vector3(Math.random() * 3 - 1.5, 2 + Math.random() * 2, Math.random() * 3 - 1.5) });
    });
    sound('bounce'); sound('coin');
  }
  const gibs = [];
  function updateGibs(dt) {
    for (let i = gibs.length - 1; i >= 0; i--) {
      const b = gibs[i], p = b.m.position, floor = height(p.x, p.z) + 0.08; b.life -= dt;
      b.v.y -= 9.81 * dt; p.addScaledVector(b.v, dt); b.m.rotation.x += b.v.z * dt * 3; b.m.rotation.z -= b.v.x * dt * 3;
      if (p.y < floor) { p.y = floor; b.v.set(0, 0, 0); }
      if (b.life <= 0) { b.m.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); scene.remove(b.m); gibs.splice(i, 1); }
    }
  }
  const held = [null, null], was = [false, false], hit = new THREE.Vector3();
  let mode = 'off', grace = 0;
  // Ein Bot ist nur zeitweise ein Monster, danach wieder ein normaler Gorilla
  let hunter = 0, timer = 0;
  const probe = new THREE.Vector3(), normal = new THREE.Vector3();
  function visible(from, to) {
    const d = from.distanceTo(to);
    if (d > 45) return false;
    for (let s = 0.6; s < d - 0.4; s += 0.3) if (collide(probe.lerpVectors(from, to, s / d), 0.05, normal)) return false;
    return true;
  }
  function become(n, monster, label) {
    stopActivity(n);
    n.carried = null; n.seen = null; n.turn = false;
    hush(n); n.cool = 1;
    n.dead = 0; n.holder = -1; n.hidden = n.intro = 0; n.shake = 0;
    n.g.root.traverse(o => o.isInstancedMesh && o.dispose());
    n.g.dispose(); n.g = new Gorilla(scene, label || (monster ? 'MONSTER' : n.name));
    n.isMonster = monster; n.disguised = false; n.stump = null;
    if (monster) n.stump = makeMonster(n.g, n.index); else n.g.setLook(n.index % 3, 7, false);
    for (const o of [n.g.head, n.g.body]) o.scale.setScalar(n.size * (monster ? 1.3 : 1));
    n.g.hands.forEach(h => h.scale.setScalar(n.size * (monster ? 1.55 : 1.2)));
    if (!monster) individual(n.g, n.index);
    if (!low) detail(n.g.root, monster); shape(n.g, monster, low);
  }
  const wrap = (v, m) => m + ((((v - m + 15) % 30) + 30) % 30) - 15;
  const UP = new THREE.Vector3(0, 1, 0);
  function setMode(v) {
    mode = v; grace = 5; gore.clear(); cutter.clear(); carry.clear(); held.fill(null);
    hunter = 0; timer = 0;
    for (const n of npcs) { become(n, false); n.pos = null; n.dead = 0; n.holder = -1; }
    for (const n of npcs) { n.stun = n.rage = n.shake = n.follow = 0; n.g.root.visible = true; }
    const one = npcs[Math.random() * npcs.length | 0];
    if (v === 'infect') { become(one, true); one.hidden = 8; one.intro = 40; }
    else if (v === 'shift') timer = 8 + Math.random() * 10;   // erst sind alle harmlos
    else if (v !== 'off') { become(npcs[0], true); for (let i = 1; i <= (low ? 2 : 4); i++) become(npcs[i], true); }
  }
  // Fangen: aus einem Gorilla wird ein Monster, niemand stirbt
  function bite(n) { gore.burst(n.head, 0.35); become(n, true); n.stun = 6; sound('tag'); }
  let quiet = 0, raised = 0;
  function appear(n, cam) {
    let a = Math.random() * 6.283, d = 22;
    const f = animate.forward;
    if (mode === 'shift' && f) { a = Math.atan2(-f.z, -f.x); d = 7; }   // direkt hinter dir
    const px = Math.max(-45, Math.min(45, cam.x + Math.cos(a) * d)), pz = Math.max(-45, Math.min(45, cam.z + Math.sin(a) * d));
    n.pos = new THREE.Vector3(px, height(px, pz) + 0.6, pz); n.vel2 = new THREE.Vector3(); n.yaw = Math.atan2(px - cam.x, pz - cam.z); n.foot = null; n.wait = 0; n.goal = null;
    n.head.copy(n.pos); n.seen = new THREE.Vector3().copy(cam); n.g.root.visible = true; grace = 0;
    smoke(n.pos, 40); sound('growl'); say(scene, n, 'chase');
  }
  const dark = new THREE.MeshBasicMaterial({ color: 0x140508, transparent: true, opacity: 0.6, depthWrite: false }), ember = new THREE.MeshBasicMaterial({ color: 0xff2008, toneMapped: false });
  function smoke(at, count) {
    for (let k = 0; k < count && puffs.length < 160; k++) {
      const m = add(puffGeo, Math.random() < 0.2 ? ember : dark, 0, 0, 0, scene);
      m.position.set(at.x + Math.random() * 0.8 - 0.4, at.y - Math.random() * 0.6, at.z + Math.random() * 0.8 - 0.4);
      puffs.push({ m, life: 1 + Math.random(), g: -0.3, v: new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.6, Math.random() - 0.5).multiplyScalar(0.8) });
    }
  }
  // A/X-Knopf (PC: E): Hand geben, High Five, mitkommen
  function interact(cam) {
    if (animate.infected) return false;
    const n = npcs.filter(n => !n.dead && !n.hidden && !n.isMonster && n.head.distanceTo(cam) < 4).sort((a, b) => a.head.distanceTo(cam) - b.head.distanceTo(cam))[0];
    if (!n) return false;
    if (n.shake > 0) return true;
    stopActivity(n); n.act2 = ['shake', 'five', 'follow'][(n.turns = (n.turns ?? -1) + 1) % 3];
    n.shake = 6; n.follow = n.act2 === 'follow' ? 25 : 6; n.done = false; n.near = 0; n.emote = null;
    say(scene, n, n.act2); quiet = 3.5;
    return true;
  }

  // Spieler grüßt (Taste G, A-Knopf oder Hand über den Kopf heben): nächster Bot antwortet und winkt
  function greet(cam) {
    if (animate.infected) return;   // ein Monster wird nicht begrüßt
    const n = npcs.filter(n => !n.dead && !(n.isMonster && !n.disguised) && n.head.distanceTo(cam) < 7).sort((a, b) => a.head.distanceTo(cam) - b.head.distanceTo(cam))[0];
    if (!n || n.wave > 0) return;
    say(scene, n, 'reply'); n.wave = 2; n.follow = 2.5; n.met = true; n.cool = 8; quiet = 3.5;
  }
  function animate(time, dt, cam, hands, aim, hi, use) {   // gibt die Zahl neu abgerissener Köpfe zurück
    let kills = 0; grace -= dt; quiet -= dt; animate.caught = false; animate.reveal = null;
    raised = hands.some(h => h.p.y > cam.y + 0.1) ? raised + dt : 0;
    animate.buzz = false;
    if (use && !interact(cam)) greet(cam);
    if (hi || raised > 0.5) { greet(cam); raised = 0; }
    star.rotation.y = time;
    colors.forEach((m, i) => m.emissiveIntensity = 1 + Math.sin(time * 3 + i * 1.6) * 0.8);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = wrap(pos[i * 3] + Math.sin(time + i) * dt * 0.3, cam.x);
      pos[i * 3 + 1] = wrap(pos[i * 3 + 1] - dt * (0.6 + (i % 5) * 0.15), cam.y);
      pos[i * 3 + 2] = wrap(pos[i * 3 + 2], cam.z);
    }
    geo.attributes.position.needsUpdate = true;
    // Im Infektionsmodus oder als Monster kann niemandem der Kopf abgerissen werden
    const canRip = n => !n.dead && !n.hidden && !n.carried && !animate.noKill && (animate.infected ? !n.isMonster : mode !== 'infect' && n.isMonster);
    const safe = animate.noKill;
    animate.bites = 0;
    if (mode === 'infect' && animate.infected && grace <= 0) for (const n of npcs) {
      if (!n.isMonster && !n.dead && !n.carried && hands.some(h => !h.grip && (h.p.distanceTo(n.head) < 0.5 || Math.hypot(h.p.x - n.head.x, h.p.y - n.head.y + 0.35, h.p.z - n.head.z) < 0.5))) { bite(n); animate.bites++; }
    }
    if (safe) held.fill(null);
    const monsterMe = !!animate.infected;
    // Was liegt an dieser Stelle? Kopf, Arm oder Körper
    const partAt = p => {
      for (const n of npcs) {
        if (!canRip(n) || !n.g.root.visible) continue;
        if (n.head.distanceTo(p) < 0.35) return { n, part: 'head' };
        if (!monsterMe) continue;
        for (let a = 0; a < 2; a++) if (n.g.hands[a].visible && (n.g.arms[a][2].position.distanceTo(p) < 0.25 || n.g.hands[a].position.distanceTo(p) < 0.25)) return { n, part: 'arm', a };
        if (belly.copy(n.head).setY(n.head.y - 0.4).distanceTo(p) < 0.42) return { n, part: 'body' };
      }
      return null;
    };
    const rip = (g, i) => {
      if (g.part === 'head') behead(g.n, i);
      else if (g.part === 'arm') { cutter.arm(g.n, g.a, i); sound('bounce'); }
      else halve(g.n);
      if (g.part !== 'arm') kills++;
      animate.bloody = 25; animate.ripped = true;
    };
    hands.forEach((h, i) => {
      const pressed = h.grip && !was[i]; was[i] = h.grip;
      const g = held[i];
      if (g) {                                         // gepackt: wegziehen
        if (!h.grip || !canRip(g.n)) held[i] = null;
        else if (g.part === 'body') {                  // halbieren: mit beiden Händen auseinanderziehen
          if (held[1 - i]?.part === 'body' && held[1 - i].n === g.n && h.p.distanceTo(hands[1 - i].p) > 0.85) { rip(g, i); held.fill(null); }
        } else if (h.p.distanceTo(g.at) > 0.45) { rip(g, i); held[i] = null; }
      } else if ((monsterMe ? h.grip : pressed) && !safe) {   // als Monster reicht: Grip halten und hinfassen
        const found = partAt(h.p);
        if (found) held[i] = { ...found, at: h.p.clone() };
        else if (pressed && !monsterMe) {              // ein Gorilla: mit einer Hand packen
          const n = npcs.find(n => canCarry(n) && (n.head.distanceTo(h.p) < 0.5 || belly.copy(n.head).setY(n.head.y - 0.4).distanceTo(h.p) < 0.5));
          if (n) { stopActivity(n); carry.grab(n, i, h.p); animate.buzz = true; }
        }
      }
    });
    const action = animate.action; animate.action = null;
    // Flachbild: T packt den Gorilla vor dir, nochmal T wirft ihn
    let mine = npcs.find(n => n.carried?.hand === 2);
    if (animate.grabKey) {
      animate.grabKey = false;
      if (mine) { carry.release(mine, animate.forward.clone().multiplyScalar(9)); mine = null; }
      else if (!monsterMe && !safe) {
        mine = npcs.find(n => canCarry(n) && n.head.distanceTo(cam) < 3 && n.head.clone().sub(cam).normalize().dot(animate.forward) > 0.85);
        if (mine) { stopActivity(mine); carry.grab(mine, 2, mine.head); }
      }
    }
    const carryHands = [...hands, { grip: true, p: cam.clone().addScaledVector(animate.forward || UP, 1.2) }];
    // Shapeshifter: höchstens ein Monster. Ein Gorilla verwandelt sich plötzlich und wird später wieder normal.
    if (mode === 'shift') {
      const beast = npcs.find(n => n.isMonster);
      if (monsterMe) { if (beast) become(beast, false); timer = 8 + Math.random() * 10; }
      else if ((timer -= dt) <= 0) {
        if (beast) { smoke(beast.head, 25); become(beast, false); timer = 10 + Math.random() * 15; }
        else {
          const free = npcs.filter(n => !n.dead && !n.hidden && !n.carried && n.pos);
          const n = free[Math.random() * free.length | 0];
          if (n) { become(n, true); smoke(n.head, 40); sound('growl'); say(scene, n, 'chase'); if (n.head.distanceTo(cam) < 8) animate.reveal = n; grace = 1.5; timer = 25; }
        }
      }
    }
    if ((aim || action) && !safe && (aim || monsterMe)) {       // Flachbild: anschauen + F / G / H
      const n = npcs.find(n => canRip(n) && n.head.distanceTo(cam) < 3 && n.head.clone().sub(cam).normalize().dot(aim || animate.forward) > 0.9);
      const a = n ? [0, 1].find(a => n.g.hands[a].visible) : undefined;
      if (n && aim) rip({ n, part: 'head' }, -1);
      else if (n && action === 'half') rip({ n, part: 'body' }, -1);
      else if (n && action === 'arm' && a !== undefined) rip({ n, part: 'arm', a }, -1);
    }
    updateBalls(dt); updateGibs(dt); carry.update(dt); cutter.update(dt, hands); gore.update(dt);
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i]; p.life -= dt; p.v.y -= (p.g ?? 6) * dt; p.m.position.addScaledVector(p.v, dt); p.m.scale.setScalar(Math.max(0.01, p.life));
      if (p.life <= 0) { scene.remove(p.m); puffs.splice(i, 1); }
    }
    for (const n of npcs) {
      if (n.hidden > 0) {                              // noch unsichtbar
        n.g.root.visible = false; n.head.set(0, -100, 0); n.pos = null; hush(n);
        if ((n.hidden -= dt) <= 0) { n.hidden = 0; appear(n, cam); } else continue;
      }
      if (n.dead) {
        n.dead -= dt;
        const body = n.g.body, ground = height(body.position.x, body.position.z) + 0.6;   // Körper kippt um
        body.position.y = Math.max(ground, body.position.y - dt * 1.5); body.rotation.x = Math.max(-1.4, body.rotation.x - dt * 3);
        const hd = n.g.head.position;
        if (n.holder >= 0 && hands[n.holder].grip) hd.copy(hands[n.holder].p);
        else {                                         // losgelassen: Kopf fliegt und bleibt liegen
          if (n.holder >= 0) n.holder = -1;
          n.vel.y -= 9.81 * dt; hd.addScaledVector(n.vel, dt);
          const floor = height(hd.x, hd.z) + 0.18;
          if (hd.y < floor) { hd.y = floor; n.vel.set(0, 0, 0); }
        }
        if (n.dead <= 0) { n.pos = null; n.dead = 0; n.holder = -1; if (n.stump) n.stump.visible = false; n.g.body.rotation.set(0, 0, 0); for (const o of n.g.root.children) o.visible = true; if (n.stump) n.stump.visible = false; }
        continue;
      }
      if (n.carried) { carry.move(n, dt, time, carryHands); continue; }
      if (n.pos) for (const o of npcs) {             // Bots nicht ineinander laufen lassen
        if (o === n || !o.pos || o.dead) continue;
        const ox = n.pos.x - o.pos.x, oz = n.pos.z - o.pos.z, od = Math.hypot(ox, oz), min = 0.55 * (n.size + o.size);
        if (od < min) { const push = (min - od) / (od || 1) * 0.5; n.pos.x += (ox || 0.1) * push; n.pos.z += oz * push; }
      }
      n.stun -= dt; n.intro -= dt;
      const chase = grace <= 0 && n.stun <= 0 && n.isMonster && !n.disguised;
      if (!chase || animate.infected) n.seen = null;
      else if (((n.look = (n.look || 0) - dt) <= 0 ? (n.look = 0.25, n.sees = visible(n.head, cam)) : n.sees)) (n.seen ||= new THREE.Vector3()).copy(cam);
      else if (n.seen && Math.hypot(n.seen.x - n.head.x, n.seen.z - n.head.z) < 0.8) n.seen = null;   // Spur verloren
      const atMe = !!n.seen;                           // gesehen: folgen, bis zur letzten Stelle          // Monster jagen keine Monster-Spieler
      let rival = null;                                // anderes Monster näher als du? Dann angreifen
      if (chase && n.intro > 0 && !animate.infected) (n.seen ||= new THREE.Vector3()).copy(cam);   // das erste Monster sucht dich
      if (chase && (n.intro <= 0 || animate.infected) && (n.rage -= dt) <= 0) {
        // Infektion: nächstes Opfer jagen. Bist du schon Monster, zählen nur die Bots.
        let best = mode !== 'infect' ? n.head.distanceTo(cam) + 2 : n.seen ? n.head.distanceTo(cam) : Infinity;
        for (const o of npcs) if (o !== n && !o.isMonster && !o.disguised && !o.dead && !o.carried && o.head.distanceTo(n.head) < best) { best = o.head.distanceTo(n.head); rival = o; }
      }
      const normal = n.speed;
      if (chase) n.speed = Math.min(3.7, normal * 1.35);   // Angriffssprint kurz vor dem Opfer
      if (rival && rival.head.distanceTo(n.head) < 7) n.speed = Math.max(normal * 1.3, 2.8); else if (atMe && cam.distanceTo(n.head) < 4) n.speed = normal * 1.25;
      const busy = !n.isMonster && !n.disguised && !(n.follow > 0) && !npcs.some(o => o.isMonster && !o.disguised && !o.dead && o.head.distanceTo(n.head) < 6);
      if (busy) planActivity(scene, n, npcs, dt); else stopActivity(n);
      let near = walk(n, dt, time, rival ? rival.head : n.seen || cam, atMe || !!rival);
      if (chase && n.speed > normal * 1.4) n.speed = Math.min(4.2, n.speed);
      n.speed = normal;
      if (n.isMonster && !n.disguised) {
        if ((n.fx = (n.fx || 0) - dt) <= 0) { n.fx = 0.18; if (near < 25) smoke(n.head, 1); }        // schwarzer Rauch
        if (chase && near < 5) {                       // Arme hoch, Sprung nach vorne
          const k = Math.min(1, (5 - near) / 3), fwd = new THREE.Vector3(-Math.sin(n.yaw), 0, -Math.cos(n.yaw)), side = new THREE.Vector3(-fwd.z, 0, fwd.x);
          n.head.y += Math.abs(Math.sin(time * 9)) * 0.18 * k; n.head.addScaledVector(fwd, 0.2 * k);
          n.hands.forEach((h, i) => { const s = i ? 1 : -1, t = n.head.clone().addScaledVector(fwd, 0.7).addScaledVector(side, s * (0.4 + Math.sin(time * 14 + i * 3) * 0.12)); t.y += 0.1 + Math.sin(time * 17 + i * 2) * 0.15; h.p.lerp(t, k); });
          n.q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.35 * k));
        }
      }
      if (n.shake > 0 && !n.isMonster) {               // Hand geben / High Five
        n.shake -= dt; n.wait = 0.2; n.goal = null; n.near = near < 1.8 ? (n.near || 0) + dt : 0;
        const to = cam.clone().sub(n.head).setY(0).normalize();
        n.yaw = Math.atan2(-to.x, -to.z); n.q.setFromAxisAngle(UP, n.yaw);
        if (n.act2 !== 'follow' && near < 2.5) {
          const offer = n.head.clone().addScaledVector(to, 0.55); offer.y += n.act2 === 'five' ? 0.25 : -0.3;
          const touch = hands.find(h => h.p.distanceTo(offer) < 0.35) || (!animate.vr && n.near > 0.8 ? { p: offer } : null);
          if (touch && !n.done) { n.done = true; n.shake = 2; animate.buzz = true; sound('slap', 0.8); say(scene, n, 'thanks'); }
          const hand = n.hands[1].p.copy(n.done && touch ? touch.p : offer);
          if (n.done && n.act2 === 'shake') hand.y += Math.sin(time * 14) * 0.08;
        }
      }
      if (!rival) near = Math.hypot(cam.x - n.pos.x, cam.z - n.pos.z);
      if (rival) {
        if (near < 0.55 * (n.size + rival.size) + 0.3) {
          if (mode === 'infect') { bite(rival); n.stun = 8; } else { behead(rival, -1); n.rage = 4; }
        }
        near = Math.hypot(cam.x - n.pos.x, cam.z - n.pos.z);
      }
      if (n.isMonster && !n.disguised) {               // unruhiges Zucken
        const jerk = Math.max(0, Math.sin(time * 1.7 + n.index * 2)) ** 8;
        n.q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.sin(time * 40) * jerk * 0.6));
      }
      if (n.disguised && mode === 'shift' && grace <= 0 && near < 3) { become(n, true); animate.reveal = n; timer = 0; grace = 1; sound('tag'); say(scene, n, 'chase'); }
      if (chase && atMe && near < 0.4 + n.size * 0.3 && Math.abs(cam.y - n.head.y) < 1.5) { animate.caught = true; animate.by = n; }
      if (rival && near < 9 && n.head.distanceTo(rival.head) < 0.55 * (n.size + rival.size) + 0.9)   // beide Hände an den Kopf
        n.hands.forEach((hand, i) => hand.p.copy(rival.head).x += i ? 0.18 : -0.18);
      if (!n.isMonster && !n.disguised) {
        // Gefahr: Monster-Bots und du als Monster. Flucht geht vor allem anderen.
        const threats = npcs.filter(o => o.isMonster && !o.disguised && !o.dead && o.head.distanceTo(n.head) < 9).map(o => o.head);
        if (animate.infected) { const d = cam.distanceTo(n.head); if (d < 5 || (d < 16 && visible(n.head, cam))) threats.push(cam); }
        n.flee = (n.flee || 0) - dt;
        if (threats.length) {
          n.follow = 0; n.wave = 0; n.wait = 0;
          if (n.flee <= 0) {   // beste von 12 Richtungen: weit weg von allen Gefahren, Weg frei
            let best = null, score = -1e9;
            for (let k = 0; k < 12; k++) {
              const a = k * Math.PI / 6 + Math.random() * 0.2, p = new THREE.Vector3(n.head.x + Math.cos(a) * 6, n.head.y, n.head.z + Math.sin(a) * 6);
              const v = Math.min(...threats.map(t => Math.hypot(p.x - t.x, p.z - t.z))) - (visible(n.head, p) ? 0 : 20);
              if (v > score) { score = v; best = p; }
            }
            n.goal = { x: best.x, z: best.z, t: 1.5, speed: 1.7 }; n.flee = 0.6;
          }
          if (n.shake <= 0 && quiet <= 0 && n.cool <= 0 && near < 12) { say(scene, n, 'help', 1 - near / 14); n.cool = 8; quiet = 3; }
        } else if (quiet > 0 && quiet < 1.2 && !n.talk && n.cool <= 0) {     // ein Nachbar antwortet
          if (npcs.some(o => o !== n && o.talk > 0 && !o.isMonster && o.head.distanceTo(n.head) < 5)) { say(scene, n, 'answer', Math.max(0, 1 - near / 12)); n.cool = 10; quiet = 3.5; }
        }
      }
      if (busy) poseActivity(scene, n, dt, time, cam);
      n.g.root.visible = Math.hypot(cam.x - n.head.x, cam.z - n.head.z) < (low ? 30 : 50);   // ferne Bots nicht zeichnen
      // Gesten: nicht beim Jagen, Fliehen oder während einer Tätigkeit
      if (!atMe && !rival && !n.act?.there && !(n.goal?.speed > 2) && !n.disguised) {
        animateEmote(n, dt);
        if (n.emote) { n.wait = 0.3; n.goal = null; }          // dabei stehen bleiben
      } else n.emote = null;
      n.g.update(n.head, n.q, n.hands);
      // Sprechen: nie durcheinander, lauter je näher
      const loud = Math.max(0, 1 - near / 12);
      n.cool -= dt;
      if (quiet <= 0 && n.cool <= 0 && near < (n.isMonster && !n.disguised ? 14 : 9)) {
        const teasing = !n.isMonster && !n.disguised && Math.random() < 0.8;
        say(scene, n, n.isMonster && !n.disguised ? 'chase' : teasing ? 'tease' : !n.met ? 'hi' : MAP, loud);
        if (teasing) { emote(n, ['drum', 'laugh', 'dance'][Math.random() * 3 | 0]); n.yaw = Math.atan2(n.head.x - cam.x, n.head.z - cam.z); }
        n.met = true; n.cool = n.isMonster ? 9 + Math.random() * 8 : 4 + Math.random() * 4; quiet = 3;
      }
      if (n.talk > 0) { n.talk -= dt; n.bubble.position.copy(n.head).y += 1.02; if (n.talk <= 0) hush(n); }
      for (const [up, low] of n.g.arms) for (const a of [up, low]) a.scale.x = a.scale.z = 0.1 * n.size * (n.isMonster && !n.disguised ? 1.9 : 1.15);
    }
    animate.danger = Math.min(99, ...npcs.filter(n => n.isMonster && !n.dead && !n.hidden && n.head).map(n => n.head.distanceTo(cam)));
    animate.left = npcs.filter(n => !n.isMonster).length;
    return kills;
  }
  for (const n of npcs) { n.size = sizeOf(n.index); become(n, false); }
  const canCarry = n => !n.dead && !n.hidden && !n.carried && !n.isMonster && n.g.root.visible;
  animate.setMode = setMode;
  animate.bots = npcs;
  animate.setMap = id => { tree.visible = id === 'forest'; snow.visible = id !== 'deep'; tree.position.y = height(TREE.x, TREE.z);
    if (mode !== 'off') return setMode(mode);
    // Friedlich: Bots nur versetzen statt alle 10 neu zu bauen (das hat geruckelt)
    carry.clear();
    for (const n of npcs) { stopActivity(n); n.carried = null; n.pos = null; n.seen = null; n.dead = 0; n.holder = -1; for (const o of n.g.root.children) o.visible = true; }
  };
  return animate;
}

// ---------- Adventskalender ----------
export function canOpen(n, d = new Date()) { return (d.getMonth() === 11 && d.getDate() >= n) || (d.getMonth() === 0 && d.getDate() <= 6); }
export function openDoor(me, n) {
  if (me.doors.includes(n) || !canOpen(n)) return null;
  me.doors.push(n);
  const hat = n === 6 ? 7 : n === 24 ? 8 : 0, coins = n === 24 ? 200 : 10 + n * 2;
  me.bananas += coins;
  if (hat) me.owned.push('h' + hat);
  return `Türchen ${n}: ${coins} Bolts${hat === 7 ? ' und die Weihnachtsmütze!' : hat === 8 ? ' und das Rentiergeweih!' : '!'}`;
}
