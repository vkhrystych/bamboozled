import { TUNE } from './sim.js';
// Plays the level: used by the tests and by ?bot=1. `skill` 1 = perfect, lower = sloppy hands.
export class Bot {
  constructor(sim, skill = 1, rand = Math.random) { this.s = sim; this.skill = skill; this.r = rand; this.out = { x: 0, z: 0, charge: false }; this.plan = null; }
  next() { const s = this.s, f = s.foot; if (s.c) (this.lp ||= s.p.clone()).copy(s.p); const i = s.foot.i < 0 ? 0 : s.foot.i + 1; return s.level.plats[Math.min(i, s.level.plats.length - 1)]; }
  aim(pl, tAhead) { // a good landing spot on a platform, where it will be in tAhead seconds
    let x = pl.pos.x, z = pl.pos.z; const m = pl.opt.move, s = this.s;
    if (m && m.ax !== 'y') { const f = (t) => Math.sin((t / m.per) * Math.PI * 2 + pl.i) * m.amp, d = f(s.time + tAhead) - f(s.time); if (m.ax === 'r') { x += Math.cos(pl.ang) * d; z += Math.sin(pl.ang) * d; } else { x -= Math.sin(pl.ang) * d; z += Math.cos(pl.ang) * d; } }
    const from = s.foot.i < 0 ? s.p : s.foot.pos;
    const ring = pl.def.prims[0]; if (ring.t === 'ring' && ring.R > 0 && pl.kind !== 'donut') { const dx = from.x - x, dz = from.z - z, L = Math.hypot(dx, dz); x += dx / L * ring.R; z += dz / L * ring.R; }
    if (pl.kind === 'cheese') { const L = pl.def; const q = this.v3 ||= s.p.clone(); q.set(0, 0, -1.1); q.applyQuaternion(pl.quat); x += q.x; z += q.z; }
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
      if (s.sk < 1) { const [x, z] = this.aim(tgt, tf), t = Math.max(tf, 0.12), g = (v) => Math.max(-1, Math.min(1, v)); o.x = g(2 * ((x - s.p.x) - s.v.x * t) / (t * t) / T.air / s.sk) * 0.7; o.z = g(2 * ((z - s.p.z) - s.v.z * t) / (t * t) / T.air / s.sk) * 0.7; return o; }
      const [x, z] = this.aim(tgt, tf), t = Math.max(tf, 0.12); let ax = (x - s.p.x) / t / T.run, az = (z - s.p.z) / t / T.run; const L = Math.hypot(ax, az); if (L > 1) { ax /= L; az /= L; } o.x = ax; o.z = az;
    } else { o.x = o.z = 0; }
    return o;
  }
}

// A person at a keyboard: eight directions, 0.2 s late, aims the camera a few degrees off, misjudges the charge.
export class Human {
  constructor(sim, rand, o = {}) { this.s = sim; this.r = rand; this.o = { delay: 0.2, aim: 0.1, charge: 0.16, dead: 0.45, ...o }; this.b = new Bot(sim, 1, rand); this.out = { x: 0, z: 0, charge: false }; this.q = []; this.t = 0; this.land = sim.p.clone(); this.keys = [0, 0]; }
  g() { return this.r() + this.r() + this.r() - 1.5; }
  update(dt) {
    const s = this.s, o = this.out, H = this.o; this.t += dt; const tgt = this.b.next();
    if (s.c && s.c !== this.cc) { this.cc = s.c; this.dirSet = false; this.err = this.g() * H.aim * 1.6; this.cerr = this.g() * H.charge * 1.6; this.q.length = 0; }
    let [x, z] = this.b.aim(tgt, 0.5); const dx = x - s.p.x, dz = z - s.p.z, a = (this.dirSet && s.state !== 'contact') ? this.dir : (this.dir = Math.atan2(dx, dz) + (this.err || 0)), fx = Math.sin(a), fz = Math.cos(a); this.dirSet = true;
    if (s.state === 'contact') { // hold space and forward, let go when it looks about right
      const dy = tgt.pos.y - tgt.off + tgt.def.top - s.p.y, c = s.c, need = Math.sqrt(2 * TUNE.g * Math.max(0.4, dy + 1.1)) / c.bounce, want = Math.min(1, Math.max(0, (need - TUNE.v0) / (TUNE.v1 - TUNE.v0))) + (this.cerr || 0);
      o.charge = c.t < 0.12 || c.charge < want; const far = 1; if (c.t < 0.05) { this.look = this.t + H.delay; this.per = this.g() * 0.8; this.ready = false; } else if (this.t >= this.look && !c.plat.def.auto) { // let go of space when the arc reaches the food
        this.look = this.t + H.delay * 0.5; const L = Math.hypot(dx, dz), p = s.preview({ x: fx, z: fz }, this.pts ||= [], this.land); this.ready = !!p && (!p.plat || ((this.land.x - s.p.x) * dx + (this.land.z - s.p.z) * dz) / L > L - 0.5 + this.per); } if (this.ready === false && c.t > 0.12 && c.charge < 1) o.charge = true;  o.x = fx * far; o.z = fz * far; this.held = { x: o.x, z: o.z }; this.keys = [far, 0]; this.next = this.t; return o;
    }
    o.charge = true; if (s.state !== 'air') { o.x = o.z = 0; return o; }
    if (this.t >= (this.next || 0)) { this.next = this.t + 0.05; const p = s.predict(this.held || { x: 0, z: 0 }, this.land), T2 = Math.max(0.05, (s.v.y + Math.sqrt(Math.max(0, s.v.y ** 2 - 2 * TUNE.g * (tgt.pos.y + tgt.def.top - s.p.y)))) / TUNE.g); let ex, ez; if (p && p.plat === tgt) { ex = x - this.land.x; ez = z - this.land.z; } else { ex = x - s.p.x - s.v.x * T2; ez = z - s.p.z - s.v.z * T2; } const f = ex * fx + ez * fz, r = ex * fz - ez * fx, m = tgt.def.rad * 0.45, [kf, kr] = this.keys; // watch the ring: on the food = keep doing it, past it = let go or pull back, short = push
      this.q.push([this.t + H.delay, f > m ? 1 : f < -m * 1.6 ? -1 : f < -m * 0.7 ? 0 : kf, Math.abs(r) > H.dead ? Math.sign(r) : 0]); }
    while (this.q.length && this.q[0][0] <= this.t) { const e = this.q.shift(); this.keys = [e[1], e[2]]; }
    const [f, r] = this.keys; let ox = fx * f + fz * r, oz = fz * f - fx * r; const L = Math.hypot(ox, oz); if (L > 1) { ox /= L; oz /= L; } o.x = ox; o.z = oz; this.held = { x: ox, z: oz }; return o;
  }
}
