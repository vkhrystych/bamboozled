import * as THREE from 'three';
import { KINDS } from './kinds.js';

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const ZONES = [
  { name: 'GLAZED GOODS', sub: 'Section 1 · Structural donuts' },
  { name: 'BREAKFAST', sub: 'Section 2 · Unattended appliances' },
  { name: 'BAKERY', sub: 'Section 3 · Suspicious loaves' },
  { name: 'FAST FOOD', sub: 'Section 4 · Load-bearing burgers' },
  { name: 'DESSERTS', sub: 'Section 5 · Uncontrolled wobbling' },
];

// kind, distance to previous (m, centre to centre), rise (m, top to top), options
const PATH = [
  // --- 1. donuts
  ['donut', 0, 0, { skin: 0, s: 1.15 }],
  ['donut', 4.6, 1.6, { skin: 1, s: 1.1 }],
  ['donut', 4.8, 1.8, { skin: 2 }],
  ['donut', 5.0, 1.9, { skin: 3, dr: 1.2 }],
  ['donut', 5.0, 2.0, { skin: 0, dr: -1 }],
  ['donut', 5.2, 2.0, { skin: 4, s: 0.92 }],
  ['donut', 5.4, 2.1, { skin: 1, tilt: 0.16 }],
  ['donut', 5.4, 2.2, { skin: 2, s: 0.86, dr: 1.3 }],
  ['donut', 5.6, 2.0, { skin: 5, s: 0.95, move: { ax: 'r', amp: 1.1, per: 4 } }],
  ['donut', 5.4, 2.3, { skin: 3, s: 0.84 }],
  // --- 2. breakfast
  ['pancake', 5.4, 2.0, { zone: 1 }],
  ['waffle', 5.2, 1.9, {}],
  ['egg', 5.6, 1.9, {}],
  ['toaster', 5.4, 1.6, {}],
  ['pancake', 5.2, 5.2, { s: 0.92 }],
  ['bacon', 5.4, 1.8, { spin: 0.25 }],
  ['butter', 5.2, 1.8, {}],
  ['waffle', 5.4, 2.0, { s: 0.8, tilt: 0.12 }],
  ['egg', 5.8, 1.9, { dr: 1.2 }],
  ['toaster', 5.2, 1.7, {}],
  // --- 3. bakery
  ['loaf', 5.4, 5.4, { zone: 2, skin: 0 }],
  ['loaf', 5.0, 1.8, { skin: 1 }],
  ['croissant', 5.2, 1.9, {}],
  ['baguette', 5.6, 1.9, { turn: 1.57 }],
  ['corgi', 5.2, 1.1, {}],
  ['loaf', 5.2, 5.3, { skin: 2 }],
  ['cookie', 5.4, 1.8, {}],
  ['baguette', 5.8, 1.9, { spin: 0.5 }],
  ['loaf', 5.4, 2.0, { skin: 0, dr: 1 }],
  ['corgi', 5.2, 1.1, { skin: 1 }],
  // --- 4. fast food
  ['fries', 5.4, 5.2, { zone: 3 }],
  ['burger', 5.2, 1.7, {}],
  ['nugget', 5.4, 1.9, {}],
  ['onion', 5.4, 1.8, {}],
  ['cheese', 7.2, 1.7, {}],
  ['pizza', 7.4, 1.8, { turn: 3.14 }],
  ['hotdog', 5.6, 1.8, { turn: 1.57 }],
  ['nugget', 5.4, 2.0, { move: { ax: 't', amp: 1.0, per: 3.6 } }],
  ['burger', 5.8, 1.9, { s: 1 }],
  ['onion', 5.6, 2.0, { tilt: 0.12 }],
  ['soda', 5.3, 1.1, {}],
  // --- 5. desserts
  ['jelly', 5.4, 7.6, { zone: 4, skin: 0, s: 1.1 }],
  ['macaron', 5.6, 3.4, { skin: 0 }],
  ['macaron', 5.4, 2.0, { skin: 1, move: { ax: 'y', amp: 0.7, per: 3.4 } }],
  ['mallow', 5.4, 1.8, {}],
  ['scoop', 5.4, 1.8, {}],
  ['cupcake', 5.6, 1.9, {}],
  ['jelly', 5.4, 1.6, { skin: 1 }],
  ['cookie', 5.6, 3.4, {}],
  ['macaron', 5.6, 2.0, { skin: 2, move: { ax: 't', amp: 1.3, per: 4 } }],
  ['scoop', 5.6, 1.8, { skin: 1 }],
  ['jelly', 5.4, 1.5, { skin: 2, s: 0.95 }],
  ['cake', 7.6, 3.6, { final: true }],
];

export function buildLevel() {
  const plats = [], R0 = 10; let ang = 0, top = 1.35, zone = 0, prev = null;
  PATH.forEach(([kind, dist, dy, o], i) => {
    const def = KINDS[kind](o); if (o.zone != null) zone = o.zone;
    let r = R0 + (o.dr || 0) - (i > 44 ? (i - 44) * 0.22 : 0);
    if (prev) { // law of cosines: angle that gives the wanted centre distance between two radii
      if (o.final) r = 0; else { const c = (r * r + prev.r * prev.r - dist * dist) / (2 * r * prev.r); ang += Math.acos(Math.min(1, c)); }
    }
    top += dy;
    const base = new THREE.Vector3(Math.cos(ang) * r, top - def.top, Math.sin(ang) * r);
    // local -z points back at the previous platform, +z onward, unless "turn" says otherwise
    const yaw = -ang + (o.turn || 0);
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    if (o.tilt) q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang)), o.tilt));
    const p = { i, kind, zone, def, opt: o, r, ang, base, baseQ: q, pos: base.clone(), quat: q.clone(), inv: q.clone().invert(), vel: new THREE.Vector3(), shape: { prims: def.prims, holes: def.holes }, bound: Math.max(def.rad, def.top, def.bot) + 0.3, off: 0, dead: 0, topY: top, landed: false };
    plats.push(p); prev = p;
  });
  const cake = plats[plats.length - 1], height = cake.topY;
  // the leaning tower of dirty dishes the path winds around
  const rand = rng(77), tower = []; let y = 0, last = '';
  const T = { plates: [4.1, 1.5], bowl: [3.5, 1.9], mug: [2.5, 3.2], pot: [3.4, 3.1], teapot: [2.9, 3.0], pan: [3.9, 0.9], jar: [2.3, 4.2], cups: [2.0, 2.4], stand: [3.8, 2.2] };
  const names = Object.keys(T), end = cake.pos.y - cake.def.bot;
  while (y < end - 0.6) {
    let t = names[(rand() * names.length) | 0]; if (t === last) continue;
    if (y === 0) t = 'pot';
    let [rad, h] = T[t]; const left = end - y; if (left < 5) { t = 'stand'; h = left; } else if (left - h < 1.5) h = left - 1.6;
    const lean = y / end; tower.push({ t, r: rad * (0.92 + rand() * 0.16), h, y, x: Math.sin(y * 0.11) * 0.7 * (1 - lean ** 6), z: Math.cos(y * 0.083 + 1) * 0.7 * (1 - lean ** 6), rot: rand() * 6.28, tint: rand(), tilt: 0 });
    y += h; last = t;
  }
  const s = plats[0];
  const start = new THREE.Vector3(Math.cos(s.ang - 0.52) * s.r, 0, Math.sin(s.ang - 0.52) * s.r);
  return { plats, tower, height, start, tableR: 46 };
}

export function movePlatform(p, t, dt) {
  const m = p.opt.move; const ox = p.pos.x, oy = p.pos.y - (p.off0 || 0), oz = p.pos.z;
  p.pos.copy(p.base);
  if (m) {
    const s = Math.sin((t / m.per) * Math.PI * 2 + p.i) * m.amp;
    if (m.ax === 'y') p.pos.y += s; else if (m.ax === 'r') { p.pos.x += Math.cos(p.ang) * s; p.pos.z += Math.sin(p.ang) * s; } else { p.pos.x -= Math.sin(p.ang) * s; p.pos.z += Math.cos(p.ang) * s; }
  }
  if (p.opt.spin) { p.quat.setFromAxisAngle(UP, p.opt.spin * t + p.i).multiply(p.baseQ); p.inv.copy(p.quat).invert(); }
  if (dt > 0) p.vel.set((p.pos.x - ox) / dt, (p.pos.y - oy) / dt, (p.pos.z - oz) / dt);
  p.pos.y += p.off; p.off0 = p.off;
}
const UP = new THREE.Vector3(0, 1, 0);
