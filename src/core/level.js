// 107 bamboo poles and a bell. Plain data, no three.js: runs in node too.
export function rng(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const ZONES = [
  { name: 'The Quiet Grove', kanji: '竹林', at: 0 },
  { name: 'Wind', kanji: '風', at: 22 },
  { name: 'Dry Season', kanji: '枯竹', at: 44 },
  { name: 'Red Sun', kanji: '赤日', at: 66 },
  { name: 'Last Snow', kanji: '終雪', at: 88 },
];
// kind, distance, rise, turn (degrees), options. A small hop flies about 4.3 m, a big one 6.5, the dash adds about 3.
//   bam  plain pole            dry  breaks after one bounce     drum  throws you 5 m up
//   panda  it is a panda       wag  paper umbrella, wide        r  top radius
//   gate:t  bamboo fence at fraction t, only the blade gets through     lan:[[t,h]]  lantern: cut it and the dash is back
//   mv:[side|fwd|up, amplitude, period]
const P = [
  // 1. The Quiet Grove: learn hop, big hop, dash
  ['bam', 0.0, 0, 0, { r: 1.15 }], ['bam', 3.5, 0, 0, { r: 0.95 }], ['bam', 3.6, 0.2, 6, { r: 0.9 }], ['bam', 3.7, 0.3, 8, { r: 0.85 }], ['bam', 5.1, 0.4, 0, { r: 0.85 }], ['bam', 3.7, 0, -16], ['bam', 4.9, 1.6, -14], ['bam', 3.5, -0.4, 10],
  ['bam', 3.6, 0.1, 24], ['bam', 5.3, 0.2, 8], ['bam', 6.4, 0, 0, { gate: 0.5, r: 0.95 }], ['bam', 3.4, 0.3, -20], ['bam', 3.4, 0.3, -24], ['bam', 5.2, 1.7, -8], ['wag', 5.2, -0.8, 12], ['bam', 3.7, 0.2, 28], ['bam', 3.3, 0.3, 24],
  ['bam', 5.3, 0.4, -20], ['bam', 8.0, -0.6, -6, { r: 0.95 }], ['bam', 3.5, 0, -28], ['bam', 3.4, 0.4, -26], ['drum', 4.2, -1.2, 10],
  // 2. Wind: poles that move, lanterns
  ['bam', 4.8, 4.6, 14, { r: 0.95 }], ['bam', 3.6, 0, 20, { mv: ['side', 0.8, 3.4] }], ['bam', 3.6, 0.2, 10], ['bam', 5.6, 0, -20, { mv: ['side', 1.1, 3.6] }], ['bam', 3.4, 0, -20], ['bam', 9.6, 0, 0, { lan: [[0.5, 1.9]], r: 0.95 }], ['bam', 3.3, -0.4, -25], ['bam', 3.3, -0.4, -25], ['bam', 5.3, 1.2, 0, { mv: ['up', 0.8, 3.2] }], ['wag', 5.4, -1.2, 20],
  ['bam', 6.6, 0.2, 10, { gate: 0.45 }], ['bam', 3.4, 0.2, 30, { mv: ['side', 0.9, 2.9] }], ['bam', 3.4, 0.2, 25], ['bam', 5.3, 1.4, 0], ['bam', 7.8, -0.8, -20, { r: 0.95 }], ['bam', 3.2, 0, -35, { mv: ['side', 1.0, 2.8] }], ['bam', 3.6, 0, -15], ['bam', 5.8, 0.4, 10, { mv: ['fwd', 0.9, 3.2] }], ['bam', 10.0, 0, 6, { lan: [[0.48, 2]], r: 0.9 }], ['bam', 3.3, 0.3, 28], ['bam', 3.4, -0.5, 20], ['drum', 5.6, -2.4, 0],
  // 3. Dry Season: nothing holds twice
  ['bam', 4.8, 4.4, -16, { r: 0.85 }], ['dry', 3.4, -0.2, -16], ['dry', 3.4, -0.2, -20], ['dry', 3.4, -0.2, 14], ['bam', 5.7, 0.8, 20], ['dry', 5.6, 0, 10], ['dry', 3.2, 0.2, 30], ['bam', 3.4, 0.3, 20], ['bam', 7.8, -0.4, -20, { r: 0.9 }], ['dry', 3.3, 0, -30], ['wag', 5.6, 0.6, -10],
  ['dry', 6.5, 0, 0, { gate: 0.5 }], ['dry', 3.3, 0, 22], ['bam', 5.2, 1.6, 16, { mv: ['side', 1, 3] }], ['dry', 3.4, -1, -16], ['dry', 5.8, 0, -24], ['bam', 10.2, 0, 0, { lan: [[0.5, 2]] }], ['dry', 3.2, 0.2, 30], ['dry', 3.2, 0.2, 30], ['dry', 5.7, 0.4, -10], ['bam', 3.4, -0.6, -30], ['drum', 5.4, -2.6, 6],
  // 4. Red Sun: long flights and pandas
  ['bam', 5.0, 4.2, 14, { r: 0.8 }], ['panda', 5.4, -1.4, 0], ['bam', 6.6, 2.2, -14], ['bam', 3.3, 0, -26, { mv: ['side', 1.1, 2.6] }], ['dry', 5.7, 0.2, -16], ['bam', 14.2, -0.4, 0, { lan: [[0.33, 2], [0.66, 2.2]], r: 0.9 }], ['bam', 3.2, 0.2, 34], ['dry', 3.2, 0.2, 30], ['panda', 5.8, -0.8, 6], ['bam', 6.8, 2, -10, { gate: 0.5 }], ['dry', 3.3, -0.4, -26],
  ['bam', 8.4, -0.4, -16], ['bam', 3.3, 0, -24, { mv: ['up', 1, 2.6] }], ['dry', 5.7, 0, 12], ['bam', 10.4, 0.2, 8, { lan: [[0.5, 2]], gate: 0.8 }], ['dry', 3.2, 0, 34], ['bam', 3.3, 0.2, 24, { mv: ['side', 1.2, 2.5] }], ['bam', 5.4, 1.6, 0], ['panda', 5.8, -2.6, -20], ['bam', 6.8, 2, -14], ['dry', 3.3, -1, -20], ['drum', 5.4, -2.2, 0],
  // 5. Last Snow: everything, thinner
  ['bam', 5.0, 4.2, 10, { r: 0.72 }], ['bam', 3.3, 0, 22], ['dry', 3.3, 0.1, 20], ['bam', 5.8, 0, -10, { mv: ['side', 1.1, 2.6] }], ['bam', 14.4, 0, -6, { lan: [[0.33, 2], [0.66, 2.2]] }], ['dry', 3.2, 0, -32], ['dry', 3.2, 0, -30], ['bam', 8.4, 0, 0, { gate: 0.6 }], ['dry', 3.2, 0.2, 30], ['bam', 5.3, 1.6, 20], ['panda', 5.8, -2, 0],
  ['bam', 7.0, 2.2, -12, { mv: ['side', 0.9, 2.8] }], ['dry', 3.3, 0, -28], ['dry', 3.3, 0, 20], ['dry', 5.8, 0, 14], ['bam', 10.6, 0, 0, { lan: [[0.5, 2]], mv: ['side', 0.9, 3] }], ['dry', 3.2, 0.2, -20], ['dry', 5.9, 0.6, -8], ['bam', 18.4, 0, 0, { lan: [[0.25, 2], [0.5, 2.3], [0.75, 2.3]], r: 0.75 }],
  ['bell', 6.0, 0, 0, {}],
];
const RAD = (i) => (i < 22 ? 0.9 : i < 44 ? 0.8 : i < 66 ? 0.72 : i < 88 ? 0.65 : 0.58), D2R = Math.PI / 180;

export function buildLevel() {
  let a = 0, x = 0, z = 0, y = 6.2; const plats = [], lans = [], gates = [];
  P.forEach(([kind, d, dy, t, o = {}], i) => {
    a = a * 0.93 + t * D2R; const px = x, pz = z, py = y, sx = Math.sin(a), cz = -Math.cos(a); x += sx * d; z += cz * d; y += dy;
    const r = kind === 'drum' ? 1.15 : kind === 'wag' ? 1.35 : kind === 'panda' ? 0.95 : o.r ?? RAD(i);
    const p = { i, kind, r, x, z, y, bx: x, bz: z, by: y, dir: a, ox: 0, oz: 0, vx: 0, vz: 0, dip: 0, vd: 0, mv: o.mv, zone: 0, broken: false, hits: 0, ax: 0, az: 0, ay: 0, auto: kind === 'drum' ? 17.4 : kind === 'panda' ? 14.6 : 0, lans: [], gate: null };
    while (p.zone < 4 && i >= ZONES[p.zone + 1].at) p.zone++;
    if (o.mv) { const [k, A] = o.mv; if (k === 'side') { p.ax = cz * -A; p.az = sx * A; } else if (k === 'fwd') { p.ax = sx * A; p.az = cz * A; } else p.ay = A; }
    for (const [f, h] of o.lan || []) { const l = { x: px + sx * d * f, z: pz + cz * d * f, y: Math.max(py, y) + h, cut: false, i: lans.length, to: i, dir: a }; lans.push(l); p.lans.push(l); }
    if (o.gate) { const g = { x: px + sx * d * o.gate, z: pz + cz * d * o.gate, nx: sx, nz: cz, hw: 3.6, top: Math.max(py, y) + 7, cut: false, i: gates.length, to: i }; gates.push(g); p.gate = g; }
    plats.push(p);
  });
  // the ground climbs with the poles: a smoothed copy of their heights, 5.6 m lower
  const G = plats.map((p, i) => { let s = 0, w = 0; for (let k = -9; k <= 9; k++) { const q = plats[Math.max(0, Math.min(plats.length - 1, i + k))], u = Math.exp(-k * k / 24); s += q.y * u; w += u; } return s / w; }); plats.forEach((p, i) => { p.gy = G[i]; }); let need = 9; for (const p of plats) need = Math.min(need, p.y - p.gy); plats.forEach((p) => { p.gy += Math.min(-5.6, need - 4.4); });
  const ground = (x, z) => { let s = 0, w = 1e-9; for (const p of plats) { const d = ((p.bx - x) ** 2 + (p.bz - z) ** 2) / 90; const u = 1 / (1 + d) ** 4; s += p.gy * u; w += u; } return s / w; };
  // moving poles start in phase with the run, so every attempt is the same
  return { plats, lans, gates, ground, count: plats.length };
}
export function movePlat(p, t, dt) {
  const w = p.mv ? Math.sin(t * 6.2832 / p.mv[2] + p.i * 1.7) : 0; p.vx += (-70 * p.ox - 2.6 * p.vx) * dt; p.vz += (-70 * p.oz - 2.6 * p.vz) * dt; p.ox += p.vx * dt; p.oz += p.vz * dt; p.vd += (-300 * p.dip - 16 * p.vd) * dt; p.dip += p.vd * dt;
  p.x = p.bx + p.ax * w + p.ox; p.z = p.bz + p.az * w + p.oz; p.y = p.by + p.ay * w;
}
export function platAt(p, t) { const w = p.mv ? Math.sin(t * 6.2832 / p.mv[2] + p.i * 1.7) : 0; return [p.bx + p.ax * w, p.by + p.ay * w, p.bz + p.az * w]; }
