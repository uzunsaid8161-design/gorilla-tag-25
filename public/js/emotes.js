// Gesten der Bots. Hände und Kopf werden relativ zur Blickrichtung gestellt.
import * as THREE from 'three';
const UP = new THREE.Vector3(0, 1, 0), tilt = new THREE.Quaternion(), e = new THREE.Euler();
const sin = Math.sin, abs = Math.abs, max = Math.max;

// jede Geste: Dauer und Funktion(t) => { l, r: Hand [x,y,z] zum Kopf, y: Höhe, pitch, roll, spin }
const EMOTES = {
  drum:   [2.2, t => ({ l: [-.14, -.34, -.3 - max(0, sin(t * 16)) * .14], r: [.14, -.34, -.3 - max(0, -sin(t * 16)) * .14] })],
  dance:  [3.5, t => ({ l: [-.5, -.1 + sin(t * 8) * .3, -.2], r: [.5, -.1 - sin(t * 8) * .3, -.2], y: abs(sin(t * 8)) * .14, roll: sin(t * 4) * .3 })],
  laugh:  [2.4, t => ({ l: [-.2, -.55, -.3], r: [.2, -.55, -.3], y: abs(sin(t * 18)) * .06, pitch: .45 + sin(t * 18) * .1 })],
  jump:   [2.4, t => ({ l: [-.45, .25, -.1], r: [.45, .25, -.1], y: abs(sin(t * 5)) * .7 })],
  spin:   [1.8, t => ({ l: [-.65, -.25, 0], r: [.65, -.25, 0], spin: t * Math.PI * 2 / .9 })],
  wave:   [2.5, t => ({ l: [-.36, -.75, -.34], r: [.45 + sin(t * 12) * .18, .25, -.2], roll: -.12 })],
  scratch:[2.8, t => ({ l: [-.36, -.75, -.34], r: [.2 + sin(t * 20) * .04, .2, -.05], roll: .25 })],
  clap:   [2.2, t => { const g = abs(sin(t * 11)) * .2 + .03; return { l: [-g, -.15, -.4], r: [g, -.15, -.4] }; }],
  sleep:  [5,   t => ({ l: [-.3, -.6, -.3], r: [.3, -.6, -.3], y: -.25 + sin(t * 2) * .03, pitch: -.5, roll: .35 })],
  roar:   [1.8, t => ({ l: [-.6, .05 + sin(t * 40) * .03, -.3], r: [.6, .05 - sin(t * 40) * .03, -.3], y: .12, pitch: .5, roll: sin(t * 35) * .08 })]
};
export function emote(n, name) {
  const pool = n.isMonster ? ['roar'] : ['drum', 'dance', 'laugh', 'jump', 'spin', 'wave', 'scratch', 'clap', 'sleep'];
  n.emote = { name: name || pool[Math.random() * pool.length | 0], t: 0 };
}
export function animateEmote(n, dt) {
  if (!n.emote) { if ((n.nextEmote = (n.nextEmote ?? 2 + Math.random() * 6) - dt) <= 0) { emote(n); n.nextEmote = 6 + Math.random() * 8; } return; }
  const [length, pose] = EMOTES[n.emote.name], t = (n.emote.t += dt);
  if (t > length) return void (n.emote = null);
  const p = pose(t), blend = Math.min(1, t * 5, (length - t) * 5);     // weich ein- und ausblenden
  if (p.spin) n.q.multiply(tilt.setFromAxisAngle(UP, p.spin));
  n.head.y += (p.y || 0) * blend;
  [p.l, p.r].forEach((h, i) => {
    const goal = new THREE.Vector3(...h).multiplyScalar(n.size).applyQuaternion(n.q).add(n.head);
    n.hands[i].p.lerp(goal, blend); n.hands[i].q.copy(n.q);
  });
  n.q.multiply(tilt.setFromEuler(e.set((p.pitch || 0) * blend, 0, (p.roll || 0) * blend)));
}
