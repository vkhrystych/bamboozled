import { TUNE as T } from './sim.js'; import { platAt } from './level.js';
// Knows the physics. h = null: perfect hands. Otherwise a person: late, a little off, eight directions only.
export class Bot {
  constructor(sim, rand = Math.random, h = null) { this.s = sim; this.r = rand; this.h = h; this.o = { x: 0, z: 0, hi: false, dash: false, fx: 0, fz: -1 }; this.q = []; this.t = 0; this.n = [0, 0, 0]; this.k = [0, 0]; }
  g() { return (this.r() + this.r() + this.r() - 1.5) / 0.75; }
  fall(y, vy) { const dy = y - this.s.p.y, D = vy * vy - 2 * T.g * dy; return D < 0 ? 0 : (vy + Math.sqrt(D)) / T.g; }
  update(dt) {
    const s = this.s, o = this.o, F = s.L.plats, h = this.h; this.t += dt; o.dash = false; if (s.time < 0.02) this.up = false; if (s.c) this.up = true; if (!this.up) { o.x = o.z = 0; o.hi = false; return o; } const q = F[Math.min(F.length - 1, s.foot + 1)]; if (s.c && s.c !== this.cc) { this.cc = s.c; this.n = h ? [this.g() * h.aim, this.g() * h.aim, this.g() * h.time] : [0, 0, 0]; this.k = [0, 0]; this.q.length = 0; this.slip = h && this.r() < h.slip; this.shot = false; }
    const lan = q.lans.find((l) => !l.cut), gate = q.gate && !q.gate.cut ? q.gate : null;
    if (s.state === 'contact') { let hi = true; if (!lan && !gate) { const tf = (T.lo + Math.sqrt(Math.max(0, T.lo ** 2 - 2 * T.g * (q.y - s.p.y)))) / T.g, D = Math.hypot(q.x - s.p.x, q.z - s.p.z); hi = T.lo ** 2 / 2 / T.g < q.y - s.p.y + 0.35 + (q.ay ? 1 : 0) || D > tf * T.run * 0.93 + 0.1; } if (this.slip) hi = !hi; o.hi = hi; return this.steer(q, lan, 0.4, dt); }
    o.hi = false; if (s.state !== 'air') { o.x = o.z = 0; return o; }
    if (lan) { const dx = lan.x - s.p.x, dz = lan.z - s.p.z, D = Math.hypot(dx, dz), hy = Math.abs(lan.y - s.p.y - 1.1); if (s.dashes && !s.d && D < 3.6 + this.n[2] * 6 && hy < 1.35 && s.v.y < 7) { this.dash(dx, dz, D); return o; } return this.steer({ x: lan.x, z: lan.z, y: lan.y - 1.6, fly: true }, null, Math.max(0.12, this.fall(lan.y - 1.6, s.v.y)), dt); }
    const t = Math.max(0.03, this.fall(q.kind === 'bell' ? q.y - 1 : q.y, s.v.y)), [tx, , tz] = platAt(q, s.time + t), dx = tx - s.p.x, dz = tz - s.p.z, D = Math.hypot(dx, dz);
    if (gate) { const d = -((s.p.x - gate.x) * gate.nx + (s.p.z - gate.z) * gate.nz); if (d < 1.9 + this.n[2] * 5 && d > 0 && s.dashes && !s.d) { this.dash(dx, dz, D); return o; } }
    else if (s.dashes && !s.d && D - q.r * 0.5 > t * T.run + (h ? 1.1 : 0.05) && s.v.y < 0.6 + this.n[2] * 14) { this.dash(dx, dz, D); return o; }
    return this.steer(q, null, t, dt);
  }
  dash(dx, dz, D) { const o = this.o, e = this.h ? this.n[0] * 0.18 : 0, c = Math.cos(e), n = Math.sin(e); o.x = (dx * c - dz * n) / D; o.z = (dx * n + dz * c) / D; o.dash = true; this.q.length = 0; this.k = [1, 0]; }
  steer(q, lan, t, dt) {
    const s = this.s, o = this.o, h = this.h; if (lan) q = { ...lan, fly: true }; const [px, , pz] = q.fly || q.bx === undefined ? [q.x, 0, q.z] : platAt(q, s.time + t); let dx = px - s.p.x, dz = pz - s.p.z;
    if (!h) { const a = 1 / Math.max(t, 0.03) / T.run; let x = dx * a, z = dz * a; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } o.x = x; o.z = z; return o; }
    // person: frame turned towards the next pole, keys on/off, decisions arrive late but anticipate a bit
    const a = Math.atan2(q.x - (s.L.plats[s.foot].x), q.z - (s.L.plats[s.foot].z)) + this.n[0] * 0.05, fx = Math.sin(a), fz = Math.cos(a), ld = h.delay * (1 + this.n[2]), ex = dx - s.v.x * ld + fx * this.n[1], ez = dz - s.v.z * ld + fz * this.n[1], f = ex * fx + ez * fz, r = ex * fz - ez * fx + this.n[0] * 0.6, vf = s.v.x * fx + s.v.z * fz, slide = vf * Math.abs(vf) / (2 * T.brake), vr = s.v.x * fz - s.v.z * fx, sr = vr * Math.abs(vr) / (2 * T.brake);
    if ((this.nx = (this.nx || 0) - dt) <= 0) { this.nx = 0.03; this.q.push([this.t + h.delay, f > slide + 0.12 ? 1 : f < slide - 0.4 ? -1 : 0, Math.abs(r - sr) > 0.42 ? Math.sign(r - sr) : 0]); if (!this.s.c && s.st < 0.04 && !this.k[0]) this.k = [1, 0]; } while (this.q.length && this.q[0][0] <= this.t) { const e = this.q.shift(); this.k = [e[1], e[2]]; }
    const [kf, kr] = this.k; let x = fx * kf + fz * kr, z = fz * kf - fx * kr; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } o.x = x; o.z = z; return o;
  }
}
export const HANDS = { newbie: { delay: 0.24, aim: 0.5, time: 0.16, slip: 0.07 }, player: { delay: 0.19, aim: 0.36, time: 0.1, slip: 0.025 }, master: { delay: 0.14, aim: 0.2, time: 0.05, slip: 0.004 } };
