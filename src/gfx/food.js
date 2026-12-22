import * as THREE from 'three';
import { TAU, lerp, clamp, ss, mix, noise, surf, paint, at, join, profile, rev, coat, drips, rbox, loft, tube, ball, disc, scatter, laid } from './geo.js';
import { rng } from '../core/level.js';

const GLOSS = { gloss: 0.85, tight: 0.955, rim: 0.3 }, MATTE = { gloss: 0, rim: 0.2 }, SOFTG = { gloss: 0.3, tight: 0.93, rim: 0.22 };
const SPRK = [0xff4f8b, 0xffd23f, 0x3ecbff, 0x7be04b, 0xffffff, 0xff8a2b];
const sprinkle = (c, l = 0.15, r = 0.036) => paint(loft(8, (v) => { const e = Math.sqrt(clamp(1 - (2 * v - 1) ** 4)); return { c: [0, 0, (v - 0.5) * l], rx: r * e, ry: r * e }; }, 10), c);

// sprinkles spread over a coat
function onCoat(f, a0, s0, s1, n, seed, mk, lift = 0.09) {
  const r = rng(seed), out = [];
  for (let i = 0; i < n; i++) { const a = r() * TAU, s = lerp(s0, s1, r()), q = f(s), R = q[0] + q[2] * lift, p = [Math.cos(a) * R, q[1] + q[3] * lift, Math.sin(a) * R], nn = [Math.cos(a) * q[2], Math.max(0.05, q[3]), Math.sin(a) * q[2]]; out.push({ g: laid(mk(i, r), p, nn, r() * TAU), p, rnd: r() }); }
  return scatter(out);
}
const crust = (x, y, z, k = 0) => noise(x * 3, y * 3, z * 3 + k) * 0.5 + 0.5;

const B = {
  donut(o) {
    const s = o.s || 1, sk = o.skin || 0, f = profile(1.24 * s, 0.94 * s, 0.5, 0.26);
    const dough = paint(rev(f, { bump: (a, S, y) => 0.012 * noise(Math.cos(a) * 3, y * 4, Math.sin(a) * 3) - 0.03 * Math.exp(-((y / 0.07) ** 2)) }), (x, y, z) => { const b = Math.exp(-(((y + 0.02) / 0.13) ** 2)); return mix(mix(0xe8973a, 0xc96f22, ss(0, -0.45, y)), 0xffe0a0, b * 0.95); });
    const cols = [0xff7fb6, 0x6b3320, 0xfff3e2, 0x5cc8f2, 0xa6e06a, 0xffd64a], c = cols[sk], d1 = drips(sk * 7 + 3, 10, 0.34 * s), d2 = drips(sk * 5 + 11, 6, 0.16 * s);
    const icing = paint(coat(f, (a) => -(0.9 * s + d2(a)), (a) => 0.98 * s + d1(a), 0.085), c);
    const parts = [[dough, SOFTG], [icing, { ...GLOSS, jelly: 0.05 }]];
    if (sk === 0 || sk === 2) parts.push([onCoat(f, 0, -0.75 * s, 0.98 * s, 130, sk + 2, (i) => sprinkle(SPRK[i % 6])), { gloss: 0.4, tight: 0.9, ink: 0.55 }]);
    if (sk === 1) parts.push([onCoat(f, 0, -0.75 * s, 0.95 * s, 110, 8, (i) => sprinkle([0xffffff, 0xffc6dd, 0xffe9a8][i % 3], 0.13)), { gloss: 0.4, tight: 0.9, ink: 0.5 }]);
    if (sk === 4) parts.push([onCoat(f, 0, -0.7 * s, 0.85 * s, 60, 4, (i, r) => paint(ball(0.07 + r() * 0.04, 1.2, 0.7, 0.8, 8), mix(0xc98b4a, 0x7d4a1e, r()))), { ...SOFTG, ink: 0.6 }]);
    if (sk === 3 || sk === 5) { // zigzag drizzle
      const pts = []; for (let i = 0; i <= 44; i++) { const a = (i / 44) * TAU, q = f((i % 2 ? 0.8 : -0.66) * s); pts.push([Math.cos(a) * (q[0] + q[2] * 0.09), q[1] + q[3] * 0.1 + 0.015, Math.sin(a) * (q[0] + q[2] * 0.09)]); }
      parts.push([paint(tube(pts, 0.05 * s, 8), sk === 3 ? 0xffffff : 0x5a2a18), { ...GLOSS, ink: 0.7 }]);
    }
    return parts;
  },
  pancake(o) {
    const s = o.s || 1, g = [], r = rng(5);
    for (let i = 0; i < 3; i++) { const R = 1.75 * s - (i === 2 ? 0 : 0.03 + r() * 0.05), f = profile(0, R, 0.205, 0.17), y = -0.4 + i * 0.4; g.push(paint(at(rev(f, { bump: (a) => 0.02 * Math.sin(a * 5 + i * 2) }), (r() - 0.5) * 0.12 * (2 - i), y, (r() - 0.5) * 0.12 * (2 - i)), (x, yy, z) => { const h = Math.abs(yy - y) / 0.2, e = Math.hypot(x, z) / R; return h > 0.72 ? mix(0xd98a3a, 0xb8641f, crust(x, 0, z, i) * (1 - ss(0.75, 1, e))) : 0xffdf9e; })); }
    const f = profile(0, 1.75 * s, 0.6, 0.17), d = drips(o.s ? 21 : 9, 8, 0.85), syrup = paint(coat(f, () => 0, (a) => 1.32 * s + 0.16 * Math.sin(a * 3 + 1) + d(a), 0.06), 0xb4530f);
    const butter = paint(at(rbox(0.3, 0.12, 0.3, 0.06, 5), 0.75 * s, 0.76, 0.5 * s, 0, 0.5, 0.06), 0xffe768);
    return [[join(g), SOFTG], [syrup, { gloss: 1, tight: 0.94, rim: 0.4, jelly: 0.35 }], [butter, SOFTG]];
  },
  egg() {
    const pan = paint(rev(profile(0, 2.3, 0.1, 0.09), { y: -0.26 }), 0x3b3f4d), rim = paint(at(rev(profile(2.3, 0.09, 0.26, 0.08)), 0, -0.1, 0), 0x4b5061);
    const handle = paint(loft(20, (v) => ({ c: [0, -0.05 + v * 0.35, 0], rx: 0.2 + 0.08 * Math.sin(v * 3), ry: 0.1, e: 3 })), 0xd8432f);
    const h2 = paint(loft(24, (v) => { const e = Math.sqrt(clamp(1 - Math.abs(2 * v - 1) ** 10)); return { c: [0, 0.02 + 0.32 * v, 2.3 + v * 2.2], rx: (0.2 + 0.07 * v) * e, ry: 0.11 * e, e: 3 }; }), (x, y, z) => (z < 2.8 ? 0x8d93a5 : 0xd8432f)); at(h2, 0, 0, 0, 0, Math.PI / 2, 0);
    const white = surf(96, 34, (u, v, q) => { const a = u * TAU, R = 1.88 + 0.13 * Math.sin(a * 3 + 1) + 0.09 * Math.sin(a * 7), k = v < 0.8 ? v / 0.8 : 1, e = v < 0.8 ? 0 : (v - 0.8) / 0.2, r = R * k; q[0] = Math.cos(a) * (r + 0.05 * Math.sin(e * 3.1)); q[1] = 0.16 + 0.05 * Math.sin(a * 5 + r * 3) * k + 0.16 * Math.exp(-((r / 0.95) ** 4)) - e * 0.33; q[2] = Math.sin(a) * (r + 0.05 * Math.sin(e * 3.1)); }, { cu: true, up: true });
    paint(white, (x, y, z) => { const r = Math.hypot(x, z), k = ss(1.72, 1.95, r + 0.08 * noise(x * 4, 0, z * 4)); return mix(0xfffdf6, 0xe0a25a, k * 0.8); });
    const yolk = paint(at(ball(0.8, 1, 0.6, 1, 40), 0, 0.12, 0), 0xffb41f);
    return [[join(pan, rim), { gloss: 0.4, tight: 0.95 }], [join(h2), SOFTG], [white, SOFTG], [yolk, { gloss: 1, tight: 0.94, rim: 0.4, jelly: 0.3 }]];
  },
  toaster() {
    const c = 0x4fc7bd, body = paint(rbox(1.55, 1.05, 1.05, 0.38, 12), (x, y) => (Math.abs(y + 0.55) < 0.1 ? 0xf7f2e4 : c)), slot = paint(at(rbox(1.36, 0.06, 0.92, 0.05, 6), 0, 1.03, 0), 0x3a2b33);
    const bits = [paint(at(rbox(0.08, 0.5, 0.09, 0.03, 3), 1.56, 0.1, 0), 0x3a2b33), paint(at(rbox(0.16, 0.1, 0.28, 0.08, 3), 1.7, 0.42, 0), 0xe8503a), paint(at(disc(0.24, 0.07, 0.05, { nu: 28, nv: 24 }), -0.85, -0.1, -1.08, Math.PI / 2), 0xf7f2e4), paint(at(rbox(0.03, 0.05, 0.1, 0.02, 2), -0.85, -0.02, -1.16, Math.PI / 2), 0x3a2b33)];
    for (const [x, z] of [[1.1, 0.65], [-1.1, 0.65], [1.1, -0.65], [-1.1, -0.65]]) bits.push(paint(at(rbox(0.18, 0.14, 0.18, 0.06, 2), x, -1.08, z), 0x3a2b33));
    const toast = (z) => paint(at(rbox(1.22, 0.85, 0.36, 0.14, 14, (p, i) => { const y = p[i + 1]; p[i] *= y > 0.3 ? 1.03 : 0.97; }), 0, 0.6, z), (x, y, zz) => { const e = Math.max(Math.abs(x) / 1.22, (y - 0.6) / 0.85, 0); return mix(0xf3c070, 0x9c5a22, ss(0.72, 0.95, e) + 0.25 * noise(x * 4, y * 4, zz)); });
    const face = [paint(at(ball(0.09, 1, 1.4, 0.5, 12), -0.3, 0.25, -1.06), 0x2b1220), paint(at(ball(0.09, 1, 1.4, 0.5, 12), 0.3, 0.25, -1.06), 0x2b1220), paint(tube([[-0.14, 0.02, -1.07], [0, -0.05, -1.08], [0.14, 0.02, -1.07]], 0.03), 0x2b1220)];
    return [[join(body), { gloss: 0.9, tight: 0.95, rim: 0.35 }], [join(slot, bits), SOFTG], [join(face), { ...MATTE, ink: 0 }], [join(toast(-0.44), toast(0.44)), { ...SOFTG, tag: 'toast' }]];
  },
  waffle(o) {
    const s = o.s || 1, W = 1.9 * s, g = [paint(at(rbox(W, 0.17, W, 0.14, 12), 0, -0.09, 0), (x, y, z) => (y > 0.02 ? 0xc9762b : 0xf0ae55))], n = 6;
    for (let i = 0; i <= n; i++) { const t = -W + 0.13 + (i / n) * (2 * W - 0.26); g.push(paint(at(rbox(0.11, 0.17, W - 0.02, 0.07, 14), t, 0.09, 0), 0xf5bd62), paint(at(rbox(W - 0.02, 0.17, 0.11, 0.07, 14), 0, 0.09, t), 0xf5bd62)); }
    const cream = paint(at(surf(48, 30, (u, v, q) => { const a = u * TAU, r = 0.42 * Math.sqrt(clamp(1 - v)) * (1 + 0.16 * Math.cos(a * 6 + v * 7)); q[0] = Math.cos(a) * r; q[1] = v * 0.62; q[2] = Math.sin(a) * r; }, { cu: true }), W * 0.55, 0.24, W * 0.55), 0xfffaf0), berry = paint(at(ball(0.2, 1, 1.15, 1, 18), W * 0.55, 0.86, W * 0.55), 0xe32b3c);
    return [[join(g), SOFTG], [cream, SOFTG], [berry, GLOSS]];
  },
  bacon() {
    const wave = (z) => 0.13 * Math.sin(z * 3.1), g = loft(90, (v) => { const z = (v - 0.5) * 5.6, e = Math.sqrt(clamp(1 - Math.abs(2 * v - 1) ** 24)); return { c: [0.07 * Math.sin(z * 2.3), wave(z), z], rx: (1.15 + 0.05 * Math.sin(z * 5)) * e, ry: 0.13 * e, e: 5 }; }, 56);
    return [[paint(g, (x, y, z) => { const t = x + 0.09 * Math.sin(z * 2.3) + 0.05 * Math.sin(z * 6); const w = Math.sin(t * 6.2 + 0.6); return w > 0.35 ? 0xffd9b0 : w > -0.2 ? 0xe5654a : 0xa52a24; }), { gloss: 0.7, tight: 0.94, rim: 0.3 }]];
  },
  butter() {
    const b = paint(rbox(1.5, 0.6, 1.9, 0.13, 18), 0xffe45e), foil = paint(at(rbox(1.56, 0.38, 1.2, 0.06, 14, (p, i) => { const x = p[i], z = p[i + 2]; if (z < -1.0) p[i + 2] += 0.14 * Math.sin(x * 11); p[i + 1] += 0.012 * Math.sin(x * 23 + z * 17); }), 0, -0.26, 0.76), (x, y, z) => (Math.abs(z - 0.9) < 0.16 ? 0x3e7bd6 : 0xe9eef7));
    return [[b, { gloss: 0.7, tight: 0.95, jelly: 0.15, rim: 0.35 }], [foil, { gloss: 0.9, tight: 0.93 }]];
  },
  loaf(o) {
    const sk = o.skin || 0, base = [0xe09a4a, 0x7a4526, 0xf0b866][sk], dark = [0xa85a1f, 0x4a2514, 0xb8702a][sk], cut = [0xffe2ad, 0xc98d57, 0xfff0c8][sk];
    const g = rbox(1.45, 0.8, 2.0, 0.42, 28, (p, i) => { const y = p[i + 1], z = p[i + 2]; if (y > 0) { p[i] *= 1 + 0.08 * ss(0, 0.4, y); const w = sk === 2 ? Math.cos(z * 6.2) * 0.07 : -0.09 * Math.exp(-((Math.abs((((z + p[i] * 0.35) * 1.15 + 8.5) % 1) - 0.5) / 0.13) ** 2)); p[i + 1] += w * ss(0.2, 0.75, y); } });
    paint(g, (x, y, z) => { if (sk !== 2) { const t = Math.abs((((z + x * 0.35) * 1.15 + 8.5) % 1) - 0.5); if (y > 0.42 && t < 0.13 && Math.abs(x) < 1.15) return cut; } return mix(y < -0.55 ? dark : base, dark, 0.55 * ss(0.1, 0.8, y) * crust(x, y, z)); });
    const parts = [[g, { ...SOFTG, gloss: 0.45 }]];
    if (sk === 1) { const r = rng(3), it = []; for (let i = 0; i < 44; i++) { const x = (r() - 0.5) * 2.2, z = (r() - 0.5) * 3.3, y = 0.8; it.push({ g: laid(paint(ball(0.06, 1.7, 0.6, 1, 8), 0xf6dfae), [x, y, z], [x * 0.4, 1, 0], r() * 6), p: [x, y, z], rnd: r() }); } parts.push([scatter(it), { ...MATTE, ink: 0.5 }]); }
    return parts;
  },
  corgi(o) { // looks like a loaf from a distance. is not a loaf
    const fur = o.skin ? 0xd98a45 : 0xf2a03c, wh = 0xfff8ea;
    const body = paint(rbox(1.0, 0.8, 1.55, 0.6, 24, (p, i) => { const z = p[i + 2]; p[i] *= 1 + 0.07 * Math.cos(z * 1.6); }), (x, y, z) => (y < -0.42 + 0.06 * Math.sin(z * 9) ? wh : z > 1.0 && Math.abs(x) < 0.5 ? wh : fur));
    const fluff = (s) => paint(at(ball(0.62, 0.84, 1.0, 0.62, 30), s * 0.42, -0.06, -1.36), (x, y, z) => (Math.hypot(x - s * 0.3, (y + 0.22) * 0.95) < 0.5 + 0.035 * Math.sin(Math.atan2(y, x) * 14) ? wh : fur));
    const tail = paint(at(ball(0.2, 0.9, 0.8, 1, 16), 0, 0.55, -1.62), fur), feet = [];
    for (const s of [1, -1]) { feet.push(paint(at(ball(0.25, 1, 1.2, 0.75, 18), s * 0.62, -0.7, -1.62), wh)); feet.push(paint(at(ball(0.12, 1.2, 1, 0.4, 12), s * 0.62, -0.74, -1.79), 0xff9fae)); for (const k of [-1, 0, 1]) feet.push(paint(at(ball(0.05, 1, 1, 0.5, 8), s * 0.62 + k * 0.1, -0.55, -1.8), 0xff9fae)); feet.push(paint(at(ball(0.24, 1, 0.8, 1.5, 16), s * 0.55, -0.78, 1.55), wh)); }
    const head = [paint(at(ball(0.66, 1.04, 0.9, 0.95, 32), 0, 0, 0), (x, y, z) => (Math.abs(x) < 0.13 + 0.3 * ss(0.15, -0.3, y) && z > 0 ? wh : y < -0.3 ? wh : fur)), paint(at(ball(0.3, 1, 0.75, 1.1, 20), 0, -0.16, 0.6), wh), paint(at(ball(0.11, 1.2, 0.85, 0.8, 12), 0, -0.02, 0.9), 0x2b1220)];
    for (const s of [1, -1]) { head.push(paint(at(ball(0.42, 0.62, 1.15, 0.28, 20), s * 0.44, 0.62, -0.05, 0, 0, -s * 0.3), fur), paint(at(ball(0.3, 0.55, 1.1, 0.2, 16), s * 0.44, 0.6, 0.07, 0, 0, -s * 0.3), 0xffb7a8), paint(at(ball(0.085, 1, 1.25, 0.6, 12), s * 0.26, 0.12, 0.56), 0x2b1220)); }
    const tongue = paint(at(ball(0.16, 0.85, 0.35, 1.2, 14), 0, -0.36, 0.72, 0.6), 0xff6f86);
    return [[join(body, fluff(1), fluff(-1), tail, ...feet), { ...MATTE, rim: 0.32 }], [join(...head, tongue), { ...MATTE, rim: 0.3, tag: 'corgihead' }]];
  },
  baguette() {
    const g = loft(110, (v) => { const z = (v - 0.5) * 6.4, e = clamp(1 - Math.abs(2 * v - 1) ** 7) ** 0.5, k = Math.abs((((z * 1.05 + 9.5) % 1) + 1) % 1 - 0.5); return { c: [0, -0.02, z], rx: 1.32 * e, ry: (0.57 - 0.05 * Math.exp(-((k / 0.14) ** 2))) * e, e: 3.2 }; }, 48);
    return [[paint(g, (x, y, z) => { const k = Math.abs((((z + x * 0.7) * 1.05 + 9.5) % 1 + 1) % 1 - 0.5); return y > 0.18 && k < 0.15 && Math.abs(z) < 2.9 ? 0xffe6b4 : mix(0xe2973f, 0xa9601f, crust(x, y, z) * 0.7 + (Math.abs(z) > 2.8 ? 0.5 : 0)); }), { ...SOFTG, gloss: 0.4 }]];
  },
  croissant() {
    const n = 9, g = loft(180, (v) => { const a = lerp(-1.25, 1.25, v), R = 1.45, seg = v * n, f = seg - Math.floor(seg), k = clamp(1 - Math.abs(2 * v - 1) ** 2.4) ** 0.62, step = 1 + 0.13 * (v < 0.5 ? f : 1 - f) - 0.02; return { c: [Math.sin(a) * R, -0.02 + 0.06 * k, Math.cos(a) * R - 0.98], rx: 0.88 * k * step, ry: 0.62 * k * step, ang: a + Math.PI / 2, e: 2.2 }; }, 40);
    return [[paint(g, (x, y, z) => { const v = (Math.atan2(x, z + 0.98) + 1.25) / 2.5, s = v * n, f = s - Math.floor(s), q = v < 0.5 ? f : 1 - f; return mix(0xf6c069, 0xa65a1c, q * 0.95 + 0.12 * noise(x * 5, y * 5, z * 5)); }), { gloss: 0.6, tight: 0.93, rim: 0.3 }]];
  },
  cookie() {
    const f = profile(0, 1.42, 0.2, 0.15), g = paint(rev(f, { bump: (a, s, y) => 0.035 * noise(Math.cos(a) * s * 3, y, Math.sin(a) * s * 3) + 0.03 * Math.sin(a * 9) }), (x, y, z) => mix(0xe3a35c, 0xb87433, crust(x, y, z) * 0.7 + ss(1.1, 1.45, Math.hypot(x, z)) * 0.4)), r = rng(12), ch = [];
    for (let i = 0; i < 17; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 1.15; ch.push(paint(at(ball(0.13 + r() * 0.05, 1, 0.6, 1, 10), Math.cos(a) * d, 0.2, Math.sin(a) * d, 0, r() * 3), 0x4a2212)); }
    const cr = []; for (let k = 0; k < 4; k++) { let a = k * 1.7 + 0.4, x = 0.1, z = 0.05; const pts = [[x, 0.21, z]]; for (let i = 0; i < 5; i++) { x += Math.cos(a) * 0.27; z += Math.sin(a) * 0.27; a += (r() - 0.5) * 1.5; pts.push([x, 0.225, z]); } cr.push(paint(tube(pts, 0.03, 5), 0x7a4319)); }
    return [[g, SOFTG], [join(ch), { ...GLOSS, ink: 0.6 }], [join(cr), { ...MATTE, ink: 0 }]];
  },
  burger() {
    const bun = (x, y, z) => mix(0xf0a848, 0xc8701f, ss(0.3, 1.1, y) * 0.7 + 0.15 * noise(x * 2, y, z * 2)), g = [];
    g.push(paint(at(rev(profile(0, 1.7, 0.26, 0.2)), 0, -0.88, 0), 0xefac52));
    const top = paint(surf(72, 44, (u, v, q) => { const a = u * TAU, t = v < 0.82 ? v / 0.82 : 1, w = v < 0.82 ? 0 : (v - 0.82) / 0.18, r = v < 0.82 ? 1.84 * Math.sin(t * 1.5708) : 1.84 * (1 - 0.5 * w * w) * Math.cos(w * 0.25); q[0] = Math.cos(a) * r; q[1] = (v < 0.82 ? 0.27 + 0.88 * Math.cos(t * 1.5708) ** 0.45 : 0.27 - 0.13 * Math.sin(w * 1.57)); q[2] = Math.sin(a) * r; }, { cu: true }), bun);
    const patty = paint(at(rev(profile(0, 1.78, 0.21, 0.17), { bump: (a, s) => 0.04 * noise(Math.cos(a) * 6, s * 4, Math.sin(a) * 6) }), 0, -0.45, 0), (x, y, z) => mix(0x6b3320, 0x47200f, crust(x * 2, y * 2, z * 2)));
    const cheese = paint(surf(80, 20, (u, v, q) => { const a = u * TAU, sq = 1.86 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.75, r = sq * v, o = Math.max(0, r - 1.72); q[0] = Math.cos(a) * Math.min(r, 1.72 + o * 0.45); q[1] = -0.2 - o * 1.1; q[2] = Math.sin(a) * Math.min(r, 1.72 + o * 0.45); }, { cu: true, up: true }), 0xffc21f);
    const lettuce = paint(surf(180, 12, (u, v, q) => { const a = u * TAU, r = 0.6 + v * 1.38 + 0.07 * Math.sin(a * 17), w = v ** 3; q[0] = Math.cos(a) * r; q[1] = 0.02 + w * (0.13 * Math.sin(a * 23) + 0.05 * Math.sin(a * 9)) - w * 0.08; q[2] = Math.sin(a) * r; }, { cu: true, up: true }), (x, y, z) => mix(0x9be04a, 0x4fae2c, 1 - ss(1.4, 1.95, Math.hypot(x, z))));
    const tom = [0, 1, 2].map((i) => paint(at(rev(profile(0, 0.95, 0.09, 0.07), { nu: 40, nv: 30 }), Math.cos(i * 2.1) * 0.82, 0.13, Math.sin(i * 2.1) * 0.82), 0xe8382c));
    const r = rng(6), se = []; for (let i = 0; i < 90; i++) { const a = r() * TAU, t = Math.sqrt(r()) * 1.1, R = 1.84 * Math.sin(t), y = 0.27 + 0.88 * Math.cos(t) ** 0.45, p = [Math.cos(a) * R, y, Math.sin(a) * R]; se.push({ g: laid(paint(ball(0.055, 0.8, 0.5, 1.5, 8), 0xfff2cf), p, [Math.cos(a) * Math.sin(t) * 0.8, Math.cos(t) + 0.1, Math.sin(a) * Math.sin(t) * 0.8], r() * 6), p, rnd: r() }); }
    return [[join(...g, top), { gloss: 0.55, tight: 0.94, rim: 0.3 }], [patty, SOFTG], [join(cheese, lettuce), { ...SOFTG, side: 2 }], [join(tom), GLOSS], [scatter(se), { ...SOFTG, ink: 0.5 }]];
  },
  fries() {
    const box = rbox(1.75, 0.95, 1.6, 0.12, 16, (p, i) => { const y = p[i + 1], k = 0.88 + 0.12 * (y + 0.95) / 1.9; p[i] *= k; p[i + 2] *= k; if (y > 0.5 && Math.abs(p[i + 2]) > 1.3) p[i + 1] -= 0.42 * Math.cos(p[i] / 1.75 * 1.4); });
    paint(at(box, 0, -0.35, 0), (x, y, z) => (Math.abs(z) > 1.2 && Math.hypot(x, y + 0.6) < 0.5 ? 0xffd23f : Math.abs((x + 4) % 0.6 - 0.3) < 0.12 && Math.abs(z) > 1.1 ? 0xff6a5a : 0xe02c2f));
    const r = rng(14), it = []; for (let i = 0; i < 9; i++) for (let j = 0; j < 8; j++) { const x = (i - 4) * 0.375 + (r() - 0.5) * 0.08, z = (j - 3.5) * 0.385 + (r() - 0.5) * 0.08, h = 0.85 + r() * 0.1, y = 1.35 - h + (r() - 0.7) * 0.16; it.push({ g: paint(at(rbox(0.155, h, 0.155, 0.03, 2), x, y, z, (r() - 0.5) * 0.09, r() * 0.8, (r() - 0.5) * 0.09), (X, Y) => mix(0xffd452, 0xe59a28, ss(1.1, 1.4, Y) * 0.6 + r() * 0.06)), p: [x, 1.3, z], rnd: r() * 0.3 }); }
    return [[box, { gloss: 0.4, tight: 0.95 }], [scatter(it), { ...SOFTG, ink: 0.8 }]];
  },
  cheese(o, def) {
    const s = new THREE.Shape(), hx = 2.3, hz = 3.0, c = 0.1; s.moveTo(-hx + c, -hz); s.lineTo(hx - c, -hz); s.quadraticCurveTo(hx, -hz, hx, -hz + c); s.lineTo(hx, hz - c); s.quadraticCurveTo(hx, hz, hx - c, hz); s.lineTo(-hx + c, hz); s.quadraticCurveTo(-hx, hz, -hx, hz - c); s.lineTo(-hx, -hz + c); s.quadraticCurveTo(-hx, -hz, -hx + c, -hz);
    for (const h of def.holes) { const p = new THREE.Path(); p.absarc(h.x, -h.z, h.r + 0.05, 0, TAU, true); s.holes.push(p); }
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.52, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 3, curveSegments: 40 }); at(g, 0, -0.26, 0, -Math.PI / 2); g.deleteAttribute('uv'); paint(g, (x, y, z, nx, ny) => (Math.abs(ny) < 0.5 ? 0xf2a51e : 0xffcf3d));
    const r = rng(8), d = []; for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * 4.1, z = (r() - 0.5) * 5.6; if (def.holes.some((h) => Math.hypot(x - h.x, z - h.z) < h.r + 0.3)) continue; d.push(paint(at(ball(0.12 + r() * 0.14, 1, 0.12, 1, 14), x, 0.315, z), 0xe89a1a)); }
    return [[g, { gloss: 0.5, tight: 0.95, jelly: 0.08 }], [join(d), { ...MATTE, ink: 0 }]];
  },
  pizza() {
    const hw = 2.5, hl = 2.5, bend = (z) => -0.08 * ss(0, -2.5, z), slab = (y0, h, k, ex = 0) => loft(60, (v) => { const z = lerp(-hl + 0.02, hl - 0.15, v), w = hw * (z + hl) / (2 * hl) * k + 0.05 + ex * Math.sin(z * 9) * 0.05, e = Math.sqrt(clamp(1 - (2 * v - 1) ** 40)); return { c: [0, y0 + bend(z), z], rx: Math.max(0.04, w) * e, ry: h * e, e: 7 }; }, 52);
    const dough = paint(slab(-0.07, 0.1, 1), 0xeab567), ch = paint(slab(0.06, 0.09, 0.93, 1), (x, y, z) => mix(0xffc93c, 0xf08a24, ss(0.35, 0.9, noise(x * 2.5, 1, z * 2.5)))), rim = paint(loft(60, (v) => { const x = (v - 0.5) * 5.2, e = clamp(1 - Math.abs(2 * v - 1) ** 5) ** 0.5; return { c: [x, 0.1, hl - 0.08 - 0.1 * (x / 2.5) ** 2], rx: 0.33 * e, ry: 0.3 * e * (1 + 0.08 * Math.sin(x * 7)), ang: Math.PI / 2 }; }), (x, y, z) => mix(0xf0b45c, 0xb0621f, crust(x, y, z) * 0.8));
    const pep = [[0.05, 0.75, 0.5], [-1.1, 1.45, 0.46], [1.15, 1.5, 0.46], [-0.3, -0.35, 0.44], [0.15, -1.35, 0.3], [0.1, 1.75, 0.3]].map(([x, z, r]) => paint(at(rev(profile(0, r, 0.05, 0.04), { nu: 32, nv: 24 }), x, 0.16 + bend(z), z), (X, Y, Z) => (Math.hypot(X - x, Z - z) > r * 0.82 ? 0xa81f1c : noise(X * 9, 0, Z * 9) > 0.45 ? 0xf06a4c : 0xd9362a)));
    const dr = [-1, 1].map((s) => paint(at(ball(0.13, 0.7, 2, 0.8, 14), s * 1.05, -0.18, -0.4), 0xffc93c));
    return [[join(dough, rim), SOFTG], [join(ch, ...dr), GLOSS], [join(pep), { gloss: 0.6, ink: 0.7 }]];
  },
  hotdog() {
    const half = (s) => loft(60, (v) => { const z = (v - 0.5) * 4, e = clamp(1 - Math.abs(2 * v - 1) ** 6) ** 0.5; return { c: [s * 0.42, -0.08, z], rx: 0.44 * e, ry: 0.52 * e, e: 2.4 }; }, 32), under = loft(50, (v) => { const z = (v - 0.5) * 3.8, e = clamp(1 - Math.abs(2 * v - 1) ** 6) ** 0.5; return { c: [0, -0.35, z], rx: 0.7 * e, ry: 0.26 * e, e: 2.6 }; });
    const bun = join([half(1), half(-1), under].map((g) => paint(g, (x, y, z) => mix(0xf0a848, 0xc26f22, ss(-0.1, 0.45, y) * 0.8))));
    const saus = paint(loft(60, (v) => { const z = (v - 0.5) * 4.9, e = clamp(1 - Math.abs(2 * v - 1) ** 7) ** 0.5; return { c: [0, 0.32, z], rx: 0.38 * e, ry: 0.38 * e }; }), (x, y, z) => (Math.abs((((z + x) * 1.3 + 9) % 1) - 0.5) < 0.07 && y > 0.4 ? 0x7d2413 : 0xc8452a));
    const pts = []; for (let i = 0; i <= 26; i++) pts.push([i % 2 ? 0.17 : -0.17, 0.69, -2 + (i / 26) * 4]);
    return [[bun, SOFTG], [saus, GLOSS], [paint(tube(pts, 0.065, 8), 0xffd21f), { ...GLOSS, ink: 0.8 }]];
  },
  onion() { const f = profile(1.42, 0.98, 0.45, 0.24), dip = paint(surf(60, 24, (u, v, q) => { const a = u * TAU, r = 0.62 * v; q[0] = Math.cos(a) * r; q[1] = 0.27 + 0.02 * Math.sin(r * 14 + a); q[2] = Math.sin(a) * r; }, { cu: true, up: true }), 0xe8283a); return [[paint(rev(f, { nu: 110, nv: 56, bump: (a, s) => 0.05 * noise(Math.cos(a) * 7, s * 5, Math.sin(a) * 7) + 0.03 * noise(Math.cos(a) * 19, s * 13, Math.sin(a) * 19) }), (x, y, z) => mix(0xf4b04a, 0xb8661c, crust(x * 2.4, y * 2.4, z * 2.4))), SOFTG], [dip, { ...GLOSS, ink: 0 }]]; },
  nugget() { const f = profile(0, 1.7, 0.45, 0.28); return [[paint(rev(f, { nu: 80, bump: (a, s) => 0.07 * Math.sin(a * 3 + 1) + 0.045 * noise(Math.cos(a) * s * 5, s, Math.sin(a) * s * 5) }), (x, y, z) => mix(0xf0a43c, 0xb5611b, crust(x * 2.2, y * 2.2, z * 2.2))), SOFTG]]; },
  soda() {
    const f = profile(0, 1.15, 1.7, 0.2), can = paint(rev(f, { nv: 70 }), (x, y, z, nx, ny) => { if (Math.abs(y) > 1.52) return 0xd5dbe6; const a = Math.atan2(z, x), w = y + 0.22 * Math.sin(a * 2 + 0.6); return Math.abs(w) < 0.13 ? 0xffffff : w > 0 ? 0xe8232e : 0xc2121f; });
    const rim = paint(at(rev(profile(0.95, 0.07, 0.08, 0.05)), 0, 1.72, 0), 0xe9eef5), tab = paint(at(rbox(0.2, 0.04, 0.36, 0.03, 4), 0, 1.76, 0.42), 0xb9c1cf), hole = paint(at(ball(0.3, 0.9, 0.05, 1, 20), 0, 1.71, -0.35), 0x2b1220);
    const bub = []; const r = rng(2); for (let i = 0; i < 14; i++) { const a = r() * TAU; bub.push(paint(at(ball(0.06 + r() * 0.07, 1, 1, 1, 10), Math.cos(a) * 1.15, -1.2 + r() * 2.3, Math.sin(a) * 1.15), 0xffb8bd)); }
    return [[join(can, rim, tab), { gloss: 1, tight: 0.93, rim: 0.45 }], [hole, { ...MATTE, ink: 0 }], [join(bub), { ...MATTE, ink: 0 }]];
  },
  jelly(o) {
    const s = o.s || 1, c = [0xff4d6a, 0x6fdc3a, 0xff9a1f][o.skin || 0], d = [0xc4153f, 0x2c9c2a, 0xe05a08][o.skin || 0];
    const g = surf(110, 56, (u, v, q) => { const f = B._j ||= profile(0, 1.65, 0.9, 0.4), p = f(v * f.len), a = u * TAU, h = clamp((0.9 - p[1]) / 1.8), k = 1 + 0.075 * Math.cos(a * 14) * ss(0.05, 0.35, h) * (v < 0.8 ? 1 : 1 - (v - 0.8) / 0.2) + 0.07 * h; q[0] = Math.cos(a) * p[0] * k * s; q[1] = p[1] * s; q[2] = Math.sin(a) * p[0] * k * s; }, { cu: true });
    const r = rng(4), bb = []; for (let i = 0; i < 16; i++) { const a = r() * TAU, y = -0.6 + r() * 1.1; bb.push(paint(at(ball(0.04 + r() * 0.06, 1, 1, 1, 8), Math.cos(a) * 1.72 * s, y * s, Math.sin(a) * 1.72 * s), 0xffffff)); }
    return [[paint(g, (x, y, z) => mix(c, d, ss(0.7, -0.9, y / s))), { gloss: 0.6, tight: 0.975, rim: 0.5, jelly: 0.42 }]];
  },
  scoop(o) {
    const c = o.skin ? 0x9be8c8 : 0xffb3cf, chip = o.skin ? 0x4a2212 : 0xe32b5c;
    const g = surf(96, 60, (u, v, q) => { const a = u * TAU, b = v * Math.PI * 0.62, sk = ss(0.8, 1, v), k = 1 + 0.03 * noise(Math.cos(a) * 3, b * 4, Math.sin(a) * 3) + sk * (0.1 + 0.06 * Math.sin(a * 9) + 0.04 * Math.sin(a * 17)); q[0] = Math.cos(a) * Math.sin(b) * 1.42 * k; q[1] = Math.cos(b) * 0.97 * (1 + 0.02 * noise(Math.cos(a) * 4, b * 5, Math.sin(a) * 4)); q[2] = Math.sin(a) * Math.sin(b) * 1.42 * k; }, { cu: true });
    const cone = paint(surf(72, 50, (u, v, q) => { const a = u * TAU, r = 1.3 * (1 - v) ** 0.95 + 0.04; q[0] = Math.cos(a) * r; q[1] = -0.2 - v * 2.9; q[2] = Math.sin(a) * r; }, { cu: true }), (x, y, z) => { const a = Math.atan2(z, x) / TAU * 12, t = -y * 1.9; const l = Math.min(Math.abs(((a + t) % 1 + 1) % 1 - 0.5), Math.abs(((a - t) % 1 + 1) % 1 - 0.5)); return l < 0.14 ? 0xb56a24 : 0xf0b45a; });
    const r = rng(9), ch = []; for (let i = 0; i < 30; i++) { const a = r() * TAU, b = 0.15 + r() * 1.2; ch.push(paint(at(ball(0.07 + r() * 0.05, 1.2, 0.8, 0.8, 8), Math.cos(a) * Math.sin(b) * 1.42, Math.cos(b) * 0.97, Math.sin(a) * Math.sin(b) * 1.42, r() * 3, r() * 3), chip)); }
    return [[paint(g, (x, y, z) => mix(c, 0xffffff, 0.25 * ss(0.1, 0.8, noise(x * 3, y * 3, z * 3)))), { gloss: 0.5, tight: 0.94, rim: 0.35, jelly: 0.08 }], [cone, SOFTG], [join(ch), { ...GLOSS, ink: 0.6 }]];
  },
  macaron(o) {
    const c = [0xffa3c4, 0x9fe39a, 0xb79cf5][o.skin || 0], d = [0xf06a9a, 0x5fbf62, 0x8a6be0][o.skin || 0], fil = [0xfff0f5, 0x6b3b22, 0xffe9a0][o.skin || 0], g = [];
    const shell = (y, s) => { const f = profile(0, 1.22, 0.21, 0.19); g.push(paint(at(rev(f), 0, y, 0), c)); g.push(paint(at(rev(profile(1.0, 0.24, 0.07, 0.06), { nu: 90, bump: (a) => 0.035 * Math.sin(a * 37) + 0.02 * Math.sin(a * 23) }), 0, y - s * 0.19, 0), d)); };
    shell(0.31, 1); shell(-0.31, -1);
    return [[join(g), SOFTG], [paint(rev(profile(0, 1.1, 0.12, 0.11)), fil), GLOSS]];
  },
  mallow() { return [[paint(rbox(1.5, 1, 1.5, 0.4, 22), (x, y, z) => { const t = (((x + z) * 0.42 + y * 0.45) % 1 + 1) % 1; return t < 0.5 ? 0xffb9d3 : 0xfffaf4; }), { gloss: 0.15, tight: 0.9, rim: 0.35, jelly: 0.06 }]]; },
  cupcake() {
    const wrap = paint(surf(140, 14, (u, v, q) => { const a = u * TAU, r = lerp(1.18, 0.86, v) * (1 + 0.035 * Math.sign(Math.sin(a * 26)) * Math.abs(Math.sin(a * 26)) ** 0.4); q[0] = Math.cos(a) * r; q[1] = lerp(0, -1.45, v); q[2] = Math.sin(a) * r; }, { cu: true }), (x, y, z) => (Math.sin(Math.atan2(z, x) * 26) > 0 ? 0x57b7f0 : 0xe9f6ff)), bot = paint(at(disc(0.85, 0.04, 0.03, { nu: 30, nv: 20 }), 0, -1.45, 0), 0x57b7f0);
    const fr = paint(surf(110, 90, (u, v, q) => { const a = u * TAU, t = v * Math.PI * 0.56, sw = Math.cos(a * 1 + v * 22), k = 1 + 0.055 * sw * ss(0, 0.25, v); q[0] = Math.cos(a) * Math.sin(t) * 1.45 * k; q[1] = Math.cos(t) * 0.8 + 0.035 * sw * (1 - v); q[2] = Math.sin(a) * Math.sin(t) * 1.45 * k; }, { cu: true }), (x, y, z) => mix(0xfff4e6, 0xffc2dc, ss(0.7, -0.2, y)));
    const r = rng(31), it = []; for (let i = 0; i < 70; i++) { const a = r() * TAU, b = 0.1 + r() * 1.3, p = [Math.cos(a) * Math.sin(b) * 1.47, Math.cos(b) * 0.84, Math.sin(a) * Math.sin(b) * 1.47]; it.push({ g: laid(sprinkle(SPRK[i % 6]), p, [p[0], p[1] * 2 + 0.2, p[2]], r() * 6), p, rnd: r() }); }
    return [[join(wrap, bot), SOFTG], [fr, { gloss: 0.4, tight: 0.94, rim: 0.35, jelly: 0.05 }], [scatter(it), { gloss: 0.4, tight: 0.9, ink: 0.55 }]];
  },
  sandwich(o) {
    const k = o.skin ? 1 : 0, crustC = k ? 0x5a3218 : 0xc27a30, crumb = k ? 0xa8703c : 0xffe3b0, r = rng(5 + k), W = 2.1;
    const bread = (y) => paint(at(rbox(W, 0.2, W, 0.14, 18, (p, i) => { p[i + 1] += 0.012 * noise(p[i] * 5, 0, p[i + 2] * 5); }), 0, y, 0), (x, yy, z) => (Math.max(Math.abs(x), Math.abs(z)) > W - 0.17 ? crustC : mix(crumb, crustC, 0.35 * crust(x * 1.4, 0, z * 1.4, 3) * (yy > y ? 1 : 0.3))));
    const sheet = (y, ex, col, amp, f, dn = 0) => paint(surf(150, 10, (u, v, q) => { const a = u * TAU, c = Math.cos(a), sn = Math.sin(a), m = (W + ex) / Math.max(Math.abs(c), Math.abs(sn)) ** 0.9, w = v ** 4; q[0] = c * m * v; q[1] = y + w * (amp * Math.sin(a * f) + amp * 0.5 * Math.sin(a * f * 0.37 + 1)) - w * dn; q[2] = sn * m * v; }, { cu: true, up: true }), col);
    const leaf = join(sheet(-0.32, 0.3, (x, y, z) => mix(0x9be04a, 0x4fae2c, 1 - ss(1.6, 2.3, Math.max(Math.abs(x), Math.abs(z)))), 0.1, 26, 0.05), sheet(0.28, 0.12, k ? 0xffffff : 0xffc21f, 0.02, 5, 0.22));
    const ham = [paint(at(rbox(W + 0.06, 0.09, W + 0.04, 0.08, 14), 0, -0.14, 0), k ? 0xff9a7a : 0xff8fa0), paint(at(rbox(W - 0.02, 0.07, W + 0.08, 0.06, 14), 0, 0.12, 0), k ? 0xffb79a : 0xf27488)], tom = []; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, m = 1.42 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); tom.push(paint(at(rev(profile(0, 0.72, 0.075, 0.06), { nu: 30, nv: 20 }), Math.cos(a) * m, 0.37, Math.sin(a) * m), k ? 0x8fd13f : 0xe8382c)); }
    const px = -1.45, pz = 1.45, pick = [paint(at(rev(profile(0, 0.045, 0.9, 0.03), { nu: 10, nv: 14 }), px, 1.55, pz), 0xf0cf9a), paint(at(ball(0.2, 1, 1.15, 1, 16), px, 2.0, pz), 0x7fa82f), paint(at(ball(0.07, 1, 0.6, 1, 10), px, 2.23, pz), 0xe8283a), paint(at(rbox(0.36, 0.17, 0.02, 0.015, 3), px + 0.38, 2.36, pz), k ? 0x3f7fe0 : 0xe8283a)];
    return [[join(bread(-0.64), bread(0.65)), SOFTG], [leaf, { ...SOFTG, side: 2 }], [join(ham, tom), GLOSS], [join(pick), SOFTG]];
  },
  toast() {
    const shape = (hx, hy, hz, rd, n) => rbox(hx, hy, hz, rd, n, (p, i) => { const z = p[i + 2]; if (z > hz * 0.35) p[i] *= 1 + 0.07 * Math.sin((z / hz - 0.35) * 4.2); }), b = paint(shape(1.92, 0.24, 1.98, 0.2, 20), (x, y, z) => (Math.max(Math.abs(x), Math.abs(z)) > 1.72 || y < 0 ? 0xb8702a : 0xffdf9e));
    const av = paint(at(shape(1.64, 0.09, 1.7, 0.08, 26), 0, 0.23, 0), (x, y, z) => mix(0xa8d64a, 0x6fae34, crust(x * 1.3, 0, z * 1.3))), r = rng(21), it = [], tm = [];
    { const p = av.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.2) p.setY(i, p.getY(i) + 0.025 * noise(p.getX(i) * 4, 2, p.getZ(i) * 4)); av.computeVertexNormals(); }
    for (const [x, z, q] of [[-1.05, 1.0, 0.4], [1.0, 1.15, 0.36], [1.1, -1.0, 0.4], [-1.1, -1.05, 0.34]]) { tm.push(paint(at(rev(profile(0, q, 0.05, 0.04), { nu: 30, nv: 22 }), x, 0.35, z), (X, Y, Z) => { const d = Math.hypot(X - x, Z - z) / q, a = Math.atan2(Z - z, X - x); return d > 0.82 ? 0xc81f28 : d > 0.25 && d < 0.72 && Math.abs(((a / TAU * 5 + 9) % 1) - 0.5) < 0.28 ? 0xffa25a : 0xf04438; })); }
    for (let i = 0; i < 60; i++) { const x = (r() - 0.5) * 3, z = (r() - 0.5) * 3.1; it.push({ g: laid(paint(ball(0.05, 1.6, 0.6, 1, 8), i % 3 ? 0xfff2cf : 0x2b1220), [x, 0.34, z], [0, 1, 0], r() * 6), p: [x, 0.34, z], rnd: r() }); }
    return [[b, SOFTG], [av, { gloss: 0.4, tight: 0.95, rim: 0.2 }], [join(tm), GLOSS], [scatter(it), { ...SOFTG, ink: 0.5 }]];
  },
  sushi(o) {
    const k = o.skin ? 1 : 0, rice = paint(at(rbox(1.36, 0.52, 2.16, 0.32, 40, (p, i) => { const n = 0.045 * noise(p[i] * 13, p[i + 1] * 13, p[i + 2] * 13); p[i] *= 1 + n; p[i + 1] *= 1 + n; p[i + 2] *= 1 + n * 0.6; }), 0, -0.28, 0), (x, y, z) => mix(0xffffff, 0xe9e4f4, crust(x * 4, y * 4, z * 4)));
    const fish = paint(at(rbox(1.5, 0.27, 2.36, 0.24, 34, (p, i) => { const x = Math.abs(p[i]), z = Math.abs(p[i + 2]); p[i + 1] -= 0.34 * ss(1.0, 1.5, x) ** 2 + 0.3 * ss(1.7, 2.36, z) ** 2; }), 0, 0.53, 0), (x, y, z) => { if (k) return 0xffd23f; const t = ((z * 1.25 + Math.abs(x) * 0.55 + 20) % 1); return t < 0.16 ? 0xffe0cc : 0xff7d42; });
    const parts = [[rice, { ...SOFTG, gloss: 0.15 }], [fish, { gloss: 0.8, tight: 0.95, rim: 0.35 }]];
    if (k) parts.push([paint(at(rbox(1.54, 0.84, 0.4, 0.22, 16, (p, i) => { p[i + 1] -= p[i + 1] > 0 ? 0.3 * ss(1.0, 1.5, Math.abs(p[i])) ** 2 : 0; }), 0, -0.02, 0), 0x1f3b33), { gloss: 0.4, tight: 0.95 }]);
    return parts;
  },
  choco(o) {
    const c = o.skin ? 0xff9fc6 : 0x7a4226, d = o.skin ? 0xe8709f : 0x5a2d18, g = [paint(at(rbox(1.75, 0.2, 2.3, 0.08, 14), 0, -0.16, 0), d)];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { const x = (i - 1) * 1.14, z = (j - 1.5) * 1.12; g.push(paint(at(rbox(0.52, 0.22, 0.51, 0.13, 8, (p, q) => { if (p[q + 1] > 0) { p[q] *= 0.93; p[q + 2] *= 0.93; } }), x, 0.14, z), c)); }
    const foil = paint(at(rbox(1.84, 0.27, 0.62, 0.06, 16, (p, i) => { if (p[i + 2] < -0.4) p[i + 2] += 0.17 * Math.sin(p[i] * 9) + 0.06 * Math.sin(p[i] * 23); p[i + 1] += 0.02 * Math.sin(p[i] * 17 + p[i + 2] * 13); }), 0, -0.14, 1.86), (x, y, z) => (z > 1.75 ? (o.skin ? 0x8a6be0 : 0xe02c4a) : 0xe9eef7));
    return [[join(g), { gloss: 0.65, tight: 0.965, rim: 0.3 }], [foil, { gloss: 0.9, tight: 0.93, rim: 0.4 }]];
  },
  melon() { // the square kind they sell in Japan
    const g = rbox(1.8, 1.3, 1.8, 0.2, 40), r = rng(17), it = []; paint(g, (x, y, z) => { const m = Math.max(Math.abs(x), Math.abs(z)); if (y > 1.17) return m > 1.68 ? 0x2f8f3a : m > 1.52 ? 0xf4ffe0 : mix(0xff4a5a, 0xff7a80, crust(x, 0, z)); const u = Math.abs(x) > Math.abs(z) ? z : x, t = ((u * 1.15 + 0.13 * Math.sin(y * 6) + 0.05 * Math.sin(y * 17) + 8.5) % 1); return Math.abs(t - 0.5) < 0.2 ? 0x1f7a35 : 0x7ccf4a; });
    for (let i = 0; i < 34; i++) { const x = (r() - 0.5) * 2.7, z = (r() - 0.5) * 2.7; it.push({ g: laid(paint(ball(0.085, 0.75, 0.5, 1.4, 10), 0x2b1220), [x, 1.31, z], [0, 1, 0], r() * 6), p: [x, 1.31, z], rnd: r() }); }
    return [[g, { gloss: 0.6, tight: 0.965, rim: 0.32, jelly: 0.05 }], [scatter(it), { ...GLOSS, ink: 0.4 }]];
  },
  slice() { // a wedge of layer cake
    const hw = 2.3, hl = 2.6, lay = (y, h, k, ex) => loft(70, (v) => { const z = lerp(-hl + 0.02, hl - 0.03, v), w = hw * (z + hl) / (2 * hl) * k, e = Math.sqrt(clamp(1 - Math.abs(2 * v - 1) ** 60)); return { c: [0, y, z], rx: Math.max(0.05, w + 0.03 + (ex || 0)) * e, ry: h * e, e: 12 }; }, 60);
    const sp = (y) => paint(lay(y, 0.27, 0.97), (x, yy, z) => mix(0xffd98a, 0xe0a04a, crust(x * 2.5, yy * 2.5, z * 2.5) * 0.8)), cream = [paint(lay(-0.33, 0.1, 1, 0.03), 0xff7f9f), paint(lay(0.24, 0.1, 1, 0.03), 0xfffaf0)], top = paint(lay(0.83, 0.12, 1, 0.05), 0xfff4f8);
    const back = paint(at(rbox(2.36, 0.93, 0.13, 0.1, 18), 0, 0.01, hl - 0.02), 0xfff4f8), pip = []; for (let i = 0; i < 5; i++) pip.push(paint(at(surf(26, 16, (u, v, q) => { const b = u * TAU, R = 0.36 * Math.sqrt(clamp(1 - v)) * (1 + 0.14 * Math.cos(b * 6 + v * 6)); q[0] = Math.cos(b) * R; q[1] = v * 0.42; q[2] = Math.sin(b) * R; }, { cu: true }), (i - 2) * 0.84, 0.93, 2.2), 0xffb3cf));
    return [[join(sp(-0.68), sp(-0.05), sp(0.5)), { ...SOFTG, gloss: 0.1 }], [join(...cream, top, back, ...pip), SOFTG]];
  },
  cake() {
    const f = profile(0, 3.8, 1.3, 0.3), body = paint(rev(f, { nu: 110, nv: 80 }), (x, y) => (Math.abs(y + 0.25) < 0.16 ? 0xff9fc0 : Math.abs(y + 0.75) < 0.1 ? 0xfff0c9 : 0xfffaf2)), d = drips(77, 18, 0.95), icing = paint(coat(f, () => 0, (a) => 3.72 + d(a), 0.09, { nu: 220, nv: 60 }), 0xff7fb0), pip = [], berries = [];
    for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU, x = Math.cos(a) * 3.25, z = Math.sin(a) * 3.25; if (i % 2) pip.push(paint(at(surf(30, 18, (u, v, q) => { const b = u * TAU, r = 0.36 * Math.sqrt(clamp(1 - v)) * (1 + 0.14 * Math.cos(b * 6 + v * 6)); q[0] = Math.cos(b) * r; q[1] = v * 0.5; q[2] = Math.sin(b) * r; }, { cu: true }), x, 1.36, z), 0xfffaf2)); else berries.push(paint(at(ball(0.27, 1, 1.2, 1, 20), x, 1.6, z, 0.2), (X, Y) => (Y > 1.84 ? 0x4fae2c : 0xe8283a))); pip.push(paint(at(ball(0.24, 1, 0.8, 1, 14), Math.cos(a + 0.15) * 3.85, -1.2, Math.sin(a + 0.15) * 3.85), 0xffd0e2)); }
    // the evidence
    const hp = []; for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * 9; hp.push([0.25 + Math.cos(a) * 0.42 * (1 - t * 0.5) + t * 0.5, 1.36 + t * 1.75 + 0.06 * Math.sin(a * 2), Math.sin(a) * 0.42 * (1 - t * 0.5)]); }
    const hair = paint(tube(hp, 0.028, 6), 0x1a0d12), blob = paint(at(ball(0.62, 1, 0.42, 1, 26), 0.35, 1.38, 0), 0xfffaf2);
    return [[body, SOFTG], [icing, { ...GLOSS, jelly: 0.05 }], [join(pip, blob), SOFTG], [join(berries), GLOSS], [hair, { ...GLOSS, ink: 0.5, tag: 'hair' }]];
  },
};
// models drawn small, stretched to match the collision shapes in core/kinds.js
const FIT = { egg: [1.15, 1, 1.15], toaster: [1.26, 1, 1.48], corgi: [1.42, 1, 1.24], croissant: [1.36, 1.14, 1.36], cookie: [1.34, 1, 1.34], burger: [1.162, 1, 1.162], hotdog: [1.72, 1.06, 1.16], soda: [1.348, 1, 1.348], scoop: [1.3, 1, 1.3], macaron: [1.38, 1.15, 1.38], cupcake: [1.3, 1, 1.3] };
export function buildFood(kind, o, def) {
  const parts = B[kind](o, def), f = FIT[kind]; if (f) for (const [g, m] of parts) { if (m.tag === 'corgihead') { g.scale(1.22, 1.22, 1.22); continue; } g.scale(...f); const p = g.attributes.aPiv; if (p) for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * f[0], p.getY(i) * f[1], p.getZ(i) * f[2]); }
  return parts;
}
