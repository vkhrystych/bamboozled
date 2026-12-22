import * as THREE from 'three';
import { TAU, clamp, lerp, paint } from './geo.js';
import { part } from './toon.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), A = V(), Bv = V(), Cv = V(), D = V(), UP = V(0, 1, 0);
const CL = { gloss: 0, rim: 0.3 };

// noodle limb: a tube rebuilt every frame along a bent curve
export class Limb {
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

export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
export function patch(nu, nv, fn) { const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, o = [0, 0, 0]; for (let i = 0; i < p.count; i++) { fn(p.getX(i) + 0.5, p.getY(i) + 0.5, o); p.setXYZ(i, ...o); } g.computeVertexNormals(); return g; }
