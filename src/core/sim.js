import * as THREE from 'three';
import { sdShape } from './shapes.js';
import { movePlatform } from './level.js';

export const TUNE = {
  g: 22, v0: 7.6, v1: 13.7,           // free hop / fully charged launch speed
  chargeTime: 0.6, holdMax: 2.6,    // seconds to full charge / before the spring gives up
  lean: 0.35, leanAir: 8, leanGround: 9,
  air: 15, brake: 11, run: 5.4, reach: 1.15, // air speed, how fast you reach it, how fast you stop with no keys held
  ledge: 0.7,                        // clip an edge by less than this and you still make it
  fall: 7,                            // metres below the last footing = you are done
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
    this.state = 'air'; this.c = null; this.foot = FLOOR; this.footY = 0; this.climb = 0; this.peak = 0; this.st = 0; this.sk = 1; this.spin = 0; this.maxI = -1;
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
    steer(v, inp, dt, this.sk, this.lv0);
    v.y = Math.max(v.y - T.g * dt, -36); p.addScaledVector(v, dt);
    // tip first
    if (this.sd(p.x, p.y, p.z) < 0) {
      const d = this.sd(p.x, p.y, p.z), hit = this.hit, n = this.normal(p.x, p.y, p.z, _n);
      if (n.y > 0.4) {
        const rel = v.y - hit.vel.y;
        p.addScaledVector(n, -d);
        if (rel < 0.5) return this.land(hit, n, -rel);
      } else if (hit.i >= 0 && v.y < 3 && this.ledge(hit)) { return this.land(hit, _n.set(0, 1, 0), Math.max(4, -v.y));
      } else { p.addScaledVector(n, -d); const vn = v.dot(n); if (vn < 0) { v.addScaledVector(n, -1.3 * vn); this.emit('bonk', { plat: hit, power: -vn, at: p.clone(), n: n.clone() }); } }
    }
    this.axis(_a);
    for (const h of T.body) {
      _q.copy(p).addScaledVector(_a, h); const d = this.sd(_q.x, _q.y, _q.z) - T.bodyR;
      if (d < 0) {
        const hit = this.hit, n = this.normal(_q.x, _q.y, _q.z, _n);
        if (hit.i >= 0) { // food only nudges you sideways, it never stops the climb
          const ox = _q.x - hit.pos.x, oz = _q.z - hit.pos.z, L = H2(ox, oz) || 1, k = Math.min(0.05, -d); p.x += ox / L * k; p.z += oz / L * k; const vn = (v.x * ox + v.z * oz) / L; if (vn < 0) { v.x -= ox / L * vn; v.z -= oz / L * vn; if (vn < -2) this.emit('bonk', { plat: hit, power: -vn, at: _q.clone(), n: n.clone() }); }
        } else { p.addScaledVector(n, -d); const vn = v.dot(n); if (vn < 0) { v.addScaledVector(n, -1.4 * vn); if (vn < -1) this.emit('bonk', { plat: hit, power: -vn, at: _q.clone(), n: n.clone() }); } }
      }
    }
    if (p.y < this.footY - T.fall && v.y < 0) { this.state = 'tumble'; this.st = 0; this.from = this.footY; this.emit('tumble', { from: this.footY, plat: this.foot }); }
  }

  // the stick hit the side just under the rim: put it on top, a little way in
  ledge(hit) {
    const p = this.p, dx = hit.pos.x - p.x, dz = hit.pos.z - p.z, L = H2(dx, dz) || 1, x = p.x + dx / L * 0.22, z = p.z + dz / L * 0.22; if (this.sd(x, p.y + TUNE.ledge, z) < 0) return false;
    let y = p.y + TUNE.ledge; for (let i = 0; i < 14; i++) { const d = this.sd(x, y, z); if (d < 0.005) break; y -= d; } if (y < p.y - 0.05 || this.hit !== hit) return false; p.set(x, y, z); return true;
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
      if (inp.charge) { c.charge = Math.min(1, c.charge + dt / T.chargeTime); }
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
    const lv = Math.min(vy / Math.max(1, c.bounce), 14.5); // the big launchers must not also throw you across the map
    out.set(this.lean.x * lv * T.reach + n.x * lv * def.kick + c.vx * def.slip, vy, this.lean.y * lv * T.reach + n.z * lv * def.kick + c.vz * def.slip);
    if (fixed) { // launchers throw you at the next thing to eat
      const t = this.level.plats[c.plat.i + 1]; if (t) { const dy = t.topY - this.p.y, T2 = (vy + Math.sqrt(Math.max(0, vy * vy - 2 * T.g * dy))) / T.g; out.x = (t.pos.x - this.p.x) / T2 * 0.92 + this.lean.x * 0.6; out.z = (t.pos.z - this.p.z) / T2 * 0.92 + this.lean.y * 0.6; }
    }
    out.x += c.plat.vel.x * 0.8; out.z += c.plat.vel.z * 0.8; return out;
  }
  launch(fixed, auto) {
    const c = this.c; this.launchVel(this.v, fixed); this.p.copy(c.local).applyQuaternion(c.plat.quat).add(c.plat.pos).addScaledVector(this.n, 0.03);
    if (!this.running && c.plat.i >= 0) this.running = true;
    this.sk = auto ? 0.2 : 1; this.lv0 = auto ? { x: this.v.x, z: this.v.z } : null; this.state = 'air'; this.st = 0; this.emit('launch', { plat: c.plat, power: this.v.y, charge: c.charge, local: c.local, auto: !!auto, sink: c.s0 || c.sink }); this.c = null;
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

  // the arc you would fly if you let go now
  preview(inp, pts, land) {
    const c = this.c; if (!c || c.plat.def.auto && c.t < 0.05) return null; const v = _a, p = _q, dt = 1 / 60; this.launchVel(v, c.plat.def.auto?.v); p.copy(this.p).addScaledVector(this.n, 0.05); let k = 0;
    for (let i = 1; i < 130; i++) { steer(v, inp, dt, c.plat.def.auto ? 0.2 : 1); v.y -= TUNE.g * dt; p.addScaledVector(v, dt); if (i % 5 === 0 && k < pts.length) pts[k++].copy(p); if (v.y < 0 && this.sd(p.x, p.y, p.z) < 0) { const h = this.hit; if (h.i >= 0 && this.normal(p.x, p.y, p.z, this._pn ||= V()).y < 0.5) { // clips the side: the ledge help still counts
        const lx = h.pos.x - p.x, lz = h.pos.z - p.z, L = H2(lx, lz) || 1, x = p.x + lx / L * 0.22, z = p.z + lz / L * 0.22; if (this.sd(x, p.y + TUNE.ledge, z) >= 0) p.set(x, p.y + TUNE.ledge, z); for (let j = 0; j < 14; j++) { const d = this.sd(p.x, p.y, p.z); if (d < 0.005) break; p.y -= d; } }
      for (let j = 0; j < 8; j++) { const d = this.sd(p.x, p.y, p.z); if (d > -0.005) break; p.y -= d; } land.copy(p); this.normal(p.x, p.y, p.z, this._pn ||= V()); return { plat: h, n: this._pn, count: k }; } }
    return { plat: null, count: k };
  }

  // where will the tip touch down if the player keeps doing what they are doing
  predict(inp, out) {
    if (this.state !== 'air') return null;
    const T = TUNE, p = _q.copy(this.p), v = _a.copy(this.v), dt = 1 / 50;
    for (let i = 0; i < 110; i++) {
      steer(v, inp, dt, this.sk, this.lv0); v.y -= T.g * dt; p.addScaledVector(v, dt);
      if (v.y < 0 && this.sd(p.x, p.y, p.z) < 0) { const h = this.hit; for (let j = 0; j < 8; j++) { const d = this.sd(p.x, p.y, p.z); if (d > -0.005) break; p.y -= d; } out.copy(p); this.normal(p.x, p.y, p.z, this._pn ||= V()); return { plat: h, n: this._pn }; }
    }
    return null;
  }
}
// In the air the keys set a speed, they do not add thrust: hold W all the way and you cover the same distance every time.
function steer(v, inp, dt, k, base) { // k < 1 after a toaster/soda/corgi launch: those aim for you
  const T = TUNE, push = H2(inp.x, inp.z) > 0.08; let dx, dz, a;
  if (k < 1) { if (!push) return; dx = inp.x * T.air * k * dt; dz = inp.z * T.air * k * dt; v.x += dx; v.z += dz;
    if (base) { const ex = v.x - base.x, ez = v.z - base.z, e = H2(ex, ez); if (e > 0.8) { v.x = base.x + ex / e * 0.8; v.z = base.z + ez / e * 0.8; } } return; } // holding W must not carry you past it
  dx = inp.x * T.run - v.x; dz = inp.z * T.run - v.z; a = (push ? T.air : T.brake) * dt; const L = H2(dx, dz); if (L <= a) { v.x += dx; v.z += dz; } else { v.x += dx / L * a; v.z += dz / L * a; }
}
const H2 = (a, b) => Math.sqrt(a * a + b * b);
