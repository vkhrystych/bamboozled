import { movePlat, platAt } from './level.js';
// The whole feel of the game. One hop never stops: land, 0.1 s of spring, up again.
export const TUNE = {
  g: 26, lo: 9.9, hi: 14.1, contact: 0.1,        // small hop, big hop (Space held while on the pole)
  run: 6.8, acc: 40, brake: 28,                  // air speed, how fast you reach it, how fast you stop
  dash: 18.5, dashT: 0.15, dashUp: 3.4, cutUp: 6.6, // blade dash; pop-up after it; pop-up after a cut lantern
  forg: 0.22, ledge: 0.38, kick: 1.3,            // rim forgiveness, how far below the rim still counts, off-centre throw
  kill: 1.75,                                    // the stakes are this tall
};
const V = (x = 0, y = 0, z = 0) => ({ x, y, z });
export class Sim {
  constructor(level) { this.L = level; this.p = V(); this.v = V(); this.events = []; this.deaths = 0; this.best = 0; this.total = 0; this.from = 0; this.reset(); }
  emit(type, o = {}) { this.events.push({ type, ...o }); }
  reset() {
    const { plats, lans, gates } = this.L; for (const p of plats) { p.ox = p.oz = p.vx = p.vz = p.dip = p.vd = 0; p.broken = false; p.hits = 0; } for (const l of lans) l.cut = false; for (const g of gates) g.cut = false;
    this.time = 0; this.climb = 0; this.foot = this.from; this.max = this.from; const f = plats[this.from]; for (const p of plats) movePlat(p, 0, 0);
    const [sx, , sz] = platAt(f, 0.41); Object.assign(this.p, { x: sx, y: f.y + 2.2, z: sz }); Object.assign(this.v, V()); this.state = 'air'; this.st = 0; this.c = null; this.dashes = 1; this.d = null; this.clean = 0; this.cutGrace = 0; this.ran = false; this.split = 0; this.emit('spawn');
  }
  step(dt, inp) {
    const T = TUNE, p = this.p, v = this.v; this.time += dt; this.st += dt; if (this.ran && this.state !== 'dead' && this.state !== 'win') { this.climb += dt; this.total += dt; }
    const A = this.L.plats; for (let i = Math.max(0, this.foot - 11), e = Math.min(A.length - 1, this.foot + 11); i <= e; i++) movePlat(A[i], this.time, dt);
    if (this.state === 'dead' || this.state === 'win') return;
    if (this.state === 'contact') return this.contact(dt, inp);
    if (inp.x || inp.z) this.ran = true;
    const ox = p.x, oy = p.y, oz = p.z;
    if (this.state === 'fall') { v.y -= T.g * dt; v.x *= 1 - 2 * dt; v.z *= 1 - 2 * dt; }
    else if (this.d) { const d = this.d; d.t -= dt; v.x = d.x * T.dash; v.z = d.z * T.dash; v.y = 0; if (d.t <= 0) { v.x = d.x * T.run; v.z = d.z * T.run; v.y = d.cut ? T.cutUp : T.dashUp; this.d = null; } }
    else {
      const tx = inp.x * T.run, tz = inp.z * T.run, push = Math.hypot(inp.x, inp.z) > 0.08, dx = tx - v.x, dz = tz - v.z, L = Math.hypot(dx, dz), a = (push ? T.acc : T.brake) * dt; if (L <= a) { v.x = tx; v.z = tz; } else { v.x += dx / L * a; v.z += dz / L * a; } v.y -= T.g * dt;
      if (inp.dash && this.dashes > 0) { let x = inp.x, z = inp.z, l = Math.hypot(x, z); if (l < 0.2) { x = inp.fx; z = inp.fz; l = Math.hypot(x, z) || 1; } this.d = { x: x / l, z: z / l, t: T.dashT, cut: false }; this.dashes--; this.ran = true; this.emit('dash', { x: x / l, z: z / l }); }
    }
    p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
    if (this.state !== 'fall') { this.blade(ox, oy, oz); this.fences(ox, oz); if (this.poles(oy)) return; }
    const F = this.L.plats; let low = 1e9; for (let i = Math.max(0, this.foot - 1); i <= Math.min(F.length - 1, this.foot + 2); i++) if (F[i].kind !== 'bell') low = Math.min(low, F[i].y);
    if (this.state === 'air' && !this.d && p.y < low - 1.3) { this.state = 'fall'; this.st = 0; this.emit('fall'); }
    const kill = p.y < low - 1 ? this.L.ground(p.x, p.z) + T.kill : -1e9; if (p.y < kill) { p.y = kill; this.state = 'dead'; this.st = 0; this.deaths++; const n = this.max; const rec = n > this.best; this.best = Math.max(this.best, n); this.emit('dead', { n, rec, time: this.split, vx: v.x, vz: v.z, vy: v.y }); }
  }
  blade(ox, oy, oz) { // lanterns and the bell: closest point of this step's move, measured from the rider's chest
    const p = this.p; if (this.d || this.cutGrace > this.time) for (const l of this.L.lans) if (!l.cut && Math.hypot(l.x - p.x, l.y - p.y - 1.1, l.z - p.z) < 1.75) { l.cut = true; this.dashes = 1; if (this.d) this.d.cut = true; else this.v.y = Math.max(this.v.y, TUNE.cutUp); this.emit('lantern', { l }); }
    if (this.d) this.cutGrace = this.time + 0.09;
    const b = this.L.plats[this.L.count - 1]; if (this.foot >= this.L.count - 3 && Math.hypot(b.x - p.x, b.z - p.z) < 1.5 && p.y > b.y - 1.8 && p.y < b.y + 3.2) { this.state = 'win'; this.st = 0; this.split = this.climb; this.max = this.best = b.i; this.v.x = this.v.y = this.v.z = 0; this.emit('win'); }
  }
  fences(ox, oz) {
    const p = this.p, v = this.v; for (const g of this.L.gates) { if (g.cut) continue; const s = (p.x - g.x) * g.nx + (p.z - g.z) * g.nz, w = (ox - g.x) * g.nx + (oz - g.z) * g.nz, side = w < 0 ? -1 : 1; if (s * side > 0.32 || Math.abs(w) > 3) continue; const lat = Math.abs((p.x - g.x) * g.nz - (p.z - g.z) * g.nx); if (lat > g.hw || p.y > g.top) continue;
      if (this.d || this.cutGrace > this.time) { g.cut = true; this.emit('gate', { g, y: p.y + 1.1 }); } else { const vn = (v.x * g.nx + v.z * g.nz) * -side; if (vn > 0) { v.x += g.nx * side * vn * 1.7; v.z += g.nz * side * vn * 1.7; this.emit('bonk', { power: vn, gate: g }); } const k = 0.33 - s * side; p.x += g.nx * side * k; p.z += g.nz * side * k; } }
  }
  poles(oy) {
    const T = TUNE, p = this.p, v = this.v; const A = this.L.plats; for (let i = Math.max(0, this.foot - 6), e = Math.min(A.length - 1, this.foot + 6); i <= e; i++) { const q = A[i]; if (q.broken || q.kind === 'bell') continue; const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz); if (d > q.r + 0.6) continue;
      if (v.y <= 0.01 && oy >= q.y - T.ledge && p.y <= q.y && d < q.r + T.forg) { this.land(q, dx, dz, d); return true; }
      if (p.y < q.y - T.ledge && d < q.r + 0.1) { const nx = dx / (d || 1), nz = dz / (d || 1), vn = v.x * nx + v.z * nz; p.x = q.x + nx * (q.r + 0.1); p.z = q.z + nz * (q.r + 0.1); if (vn < 0) { v.x -= nx * vn * 1.4; v.z -= nz * vn * 1.4; if (vn < -1.5) { q.vx -= nx * -vn * -0.4; this.emit('bonk', { power: -vn, q }); } } } }
    return false;
  }
  land(q, dx, dz, d) {
    const p = this.p, v = this.v, k = d > q.r ? q.r / d : 1; dx *= k; dz *= k; this.d = null; const imp = -v.y; q.hits++; const first = q.i > this.max; this.foot = q.i; if (first) { this.max = q.i; this.split = this.climb; } this.dashes = 1;
    const center = d < q.r * 0.36; this.clean = center ? this.clean + 1 : 0; this.c = { q, dx, dz, t: 0, hi: false, imp }; this.state = 'contact'; this.st = 0; p.y = q.y;
    q.vx += v.x * 0.28 + dx / q.r * 1.3; q.vz += v.z * 0.28 + dz / q.r * 1.3; q.vd -= imp * 0.22; this.emit('land', { q, dx, dz, imp, first, center });
  }
  contact(dt, inp) {
    const T = TUNE, c = this.c, q = c.q, p = this.p, v = this.v; c.t += dt; if (inp.hi) c.hi = true; p.x = q.x + c.dx; p.z = q.z + c.dz; p.y = q.y; const dur = q.auto ? 0.15 : T.contact; if (c.t < dur) return;
    v.y = q.auto || (c.hi ? T.hi : T.lo); v.x = v.x * 0.8 + c.dx / q.r * T.kick; v.z = v.z * 0.8 + c.dz / q.r * T.kick; if (q.auto) { v.x *= 0.5; v.z *= 0.5; }
    this.state = 'air'; this.st = 0; this.c = null; p.y += 0.02; q.vd -= 1.5; this.emit('jump', { q, hi: c.hi, auto: q.auto, v: v.y }); if (q.kind === 'dry') { q.broken = true; this.emit('crack', { q }); }
  }
  // where the stick meets the height of the pole it is heading for, if the keys stay as they are
  predict(inp, out) {
    const T = TUNE, F = this.L.plats, q0 = F[Math.min(F.length - 1, this.foot + 1)]; if (this.state !== 'air' || this.d) return null; let { x, y, z } = this.p, vx = this.v.x, vy = this.v.y, vz = this.v.z, h = 1 / 60;
    for (let i = 0; i < 120; i++) { const tx = inp.x * T.run, tz = inp.z * T.run, dx = tx - vx, dz = tz - vz, L = Math.hypot(dx, dz), a = (Math.hypot(inp.x, inp.z) > 0.08 ? T.acc : T.brake) * h; if (L <= a) { vx = tx; vz = tz; } else { vx += dx / L * a; vz += dz / L * a; } vy -= T.g * h; const oy = y; x += vx * h; y += vy * h; z += vz * h; if (vy < 0) for (let j = Math.max(0, this.foot - 2); j < Math.min(F.length, this.foot + 4); j++) { const q = F[j]; if (!q.broken && q.kind !== 'bell' && oy >= q.y && y <= q.y && Math.hypot(x - q.x, z - q.z) < q.r + T.forg) { out.x = x; out.y = q.y; out.z = z; return q; } } if (y < Math.min(q0.y, F[this.foot].y) - 0.6) break; }
    out.x = x; out.y = q0.y; out.z = z; return null;
  }
}
