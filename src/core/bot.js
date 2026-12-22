import { TUNE } from './sim.js';
// Plays the level: used by the tests and by ?bot=1. `skill` 1 = perfect, lower = sloppy hands.
export class Bot {
  constructor(sim, skill = 1, rand = Math.random) { this.s = sim; this.skill = skill; this.r = rand; this.out = { x: 0, z: 0, charge: false }; this.plan = null; }
  next() { const s = this.s, f = s.foot; if (s.c) (this.lp ||= s.p.clone()).copy(s.p); if (f.kind === 'cheese') { const q = this.v2 ||= s.p.clone(); q.copy(s.c ? s.p : (this.lp || s.p)).sub(f.pos).applyQuaternion(f.inv); if (q.z < 1.2) return f; } const i = s.foot.i < 0 ? 0 : s.foot.i + 1; return s.level.plats[Math.min(i, s.level.plats.length - 1)]; }
  aim(pl, tAhead) { // a good landing spot on a platform, where it will be in tAhead seconds
    let x = pl.pos.x, z = pl.pos.z; const m = pl.opt.move, s = this.s;
    if (m && m.ax !== 'y') { const f = (t) => Math.sin((t / m.per) * Math.PI * 2 + pl.i) * m.amp, d = f(s.time + tAhead) - f(s.time); if (m.ax === 'r') { x += Math.cos(pl.ang) * d; z += Math.sin(pl.ang) * d; } else { x -= Math.sin(pl.ang) * d; z += Math.cos(pl.ang) * d; } }
    const from = s.foot.i < 0 ? s.p : s.foot.pos;
    const ring = pl.def.prims[0]; if (ring.t === 'ring' && ring.R > 0) { const dx = from.x - x, dz = from.z - z, L = Math.hypot(dx, dz); x += dx / L * ring.R; z += dz / L * ring.R; }
    if (pl.kind === 'egg') { const dx = from.x - x, dz = from.z - z, L = Math.hypot(dx, dz); x += dx / L * 1.3; z += dz / L * 1.3; }
    if (pl.kind === 'cheese') { const L = pl.def; const q = this.v3 ||= s.p.clone(); s.foot === pl ? q.set(0.95, 0, 2.7) : q.set(-0.6, 0, -2.4); q.applyQuaternion(pl.quat); x += q.x; z += q.z; }
    if (pl.kind === 'cake') { const L = Math.hypot(from.x - x, from.z - z); x += (from.x - x) / L * 2.4; z += (from.z - z) / L * 2.4; }
    return [x + (this.ex || 0), z + (this.ez || 0)];
  }
  update() {
    const s = this.s, o = this.out, T = TUNE; o.charge = false;
    if (s.state === 'contact') {
      const c = s.c, tgt = this.next();
      if (this.cc !== c) { this.cc = c; const e = (1 - this.skill) * 1.6, g = () => (this.r() + this.r() + this.r() - 1.5) * e; this.ex = g(); this.ez = g(); this.wantErr = g() * 0.12; }
      const v = this.v ||= s.v.clone(); let dy = tgt.pos.y - tgt.off + tgt.def.top - s.p.y + (tgt.opt.move?.ax === 'y' ? tgt.opt.move.amp : 0);
      const auto = c.plat.def.auto, d = c.plat.def, k = auto ? 0.62 : 1; let apex = 1.25 + (tgt === s.foot ? 1.4 : 0), vy, lx, lz, L;
      for (let j = 0; j < 8; j++, apex += 0.35) { // jump higher when a low arc cannot cover the distance
        vy = auto ? auto.v : Math.max(Math.sqrt(2 * T.g * (dy + apex)), T.v0 * c.bounce);
        const disc = vy * vy - 2 * T.g * dy, tf = (vy + Math.sqrt(Math.max(0, disc))) / T.g, [x, z] = this.aim(tgt, tf + 0.3), lv = Math.min(vy, 14.5);
        lx = ((x - s.p.x) / tf / k - s.n.x * lv * d.kick - c.vx * d.slip) / (lv * T.reach) / T.lean; lz = ((z - s.p.z) / tf / k - s.n.z * lv * d.kick - c.vz * d.slip) / (lv * T.reach) / T.lean;
        L = Math.hypot(lx, lz); if (L < 1.02 || auto || vy / c.bounce > T.v1) break;
      }
      if (!auto) { const nc = Math.min(1, Math.max(0, (vy / c.bounce - T.v0) / (T.v1 - T.v0))) ** (1 / 0.9) + (this.wantErr || 0); o.charge = c.charge < nc && c.rel < 0 && c.charge < 1; }
      if (L > 1) { lx /= L; lz /= L; } o.x = lx; o.z = lz;
      if (!auto && !o.charge && c.rel < 0 && c.t < 0.2) o.charge = dy > 0.5;
    } else if (s.state === 'air') {
      const tgt = this.next(), y = tgt.pos.y + tgt.def.top, dy = y - s.p.y, disc = s.v.y * s.v.y - 2 * T.g * dy, tf = disc > 0 ? (s.v.y + Math.sqrt(disc)) / T.g : 0.3;
      const [x, z] = this.aim(tgt, tf), t = Math.max(tf, 0.12); let ax = 2 * ((x - s.p.x) - s.v.x * t) / (t * t) / T.air, az = 2 * ((z - s.p.z) - s.v.z * t) / (t * t) / T.air; const L = Math.hypot(ax, az); if (L > 1) { ax /= L; az /= L; } o.x = ax; o.z = az;
    } else { o.x = o.z = 0; }
    return o;
  }
}
