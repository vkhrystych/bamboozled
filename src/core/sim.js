import * as THREE from 'three';
import { sdShape } from './shapes.js';
import { movePlatform } from './level.js';

export const TUNE = {
  g: 22, v0: 7.6, v1: 13.7,           // free hop / fully charged launch speed
  chargeTime: 0.55, holdMax: 1.35,    // seconds to full charge / before the spring gives up
  lean: 0.44, leanAir: 7, leanGround: 6.5,
  air: 5.2, vmax: 8.5, reach: 1.15,
  fall: 5.5,                          // metres below the last footing = you are done
  tipR: 0.1, bodyR: 0.32, body: [0.95, 1.95],
};
export const FLOOR = { i: -1, kind: 'table', zone: 0, floor: true, pos: new THREE.Vector3(), quat: new THREE.Quaternion(), inv: new THREE.Quaternion(), vel: new THREE.Vector3(), off: 0, dead: 0, topY: 0, opt: {}, def: { bounce: 1, soft: 0.8, dent: 0.02, slip: 0.2, kick: 0, squash: 0, shear: 0, top: 0 } };
export const DISH = { ...FLOOR, i: -2, kind: 'dish', floor: false, dish: true, def: { ...FLOOR.def, bounce: 0.8, slip: 0.7, kick: 0.6 } };

const V = () => new THREE.Vector3(), _l = V(), _a = V(), _n = V(), _q = V();
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export class Sim {
  constructor(level) {
    this.level = level; this.events = []; this.time = 0;
    this.p = V(); this.v = V(); this.lean = new THREE.Vector2(); this.n = V(); this.hit = null;
    this.falls = 0; this.hops = 0; this.total = 0; this.best = 0; this.running = false;
    this.reset();
  }
  reset() {
    this.p.copy(this.level.start); this.p.y = 1.6; this.v.set(0, 0, 0); this.lean.set(0, 0);
    this.state = 'air'; this.c = null; this.foot = FLOOR; this.footY = 0; this.climb = 0; this.peak = 0; this.st = 0; this.spin = 0; this.maxI = -1;
    for (const p of this.level.plats) { p.landed = false; p.dead = 0; p.off = 0; }
    this.emit('spawn');
  }
  emit(type, o = {}) { this.events.push({ type, ...o }); }

  // distance to the world; remembers which thing was closest in this.hit
  sd(x, y, z, cam = false) {
    let d = y, hit = FLOOR;
    if (H2(x, z) > this.level.tableR) d = y + 60;
    for (const p of this.level.plats) {
      if (p.dead > 0) continue;
      const dx = x - p.pos.x, dy = y - p.pos.y, dz = z - p.pos.z, b = p.bound + 1.2;
      if (dx * dx + dy * dy + dz * dz > b * b) { continue; }
      _l.set(dx, dy, dz).applyQuaternion(p.inv);
      const e = sdShape(p.shape, _l.x, _l.y, _l.z); if (e < d) { d = e; hit = p; }
    }
    for (const t of this.level.tower) {
      if (y < t.y - 3 || y > t.y + t.h + 3) continue;
      const a = H2(x - t.x, z - t.z) - (t.r + (cam ? 0.5 : 0)), b = Math.abs(y - t.y - t.h / 2) - t.h / 2;
      const e = H2(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0); if (e < d) { d = e; hit = DISH; }
    }
    this.hit = hit; return d;
  }
  normal(x, y, z, out) {
    const e = 0.02, h = this.hit;
    out.set(this.sd(x + e, y, z) - this.sd(x - e, y, z), this.sd(x, y + e, z) - this.sd(x, y - e, z), this.sd(x, y, z + e) - this.sd(x, y, z - e));
    this.hit = h; if (out.lengthSq() < 1e-12) out.set(0, 1, 0); return out.normalize();
  }
  axis(out = V()) { return out.set(this.lean.x, 1, this.lean.y).normalize(); }

  step(dt, inp) { // inp: { x, z (world lean wish, |.|<=1), charge }
    this.time += dt; this.st += dt;
    for (const p of this.level.plats) {
      if (p.dead > 0) { p.dead -= dt; if (p.dead <= 0) { p.dead = 0; this.emit('regrow', { plat: p }); } }
      if (p.crack > 0) { p.crack -= dt; if (p.crack <= 0 && this.c?.plat !== p) { p.dead = 4; this.emit('crumble', { plat: p }); } else if (p.crack <= 0) p.crack = 0.05; }
      movePlatform(p, this.time, dt);
    }
    if (this.running && this.state !== 'win') { this.total += dt; if (this.state !== 'splat') this.climb += dt; }
    if (this.state === 'air') this.airStep(dt, inp);
    else if (this.state === 'contact') this.contactStep(dt, inp);
    else if (this.state === 'tumble') this.tumbleStep(dt);
    if (this.state === 'air' || this.state === 'contact') this.peak = Math.max(this.peak, this.footY);
  }

  airStep(dt, inp) {
    const T = TUNE, { p, v, lean } = this, k = 1 - Math.exp(-T.leanAir * dt);
    lean.x += (inp.x * T.lean - lean.x) * k; lean.y += (inp.z * T.lean - lean.y) * k;
    v.x += inp.x * T.air * dt; v.z += inp.z * T.air * dt;
    const s = H2(v.x, v.z); if (s > T.vmax) { v.x *= T.vmax / s; v.z *= T.vmax / s; }
    v.y = Math.max(v.y - T.g * dt, -36); p.addScaledVector(v, dt);
    // tip first
    if (this.sd(p.x, p.y, p.z) < 0) {
      const d = this.sd(p.x, p.y, p.z), hit = this.hit, n = this.normal(p.x, p.y, p.z, _n);
      if (n.y > 0.4) {
        const rel = v.y - hit.vel.y;
        p.addScaledVector(n, -d);
        if (rel < 0.5) return this.land(hit, n, -rel);
      } else { p.addScaledVector(n, -d); const vn = v.dot(n); if (vn < 0) { v.addScaledVector(n, -1.3 * vn); this.emit('bonk', { plat: hit, power: -vn, at: p.clone(), n: n.clone() }); } }
    }
    this.axis(_a);
    for (const h of T.body) {
      _q.copy(p).addScaledVector(_a, h); const d = this.sd(_q.x, _q.y, _q.z) - T.bodyR;
      if (d < 0) {
        const hit = this.hit, n = this.normal(_q.x, _q.y, _q.z, _n); p.addScaledVector(n, -d); const vn = v.dot(n);
        if (vn < 0) { v.addScaledVector(n, -1.4 * vn); if (vn < -1) this.emit('bonk', { plat: hit, power: -vn, at: _q.clone(), n: n.clone() }); }
      }
    }
    if (p.y < this.footY - T.fall && v.y < 0) { this.state = 'tumble'; this.st = 0; this.from = this.footY; this.emit('tumble', { from: this.footY, plat: this.foot }); }
  }

  land(hit, n, impact) {
    const { p, v } = this, local = p.clone().sub(hit.pos).applyQuaternion(hit.inv), def = hit.def;
    this.state = 'contact'; this.st = 0; this.n.copy(n); this.hops++;
    let bounce = def.bounce, yolk = false, wedge = false;
    if (def.yolk && H2(local.x, local.z) < def.yolk.r) { bounce = def.yolk.bounce; yolk = true; }
    if (hit.kind === 'donut' && H2(local.x, local.z) < 0.36 * (hit.opt.s || 1)) { bounce *= 0.8; wedge = true; }
    this.c = { plat: hit, local, t: 0, rel: -1, charge: 0, impact, sink: 0, comp: 0, bounce, yolk, wedge, vx: v.x - hit.vel.x, vz: v.z - hit.vel.z, soft: def.soft * (wedge ? 2 : 1) };
    const first = !hit.landed && hit.i >= 0; hit.landed = true;
    this.foot = hit; this.footY = p.y; if (hit.i > this.maxI) this.maxI = hit.i; this.best = Math.max(this.best, this.footY);
    if (def.crumble && !hit.crack) hit.crack = 0.9;
    v.set(0, 0, 0); this.emit('land', { plat: hit, local, impact, n: n.clone(), first, yolk, wedge });
    if (def.win) { this.state = 'win'; this.running = false; this.emit('win'); }
  }

  contactStep(dt, inp) {
    const T = TUNE, c = this.c, { lean, p } = this, hit = c.plat, def = hit.def, k = 1 - Math.exp(-T.leanGround * dt);
    lean.x += (inp.x * T.lean - lean.x) * k; lean.y += (inp.z * T.lean - lean.y) * k;
    c.t += dt; const tc = 0.085 * c.soft, tr = 0.05 + 0.02 * c.soft;
    if (def.slip >= 0.5) { // greasy food keeps you moving while you stand on it
      c.local.add(_l.set(c.vx, 0, c.vz).applyQuaternion(hit.inv).multiplyScalar(dt * 0.42)); const f = Math.exp(-3.2 * dt); c.vx *= f; c.vz *= f;
    }
    if (def.auto) {
      const a = def.auto, u = clamp(c.t / a.delay, 0, 1);
      if (hit.kind === 'toaster') hit.off = -0.5 * Math.min(1, u * 2.2);
      c.comp = 0.35 * Math.min(1, u * 2); c.sink = def.dent * Math.min(1, c.t / 0.08); c.charge = u;
      if (c.t >= a.delay) { hit.pos.y -= hit.off; hit.off = hit.off0 = 0; return this.launch(a.v, true); }
    } else if (c.rel < 0) {
      const u = Math.sin(clamp(c.t / tc, 0, 1) * Math.PI / 2), hard = clamp(c.impact / 14, 0.35, 1);
      if (inp.charge) { c.charge = Math.min(1, c.charge + dt / T.chargeTime); if (c.t > 0.75) { const w = (c.t - 0.75) * 0.55; lean.x += Math.sin(c.t * 13) * w * dt * 2; lean.y += Math.cos(c.t * 11) * w * dt * 2; } }
      c.sink = def.dent * u * (0.55 * hard + 0.45 * c.charge); c.comp = u * (0.14 * hard + 0.34 * c.charge);
      if ((c.t >= tc && !inp.charge) || c.t > T.holdMax) { c.rel = 0; c.s0 = c.sink; c.c0 = c.comp; }
    } else {
      c.rel += dt; const u = 1 - clamp(c.rel / tr, 0, 1); c.sink = c.s0 * u; c.comp = c.c0 * u;
      if (c.rel >= tr) return this.launch();
    }
    p.copy(c.local).applyQuaternion(hit.quat).add(hit.pos);
    // slid off the edge?
    if (def.slip >= 0.5) { const d = this.sd(p.x, p.y, p.z); if (d > 0.12) { this.state = 'air'; this.c = null; this.v.set(c.vx, 0, c.vz); } else { this.normal(p.x, p.y, p.z, this.n); if (d < -0.02) { p.addScaledVector(this.n, -d); c.local.copy(p).sub(hit.pos).applyQuaternion(hit.inv); } } }
  }

  // what a launch right now would look like
  launchVel(out, fixed) {
    const T = TUNE, c = this.c, def = c.plat.def, n = this.n;
    const vy = fixed || Math.min((T.v0 + (T.v1 - T.v0) * c.charge ** 0.9 + clamp((c.impact - 9) * 0.22, 0, 2.2) * (1 - c.charge)) * c.bounce, 19);
    const lv = Math.min(vy, 14.5); // the big launchers must not also throw you across the map
    out.set(this.lean.x * lv * T.reach + n.x * lv * def.kick + c.vx * def.slip, vy, this.lean.y * lv * T.reach + n.z * lv * def.kick + c.vz * def.slip);
    if (fixed) { out.x *= 0.62; out.z *= 0.62; }
    out.x += c.plat.vel.x * 0.8; out.z += c.plat.vel.z * 0.8; return out;
  }
  launch(fixed, auto) {
    const c = this.c; this.launchVel(this.v, fixed); this.p.copy(c.local).applyQuaternion(c.plat.quat).add(c.plat.pos).addScaledVector(this.n, 0.03);
    if (!this.running && c.plat.i >= 0) this.running = true;
    this.state = 'air'; this.st = 0; this.emit('launch', { plat: c.plat, power: this.v.y, charge: c.charge, local: c.local, auto: !!auto, sink: c.s0 || c.sink }); this.c = null;
  }

  tumbleStep(dt) {
    const { p, v } = this; v.y = Math.max(v.y - TUNE.g * dt, -38); p.addScaledVector(v, dt);
    const R = 0.55, cy = 1.1, d = this.sd(p.x, p.y + cy, p.z) - R;
    if (d < 0) {
      const hit = this.hit;
      if (hit.floor) { p.y = 0; v.set(0, 0, 0); this.state = 'splat'; this.st = 0; this.falls++; this.emit('splat', { from: this.from }); return; }
      const n = this.normal(p.x, p.y + cy, p.z, _n); p.addScaledVector(n, -d); const vn = v.dot(n);
      if (vn < 0) {
        const pw = -vn; v.addScaledVector(n, -1.38 * vn); v.y = Math.min(v.y, 7);
        const r = H2(p.x, p.z) || 1; v.x += (p.x / r) * 3.5; v.z += (p.z / r) * 3.5; // never catches you, always spits you out
        this.emit('thud', { plat: hit, power: pw, at: p.clone(), local: p.clone().sub(hit.pos).applyQuaternion(hit.inv), n: n.clone() });
      }
    }
    if (p.y < -40) { this.state = 'splat'; this.st = 0; this.falls++; this.emit('splat', { from: this.from, void: true }); }
  }

  // where will the tip touch down if the player keeps doing what they are doing
  predict(inp, out) {
    if (this.state !== 'air') return null;
    const T = TUNE, p = _q.copy(this.p), v = _a.copy(this.v), dt = 1 / 50;
    for (let i = 0; i < 110; i++) {
      v.x += inp.x * T.air * dt; v.z += inp.z * T.air * dt; const s = H2(v.x, v.z); if (s > T.vmax) { v.x *= T.vmax / s; v.z *= T.vmax / s; }
      v.y -= T.g * dt; p.addScaledVector(v, dt);
      if (v.y < 0 && this.sd(p.x, p.y, p.z) < 0) { const h = this.hit; for (let j = 0; j < 8; j++) { const d = this.sd(p.x, p.y, p.z); if (d > -0.005) break; p.y -= d; } out.copy(p); this.normal(p.x, p.y, p.z, this._pn ||= V()); return { plat: h, n: this._pn }; }
    }
    return null;
  }
}
const H2 = (a, b) => Math.sqrt(a * a + b * b);
