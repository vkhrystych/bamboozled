import * as THREE from 'three';
import { TAU, lerp, clamp, ss, mix, surf, paint, at, join, rbox, loft, tube, ball, rev, profile, disc } from './geo.js';
import { part } from './toon.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), A = V(), Bv = V(), Cv = V(), D = V(), UP = V(0, 1, 0);
const SUIT = 0x66708c, SUIT2 = 0x525b75, SKIN = 0xf3b98f, DARK = 0x2b1220;
const CL = { gloss: 0, rim: 0.3 };

// noodle limb: a tube rebuilt every frame along a bent curve
class Limb {
  constructor(r0, r1, color, n = 14, m = 12, flat = 1) {
    this.n = n; this.m = m; this.r0 = r0; this.r1 = r1; this.flat = flat; const c = (n + 1) * m, ix = []; this.pos = new Float32Array(c * 3); this.nor = new Float32Array(c * 3);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; ix.push(a, b, a + m, b, b + m, a + m); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3)); g.setIndex(ix); paint(g, color); this.g = g; this.mesh = part(g, CL); this.mesh.frustumCulled = this.mesh.ink.frustumCulled = false;
  }
  // pts: function(t, out) ; side: a vector roughly across the limb
  set(fn, side) {
    const { n, m, pos, nor } = this, p = this.P ||= V(), q = this.Q ||= V(), t = this.T ||= V(), x = this.X ||= V(), y = this.Y ||= V(); let k = 0;
    for (let i = 0; i <= n; i++) { const u = i / n; fn(u, p); fn(Math.min(1, u + 0.03), q); fn(Math.max(0, u - 0.03), t); t.subVectors(q, t).normalize(); x.copy(side).addScaledVector(t, -side.dot(t)).normalize(); y.crossVectors(t, x);
      const cap = i === 0 || i === n ? 0.02 : 1, r = lerp(this.r0, this.r1, u) * cap; for (let j = 0; j < m; j++, k += 3) { const a = (j / m) * TAU, c = Math.cos(a), s = Math.sin(a) * this.flat; pos[k] = p.x + (x.x * c + y.x * s) * r; pos[k + 1] = p.y + (x.y * c + y.y * s) * r; pos[k + 2] = p.z + (x.z * c + y.z * s) * r; let nx = x.x * c + y.x * s / this.flat ** 2, ny = x.y * c + y.y * s / this.flat ** 2, nz = x.z * c + y.z * s / this.flat ** 2; if (cap < 1) { const w = i ? 1 : -1; nx = t.x * w; ny = t.y * w; nz = t.z * w; } const l = Math.hypot(nx, ny, nz) || 1; nor[k] = nx / l; nor[k + 1] = ny / l; nor[k + 2] = nz / l; } }
    this.g.attributes.position.needsUpdate = this.g.attributes.normal.needsUpdate = true; this.g.boundingSphere = null;
  }
  // two-bone style: knee/elbow found by the law of cosines, drawn as a soft curve
  reach(a, b, l1, l2, pole) {
    D.subVectors(b, a); const d = Math.min(D.length(), (l1 + l2) * 0.999); D.normalize(); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    Cv.copy(pole).addScaledVector(D, -pole.dot(D)).normalize(); const k = this.K ||= V(); k.copy(a).addScaledVector(D, x).addScaledVector(Cv, h); const S = this.S ||= V(); S.crossVectors(D, Cv).normalize(); if (S.lengthSq() < 0.5) S.set(1, 0, 0);
    this.set((t, o) => { const w = 0.16, s = t < 0.5 - w ? 0 : t > 0.5 + w ? 1 : (t - 0.5 + w) / (2 * w); if (t < 0.5) o.copy(a).lerp(k, t * 2); else o.copy(k).lerp(b, t * 2 - 1); if (s > 0 && s < 1) { const u = 0.5 - w, v2 = 0.5 + w; A.copy(a).lerp(k, u * 2); Bv.copy(k).lerp(b, v2 * 2 - 1); o.copy(A).multiplyScalar((1 - s) ** 2).addScaledVector(k, 2 * s * (1 - s)).addScaledVector(Bv, s * s); } }, S);
  }
}

function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function patch(nu, nv, fn) { const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, o = [0, 0, 0]; for (let i = 0; i < p.count; i++) { fn(p.getX(i) + 0.5, p.getY(i) + 0.5, o); p.setXYZ(i, ...o); } g.computeVertexNormals(); return g; }

const torsoAt = (a, v, o, k = 0) => { // v 0 hips .. 1 shoulders
  const w = lerp(0.265, 0.25, v) + 0.05 * Math.sin(v * 2.6) * (Math.sin(a) > 0 ? 1.15 : 0.7), d = lerp(0.2, 0.17, v) + 0.075 * Math.exp(-(((v - 0.28) / 0.3) ** 2)) * (Math.sin(a) > 0 ? 1.4 : 0.2), top = Math.sqrt(clamp(1 - ss(0.8, 1, v) ** 2 * 0.72)), e = 2 / 2.6, c = Math.cos(a), s = Math.sin(a);
  o[0] = Math.sign(c) * Math.abs(c) ** e * (w * top + k); o[1] = v * 0.62; o[2] = Math.sign(s) * Math.abs(s) ** e * (d * top + k); };

export class Inspector {
  constructor(scene) {
    this.root = new THREE.Group(); scene.add(this.root); const add = (p, ...c) => (p.add(...c), c[0]);
    // ---- pogo stick
    this.pogo = add(this.root, new THREE.Group());
    this.rod = add(this.pogo, part(join(paint(at(rev(profile(0, 0.05, 0.42, 0.02), { nu: 18 }), 0, 0.5, 0), 0xe6ebf5), paint(at(rev(profile(0, 0.105, 0.085, 0.045), { nu: 22 }), 0, 0.085, 0), 0x2f2a38), paint(at(rev(profile(0, 0.095, 0.03, 0.02), { nu: 20 }), 0, 0.19, 0), 0xe8503a)), { gloss: 0.8, tight: 0.92, rim: 0.4 }));
    const cp = []; for (let i = 0; i <= 90; i++) { const t = i / 90, a = t * TAU * 6; cp.push([Math.cos(a) * 0.092, t, Math.sin(a) * 0.092]); }
    this.spring = add(this.pogo, part(paint(tube(cp, 0.02, 6), 0xffc62e), { gloss: 0.8, tight: 0.92, ink: 0.6 }));
    this.frame = add(this.pogo, new THREE.Group());
    const bar = (l, y, z, r, c) => paint(at(loft(14, (v) => { const e = Math.sqrt(clamp(1 - Math.abs(2 * v - 1) ** 14)); return { c: [(v - 0.5) * l, y, z], rx: r * e, ry: r * e, ang: Math.PI / 2 }; }, 14), 0, 0, 0), c);
    this.frame.add(part(join(paint(at(rev(profile(0, 0.075, 0.5, 0.03), { nu: 22 }), 0, 1.06, 0), 0xe8503a), paint(at(rev(profile(0, 0.1, 0.05, 0.03), { nu: 22 }), 0, 0.6, 0), 0xb9322a), paint(at(rev(profile(0, 0.09, 0.05, 0.03), { nu: 22 }), 0, 1.3, 0), 0xffffff), bar(0.66, 1.55, 0, 0.038, 0xdfe5ef), bar(0.18, 1.55, 0, 0.055, 0xb9322a)), { gloss: 0.8, tight: 0.93, rim: 0.4 }),
      part(join(at(bar(0.19, 0, 0, 0.056, 0x2f2a38), 0.27, 1.55, 0), at(bar(0.19, 0, 0, 0.056, 0x2f2a38), -0.27, 1.55, 0), paint(at(rbox(0.36, 0.035, 0.09, 0.03, 6), 0, 0.57, -0.02), 0x2f2a38)), CL));
    // ---- body
    this.body = add(this.root, new THREE.Group()); this.torso = add(this.body, new THREE.Group());
    const jacket = paint(surf(140, 70, (u, v, o) => torsoAt(u * TAU, v, o), { cu: true }), SUIT);
    const cap = (v, y) => paint(surf(48, 6, (u, w, o) => { torsoAt(u * TAU, v, o); o[0] *= 1 - w; o[2] *= 1 - w; o[1] = y + (v ? 0.03 * Math.sin(w * 1.57) : 0); }, { cu: true, up: !!v }), v ? SUIT : 0x3d4358);
    this.torso.add(part(join(jacket, cap(1, 0.62), paint(at(rev(profile(0, 0.115, 0.05, 0.03), { nu: 24 }), 0, 0.645, 0.01), 0xffffff), paint(at(ball(0.026, 1, 1, 0.6, 10), 0.0, 0.2, 0.31), DARK), paint(at(rbox(0.06, 0.03, 0.015, 0.012, 2), 0.16, 0.42, 0.235, -0.1, 0.3), 0xffffff), paint(at(rbox(0.045, 0.055, 0.015, 0.014, 2), -0.17, 0.4, 0.24, -0.1, -0.3), 0xffd23f)), CL));
    const vee = (k, ww, c, y0) => paint(surf(14, 30, (u, v, o) => { const y = lerp(y0, 0.985, v), w = ww * ss(0, 1, v) ** 0.8 + 0.004; torsoAt(Math.PI / 2 - (u * 2 - 1) * w, y, o, k); }), c);
    for (const g of [vee(0.004, 0.98, SUIT2, 0.3), vee(0.009, 0.66, 0xfdfdfd, 0.36)]) this.torso.add(part(g, { ...CL, ink: 0, side: 2 }));
    const back = canvasTex(512, 384, (c, w) => { c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '118px "Lilita One"'; c.fillText('HEALTH', w / 2, 130); c.font = '88px "Lilita One"'; c.fillText('INSPECTOR', w / 2, 226); c.fillRect(34, 256, w - 68, 14); });
    const bp = patch(18, 10, (u, v, o) => torsoAt(-Math.PI / 2 - (u - 0.5) * 2.5, 0.24 + v * 0.62, o, 0.007)); this.torso.add(part(bp, { map: back, vc: false, alphaTest: 0.4, ink: 0, rim: 0.1, cast: false, side: 2 }));
    // jacket tails
    this.tails = [-1, 1].map((s) => { const g = add(this.torso, new THREE.Group()); g.position.set(0, 0.05, 0); g.add(part(paint(surf(16, 8, (u, v, o) => { const a = -Math.PI / 2 + s * (0.06 + u * 1.5); torsoAt(a, 0, o, 0.012 + 0.06 * v); o[1] = 0.02 - v * 0.24; }, {}), SUIT), { ...CL, side: 2 })); return g; });
    // pants seat
    this.torso.add(part(paint(at(ball(0.25, 1.02, 0.6, 0.86, 26), 0, 0.0, 0.0), 0x3d4358), CL));
    // ---- head: long, tired, unimpressed
    this.neck = add(this.torso, new THREE.Group()); this.neck.position.set(0, 0.68, 0.01); this.head = add(this.neck, new THREE.Group());
    const hd = (a, v, o, k = 0) => { const y = v * 0.62, e = 2 / 2.7, c = Math.cos(a), s = Math.sin(a), cp = Math.sqrt(clamp(1 - ss(0.68, 1, v) ** 2.4)) * Math.sqrt(clamp(1 - ss(0.16, 0, v) ** 2.2 * 0.8)), w = (0.235 + 0.035 * Math.exp(-(((v - 0.22) / 0.2) ** 2))) * cp + k, d = 0.235 * cp + k; o[0] = Math.sign(c) * Math.abs(c) ** e * w; o[1] = y; o[2] = Math.sign(s) * Math.abs(s) ** e * d; };
    const skull = paint(surf(44, 36, (u, v, o) => hd(u * TAU, v, o), { cu: true }), (x, y, z) => (y < 0.2 && z > 0.02 ? mix(SKIN, 0xc9a08a, 0.45) : y > 0.27 && y < 0.47 && z < 0.09 && Math.abs(x) > 0.0 && (z < -0.1 || Math.abs(x) > 0.2) ? 0x4a3a3a : SKIN));
    const ears = [-1, 1].map((s) => paint(at(ball(0.075, 0.55, 1.15, 0.9, 16), s * 0.265, 0.27, -0.0), 0xe8a57c));
    const nose = paint(at(ball(0.085, 0.85, 1.25, 1.1, 18), 0, 0.245, 0.27, -0.2), 0xe99a76);
    const st = paint(loft(28, (v) => { const x = (v - 0.5) * 0.36, e = clamp(1 - Math.abs(2 * v - 1) ** 2.6) ** 0.6; return { c: [x, 0.155 - 0.55 * x * x * 2, 0.262 - x * x * 0.8], rx: 0.05 * e + 0.004, ry: 0.062 * e + 0.004, ang: Math.PI / 2 }; }, 14), 0x3b2b2b);
    const mouth = paint(tube([[-0.05, 0.082, 0.25], [0, 0.079, 0.256], [0.05, 0.082, 0.25]], 0.008, 6), 0x7d3b34);
    this.head.add(part(join(skull, ...ears), { ...CL, rim: 0.25 }), part(nose, { gloss: 0.35, tight: 0.94, rim: 0.2 }), part(st, CL), part(mouth, { ink: 0 }));
    this.stache = this.head.children[2];
    const eyes = [], lids = [], brows = [], gl = []; this.pup = [];
    for (const s of [-1, 1]) {
      eyes.push(paint(at(ball(0.062, 1, 1, 0.5, 18), s * 0.1, 0.33, 0.222), 0xffffff));
      const pu = part(paint(ball(0.027, 1, 1, 0.5, 14), DARK), { ink: 0 }); pu.position.set(s * 0.095, 0.322, 0.258); this.head.add(pu); this.pup.push(pu);
      const ld = part(paint(surf(18, 8, (u, v, o) => { const a = u * Math.PI, b = v * 1.5708; o[0] = Math.cos(a) * Math.cos(b) * 0.068; o[1] = Math.sin(b) * 0.066; o[2] = Math.sin(a) * Math.cos(b) * 0.038; }, {}), 0xdc9a78), { ink: 0.5, side: 2 }); ld.position.set(s * 0.1, 0.33, 0.222); this.head.add(ld); lids.push(ld);
      brows.push(paint(at(rbox(0.07, 0.017, 0.02, 0.014, 3), s * 0.1, 0.425, 0.25, 0, 0, s * -0.02), 0x3b2b2b));
      gl.push(paint(at(rev(profile(0.088, 0.0135, 0.014, 0.012), { nu: 34, nv: 14 }), s * 0.1, 0.33, 0.268, Math.PI / 2), 0x1c1620)); gl.push(paint(tube([[s * 0.19, 0.335, 0.262], [s * 0.255, 0.335, 0.15], [s * 0.27, 0.32, 0.0]], 0.011, 6), 0x1c1620));
    }
    gl.push(paint(at(rbox(0.022, 0.008, 0.008, 0.006, 1), 0, 0.34, 0.27), 0x1c1620)); this.lids = lids;
    this.head.add(part(join(...eyes), { ink: 0 }), part(join(...brows), CL), part(join(...gl), { gloss: 0.8, tight: 0.92, ink: 0.4 }));
    // hairnet
    const net = canvasTex(256, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(214,232,255,.38)'; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 3.2; for (let i = -8; i < 24; i++) { c.beginPath(); c.moveTo(i * 16, 0); c.lineTo(i * 16 + h, h); c.moveTo(i * 16, 0); c.lineTo(i * 16 - h, h); c.stroke(); } }); net.wrapS = THREE.RepeatWrapping; net.repeat.set(2, 1);
    this.head.add(part(patch(44, 16, (u, v, o) => { hd(u * TAU, 0.69 + v * 0.31, o, 0.022 + 0.018 * Math.sin(v * 3)); o[1] += 0.022 * v; }), { map: net, vc: false, transparent: true, side: 2, ink: 0, cast: false, rim: 0.1 }), part(paint(at(rev(profile(0.262, 0.016, 0.02, 0.014), { nu: 44, nv: 14 }), 0, 0.432, 0), 0xe3eeff), { ink: 0.5 }));
    // ---- limbs live in root space
    this.L = [new Limb(0.072, 0.052, SUIT), new Limb(0.072, 0.052, SUIT), new Limb(0.098, 0.075, 0x3d4358), new Limb(0.098, 0.075, 0x3d4358)]; this.L.forEach((l) => this.root.add(l.mesh));
    const hand = () => { const g = new THREE.Group(); g.add(part(join(paint(at(ball(0.075, 0.9, 0.95, 1, 16), 0, 0, 0), 0xf7f7ff), paint(at(rev(profile(0, 0.066, 0.025, 0.015), { nu: 18, nv: 20 }), 0, 0.0, -0.075, Math.PI / 2), 0xffffff)), CL)); this.root.add(g); return g; }; this.hands = [hand(), hand()];
    const shoe = () => { const g = new THREE.Group(); g.add(part(join(paint(at(rbox(0.078, 0.06, 0.17, 0.055, 6), 0, 0.045, 0.06), 0x2a2030), paint(at(rbox(0.084, 0.016, 0.178, 0.012, 4), 0, -0.012, 0.06), 0x14101a)), { gloss: 0.9, tight: 0.9 })); this.root.add(g); return g; }; this.shoes = [shoe(), shoe()];
    // tie + clipboard on a string
    this.tie = new Limb(0.034, 0.066, 0xc3203a, 12, 10, 0.3); this.root.parent.add(this.tie.mesh); this.tp = Array.from({ length: 7 }, () => V()); this.tq = Array.from({ length: 7 }, () => V());
    this.board = add(this.body, new THREE.Group()); const pap = canvasTex(256, 340, (c, w, h) => { c.fillStyle = '#fffef6'; c.fillRect(0, 0, w, h); c.fillStyle = '#c3203a'; c.font = '34px "Lilita One"'; c.fillText('VIOLATIONS', 28, 52); c.strokeStyle = '#8890a8'; c.lineWidth = 5; for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(58, 92 + i * 34); c.lineTo(110 + ((i * 67) % 110), 92 + i * 34); c.stroke(); c.strokeRect(26, 80 + i * 34, 18, 18); } });
    const inner = add(this.board, new THREE.Group()); inner.add(part(join(paint(rbox(0.15, 0.2, 0.014, 0.012, 4), 0xa86a35), paint(at(rbox(0.05, 0.022, 0.022, 0.012, 2), 0, 0.19, 0.014), 0xc9d0de)), CL)); const pg = part(new THREE.PlaneGeometry(0.26, 0.345), { map: pap, vc: false, ink: 0, side: 2 }); pg.position.set(0, -0.012, 0.0165); inner.add(pg); inner.position.y = -0.22; this.boardIn = inner;
    this.pen = part(join(paint(at(rev(profile(0, 0.014, 0.09, 0.008), { nu: 10 }), 0, 0, 0), 0x2b6be0)), { ink: 0.6 }); this.pen.visible = false; this.root.add(this.pen);
    // springs
    this.s = { hx: 0, hz: 0, vhx: 0, vhz: 0, hy: 0, vhy: 0, bx: 0, bz: 0, vbx: 0, vbz: 0, t: 0, vt: 0, sq: 0, vsq: 0, knee: 0, vk: 0 }; this.yaw = 0; this.pv = V(); this.blink = 2; this.mode = 'pogo'; this.t = 0; this.flat = 0; this.spin = new THREE.Quaternion(); this.sw = V();
    this.first = true;
  }
  kick(p) { this.s.vsq += p * 0.32; this.s.vhy -= p * 0.55; this.s.vk += p * 0.16; }
  // st: { tip:V3, lean:{x,y}, v:V3, comp, charge, yaw, mode, air }
  update(dt, st) {
    dt = Math.min(dt, 0.04); this.t += dt; const s = this.s, R = this.root, t = this.t;
    let dy = st.yaw - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * (1 - Math.exp(-dt * 9));
    // acceleration in body space drives every secondary motion
    const ax = clamp((st.v.x - this.pv.x) / Math.max(dt, 1e-3), -60, 60), ay = clamp((st.v.y - this.pv.y) / Math.max(dt, 1e-3), -120, 120), az = clamp((st.v.z - this.pv.z) / Math.max(dt, 1e-3), -60, 60); this.pv.copy(st.v);
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), lx = ax * cy - az * sy, lz = ax * sy + az * cy;
    const spr = (x, v, k, c, f) => { s[v] += (-k * s[x] - c * s[v] + f) * dt; s[x] += s[v] * dt; };
    spr('hx', 'vhx', 210, 9, -lz * 0.4 - ay * 0.25); spr('hz', 'vhz', 210, 9, lx * 0.4); spr('hy', 'vhy', 420, 13, 0); spr('bx', 'vbx', 60, 3, -lz * 0.8 + ay * 0.3 + st.v.y * 0.8); spr('bz', 'vbz', 60, 3, lx); spr('t', 'vt', 90, 7, -st.v.y * 9); spr('sq', 'vsq', 380, 15, 0); spr('knee', 'vk', 260, 16, st.v.y * 0.45);
    s.hx = clamp(s.hx, -0.5, 0.5); s.hz = clamp(s.hz, -0.4, 0.4); s.hy = clamp(s.hy, -0.12, 0.12); s.t = clamp(s.t, -0.5, 1.7); s.bx = clamp(s.bx, -1.4, 1.4); s.bz = clamp(s.bz, -1, 1); s.sq = clamp(s.sq, -0.25, 0.3); s.knee = clamp(s.knee, -0.12, 0.2);
    const tumble = st.mode === 'tumble', splat = st.mode === 'splat', win = st.mode === 'win';
    // root transform
    R.position.copy(st.tip); A.set(st.lean.x, 1, st.lean.y).normalize(); const ql = this.ql ||= new THREE.Quaternion(), qy = this.qy ||= new THREE.Quaternion(); ql.setFromUnitVectors(UP, A); qy.setFromAxisAngle(UP, this.yaw);
    if (tumble) { this.tw = (this.tw || 0) + dt; const ang = this.tw * 7.5; R.quaternion.setFromAxisAngle(A.set(Math.sin(this.tw * 0.7), 0.35, Math.cos(this.tw * 0.9)).normalize(), ang); A.set(0, 1.1, 0).applyQuaternion(R.quaternion); R.position.y += 1.1 - A.y; R.position.x -= A.x; R.position.z -= A.z; }
    else { this.tw = 0; if (win) ql.identity(); R.quaternion.copy(ql).multiply(qy); }
    let sx = 1 + s.sq * 0.6, sY = 1 - s.sq; if (splat) { const w = 1 + 0.12 * Math.sin(Math.min(1, st.st * 3) * 9) * Math.exp(-st.st * 5); ql.setFromAxisAngle(A.set(1, 0, 0), Math.PI / 2); R.quaternion.copy(qy).multiply(ql); A.set(0, 1.35, 0).applyQuaternion(R.quaternion); R.position.sub(A); R.position.y = 0.09; R.scale.set(1.28 * w, 1.08 * w, 0.2 / w); } else R.scale.set(sx, sY, sx);
    // pogo
    const comp = st.comp; this.pogo.position.set(0, 0, 0); this.pogo.rotation.set(0, 0, 0); this.pogo.visible = true;
    if (tumble) { this.pogo.position.set(0.7 * Math.sin(t * 5), 0.6 + 0.4 * Math.cos(t * 4), 0.7); this.pogo.rotation.set(t * 11, t * 5, 0); }
    if (splat) { this.pogo.position.set(1.0, 0.5, 0); this.pogo.rotation.set(0, 0, 0.35); }
    if (win) { this.pogo.position.set(-0.75, 0, -0.1); this.pogo.rotation.set(0.05, 0.3, 0.12); }
    this.frame.position.y = -comp; const y0 = 0.2, y1 = 0.56 - comp; this.spring.position.y = y0; this.spring.scale.y = Math.max(0.05, y1 - y0);
    // rider
    const crouch = win ? 0 : 0.10 + 0.32 * st.charge * Math.min(1, comp * 4) + s.knee, foot = win ? 0.03 : 0.62 - comp, hip = foot + (win ? 0.74 : 0.79) - crouch + s.hy * 0.3; const bz = win ? 0 : -0.27;
    this.body.position.set(0, hip, bz); const pitch = win ? 0.04 : 0.14 + 0.5 * st.charge * Math.min(1, comp * 4) + (tumble ? 0.3 * Math.sin(t * 13) : 0); this.torso.rotation.set(splat ? 0 : pitch, 0, s.hz * 0.3); this.torso.scale.set(1 + s.sq * 0.3, 1 - s.sq * 0.3, 1 + s.sq * 0.3);
    this.head.rotation.set(-pitch * 0.85 + s.hx * 0.8 + (win ? 0.22 : 0.04), 0, s.hz); this.head.position.y = s.hy * 0.5; this.head.scale.set(1 + s.sq * 0.2, 1 - s.sq * 0.35, 1 + s.sq * 0.2); this.stache.position.y = s.hy * 0.25;
    this.tails.forEach((g, i) => { g.rotation.set(clamp(-0.1 - s.t * 0.9, -1.5, 0.15) * -1 * -1, 0, (i ? 1 : -1) * Math.max(0, s.t) * 0.12); });
    // eyes
    this.blink -= dt; if (this.blink < -0.13) this.blink = 1.5 + Math.random() * 3; const shut = this.blink < 0 ? 1 : 0; for (const l of this.lids) { l.scale.set(1.04, 1.04, shut ? 1.9 : 1.15); l.position.y = 0.334; l.rotation.x = shut ? 1.25 : tumble ? -0.7 : 0.05; } const lookY = clamp(-st.v.y * 0.002, -0.018, 0.02); this.pup.forEach((p, i) => { p.position.y = 0.318 - lookY; p.visible = !shut; });
    // clipboard: hangs off the belt, or in the left hand when he writes
    const W = this.board; if (win) { W.position.set(0.16, 0.42, 0.42); W.rotation.set(-0.75, 0.15, 0.1); this.boardIn.position.y = 0; this.boardIn.scale.setScalar(1.25); } else { W.position.set(-0.33, 0.06, -0.05); W.rotation.set(s.bx, Math.PI / 2, 0); W.rotation.order = 'YXZ'; W.rotation.set(s.bz * 0.6 + 0.1, -Math.PI / 2, s.bx * 0.8); this.boardIn.position.y = -0.22; this.boardIn.scale.setScalar(1.05); }
    this.torso.updateMatrix(); this.body.updateMatrix();
    const T = (x, y, z, o) => o.set(x, y, z).applyMatrix4(this.torso.matrix).applyMatrix4(this.body.matrix), P1 = this.p1 ||= V(), P2 = this.p2 ||= V(), P3 = this.p3 ||= V(); this.pen.visible = win;
    for (const i of [0, 1]) {
      const sd = i ? -1 : 1; T(sd * 0.255, 0.535, 0, P1); // arms
      if (tumble) P2.set(sd * (0.6 + 0.15 * Math.sin(t * 17 + i)), hip + 0.75 + 0.3 * Math.sin(t * 21 + i * 2), 0.25 * Math.cos(t * 19 + i * 3)); else if (splat) P2.set(sd * 0.72, hip + 0.95, bz); else if (win) { if (i) P2.set(-0.02 + 0.06 * Math.sin(t * 19), hip + 0.5 + 0.035 * Math.sin(t * 31), 0.5); else P2.set(0.2, hip + 0.3, 0.4); } else P2.set(sd * 0.27, 1.56 - comp, 0.0);
      this.L[i].reach(P1, P2, 0.33, 0.33, P3.set(sd * 1, -0.75, -0.25)); this.hands[i].position.copy(P2); this.hands[i].rotation.set(0, 0, 0); if (win && i) { this.pen.position.copy(P2); this.pen.rotation.set(0.7, 0, 0.5); }
      P1.set(sd * 0.115, hip - 0.02, bz); const f = tumble ? 0.3 : splat ? 0.2 : 0; // legs
      P2.set(sd * (win ? 0.14 : 0.22 + f), foot + 0.09, win ? 0 : -0.03); if (tumble) { P2.y = hip - 0.55 + 0.25 * Math.sin(t * 18 + i * 3); P2.z = 0.4 * Math.sin(t * 15 + i * 2); }
      this.L[2 + i].reach(P1, P2, 0.38, 0.38, P3.set(sd * (win ? 0.1 : 0.75), 0, 1)); this.shoes[i].position.set(P2.x, P2.y - 0.075, P2.z); this.shoes[i].rotation.set(0, sd * 0.35, 0);
    }
    // tie: seven beads on a string, in world space so it whips around by itself
    R.updateMatrixWorld(); const q = this.tp, o = this.tq, seg = 0.066; T(0, 0.6, 0.2, P1); R.localToWorld(P1); T(0, 0.3, 0.6, P2); R.localToWorld(P2); const far = q[0].distanceToSquared(P1) > 4; if (this.first || far) { q.forEach((p, i) => { p.copy(P1); p.y -= i * seg; o[i].copy(p); }); this.first = false; }
    const wind = A.set(-st.v.x, -st.v.y, -st.v.z); q[0].copy(P1); for (let i = 1; i < 7; i++) { const p = q[i]; D.copy(p).sub(o[i]).multiplyScalar(0.965); o[i].copy(p); p.add(D); p.y -= 20 * dt * dt; p.addScaledVector(wind, dt * dt * (3.4 + Math.sin(t * 30 + i) * 1.8)); }
    const cz = this.cz ||= V(), fw = this.fw ||= V(); for (let k = 0; k < 6; k++) for (let i = 1; i < 7; i++) { const a = q[i - 1], b = q[i]; D.subVectors(b, a); const l = D.length() || 1e-3; if (i === 1) b.copy(a).addScaledVector(D, seg / l); else { a.addScaledVector(D, (l - seg) / l * 0.5); b.addScaledVector(D, -(l - seg) / l * 0.5); } T(0, 0.6 - i * 0.075, 0.03, cz); R.localToWorld(cz); D.subVectors(b, cz); const m = 0.255 - i * 0.003 + 0.012 * i; if (D.lengthSq() < m * m) b.copy(cz).addScaledVector(D.normalize(), m); q[0].copy(P1); }
    fw.set(1, 0, 0).transformDirection(this.torso.matrixWorld); this.tie.set((u, out) => { const f = u * 6, i = Math.min(5, Math.floor(f)); out.lerpVectors(q[i], q[i + 1], f - i); }, fw); this.tie.mesh.visible = !splat;
  }
}
export { Limb, canvasTex, patch };
