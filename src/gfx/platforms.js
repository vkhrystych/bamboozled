import * as THREE from 'three';
import { buildFood } from './food.js';
import { part, softUniforms } from './toon.js';
import { paint, tube, loft, clamp, lerp, rbox, join, at, ball } from './geo.js';

// springy state for one platform: everything visual, driven by sim events
export class FoodView {
  constructor(p, scene) {
    this.p = p; const d = p.def; this.g = new THREE.Group(); scene.add(this.g); this.g.position.copy(p.pos); this.g.quaternion.copy(p.quat);
    const lowest = p.kind === 'scoop' ? -1 : -d.bot, R = { jelly: 0.8, burger: 0.75, mallow: 0.65, corgi: 0.6, fries: 0.5, melon: 0.7, sandwich: 0.8, slice: 0.8, cake: 0.9 }[p.kind] || 0.62;
    this.u = softUniforms(lowest, d.top, R); this.tags = {};
    for (const [geo, o] of buildFood(p.kind, p.opt, d)) {
      const m = part(geo, o, this.u); this.g.add(m); if (o.tag) this.tags[o.tag] = m; m.frustumCulled = false; if (m.ink) m.ink.frustumCulled = false;
    }
    if (this.tags.corgihead) this.tags.corgihead.position.set(0, 0.25, 2.15);
    this.dent = 0; this.dv = 0; this.sq = 0; this.sv = 0; this.shx = 0; this.shz = 0; this.vx = 0; this.vz = 0; this.rip = 0; this.ript = 0; this.held = false; this.scale = 1; this.head = 0; this.sleep = 0; this.off = 0;
    // stiffness: jelly is slow and never settles, crackers are stiff
    const w = { jelly: 13, mallow: 15, sandwich: 16, sushi: 17, slice: 15, burger: 15, corgi: 16, pancake: 16, donut: 19, croissant: 19, loaf: 19, cake: 14 }[p.kind] || 23; this.w = w; this.z = { jelly: 0.085, corgi: 0.1, burger: 0.12, donut: 0.13, mallow: 0.13, cake: 0.12 }[p.kind] || 0.16;
  }
  lod(d) { const far = d > 34; if (far !== this.far) { this.far = far; for (const m of this.g.children) if (m.geometry?.attributes.aPiv && m.ink) m.ink.visible = !far; for (const m of this.g.children) m.castShadow = !far && !m.material.transparent; } }
  land(e) { this.held = true; this.u.uDent.value.set(e.local.x, e.local.y, e.local.z, this.dent); this.hit(e.impact); this.head = 1; }
  hit(pw, local) { // instant kick for the wobble
    const d = this.p.def; pw = Math.min(pw, 26); this.sv += d.squash * pw * 0.75; this.rip = Math.max(this.rip, d.dent * 0.012 * pw); this.ript = 0; this.u.uHop.value.set(0.035 * pw, 0); this.sleep = 0;
    const q = local || this.u.uDent.value; this.vx += q.x * d.shear * pw * 0.7; this.vz += q.z * d.shear * pw * 0.7;
    if (local) { this.u.uDent.value.set(local.x, local.y, local.z, 0); this.dv += d.dent * pw * 1.2; }
  }
  release(power) { this.held = false; const d = this.p.def; this.dv = -power * d.dent * 0.75; this.sv -= d.squash * power * 0.9; this.rip = Math.max(this.rip, d.dent * 0.018 * power); this.ript = 0; this.u.uHop.value.set(0.05 * power, 0); this.sleep = 0; }
  update(dt, sim) {
    const p = this.p, u = this.u, d = p.def; this.g.position.copy(p.pos); this.g.position.y -= p.off; this.g.quaternion.copy(p.quat);
    if (this.tags.toast) { this.off += ((p.off) - this.off) * (1 - Math.exp(-dt * 40)); this.tags.toast.position.y = this.off + (p.off === 0 && this.rel > 0 ? Math.sin(this.rel * 20) * 0.35 * this.rel : 0); this.rel = Math.max(0, (this.rel || 0) - dt * 1.6); }
    const want = p.dead > 0 ? 0 : 1; this.scale += (want - this.scale) * (1 - Math.exp(-dt * (want ? 7 : 22))); this.g.visible = this.scale > 0.02; this.g.scale.setScalar(this.scale);
    this.sleep += dt; if (this.sleep > 6 && !this.held) return;
    const c = sim.c?.plat === p ? sim.c : null; for (let n = 2, h = Math.min(dt, 0.04) / 2; n--;) {
      const w = this.w, z = this.z * 2 * w;
      if (this.held && c) { const t = c.sink; this.dv = 0; this.dent += (t - this.dent) * Math.min(1, h * 45); this.sv += (-w * w * (this.sq - d.squash * (c.sink / Math.max(0.05, d.dent)) * 0.9) - z * 1.8 * this.sv) * h; const lx = sim.lean.x, lz = sim.lean.y; this.tl ||= new THREE.Vector3(); this.tl.set(lx, 0, lz).applyQuaternion(p.inv); this.vx += (this.tl.x * d.shear * 9 - 0) * h * 6; this.vz += (this.tl.z * d.shear * 9) * h * 6; }
      else { this.held = false; this.dv += (-w * w * 1.7 * this.dent - z * 1.5 * this.dv) * h; this.dent += this.dv * h; this.sv += (-w * w * this.sq - z * this.sv) * h; }
      this.sq = clamp(this.sq + this.sv * h, -0.35, 0.5); const ws = w * 0.72, k = z * 0.7; this.vx += (-ws * ws * this.shx - k * this.vx) * h; this.vz += (-ws * ws * this.shz - k * this.vz) * h; this.shx = clamp(this.shx + this.vx * h, -0.7, 0.7); this.shz = clamp(this.shz + this.vz * h, -0.7, 0.7);
    }
    this.ript += dt; this.rip *= Math.exp(-dt * (p.kind === 'jelly' ? 1.6 : 2.6)); u.uDent.value.w = this.dent; u.uSq.value.set(this.sq, this.shx, this.shz, 0); u.uRip.value.set(this.rip, this.ript * (p.kind === 'jelly' ? 15 : 22), 5, 0); u.uHop.value.y += dt;
    if (this.tags.corgihead) { this.head = Math.max(0, this.head - dt * 0.4); const h = this.tags.corgihead, k = Math.min(1, this.head * 3); h.position.set(0, 0.25 + k * 0.45 + Math.sin(this.head * 40) * 0.05 * k, 2.15 - k * 0.1); h.rotation.set(-0.25 * k, k * 2.5, Math.sin(this.head * 30) * 0.12 * k); }
    if (p.crack > 0 && p.dead <= 0) { this.g.position.x += (Math.random() - 0.5) * 0.06; this.g.position.z += (Math.random() - 0.5) * 0.06; }
  }
  // how far the surface right under the tip has moved down (so the stick never floats or clips)
  sink() { const d = this.p.def, u = this.u.uYr.value, y = this.u.uDent.value.y; const y2 = y - this.dent; return y - (u.x + (y2 - u.x) * (1 - this.sq)); }
}

// giant cutlery that holds the food out from the tower
export function utensils(level, scene) {
  const g = [], g2 = [];
  for (const p of level.plats) {
    if (p.opt.move || p.opt.final || p.i === 0 || ['scoop'].includes(p.kind)) continue;
    const under = p.def.bot + (p.kind === 'egg' ? 0.02 : 0.08), y = p.base.y - under, r1 = p.r, r0 = 1.1, type = p.i % 3, out = 1.0;
    const add = (geo) => at(geo, 0, 0, 0, 0, -p.ang, 0);
    const H = (v) => y - 0.55 * (1 - v) ** 1.5 * 2;
    if (type === 2) { for (const s of [-0.28, 0.28]) g2.push(add(paint(loft(30, (v) => ({ c: [lerp(r0, r1 + out, v), H(v), s * (0.5 + v)], rx: 0.1 + 0.05 * (1 - v), ry: 0.1 + 0.05 * (1 - v), e: 3.4, ang: Math.PI / 2 }), 16), (x) => (x < 4.4 ? 0xd8432f : 0xd9a05a)))); continue; }
    const head = r1 - 0.9;
    g.push(add(paint(loft(34, (v) => ({ c: [lerp(r0, head, v), H(v), 0], rx: 0.2 - 0.07 * Math.sin(v * 3.1), ry: 0.075, e: 3, ang: Math.PI / 2 }), 18), 0xdfe5ef)));
    if (type === 0) { // fork
      g.push(add(paint(at(rbox(0.32, 0.07, 0.62, 0.06, 5), head + 0.15, y, 0), 0xdfe5ef)));
      for (let k = 0; k < 4; k++) g.push(add(paint(loft(14, (v) => ({ c: [head + 0.3 + v * 1.9, y, (k - 1.5) * 0.36], rx: 0.09 * (1 - 0.6 * v * v), ry: 0.065, e: 3, ang: Math.PI / 2 }), 12), 0xdfe5ef)));
    } else g.push(add(paint(at(ball(1, 1.35, 0.1, 0.85, 26), head + 1.0, y, 0), 0xdfe5ef)));
  }
  const m = part(join(g), { gloss: 0.9, tight: 0.92, rim: 0.45 }), m2 = part(join(g2), { gloss: 0.5, tight: 0.94, rim: 0.3 }); scene.add(m, m2);
}
