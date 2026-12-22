import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../core/level.js';

export const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const C = new THREE.Color(), C2 = new THREE.Color();
export const mix = (a, b, t) => C.set(a).lerp(C2.set(b), clamp(t)).getHex();

export function noise(x, y, z = 0) { // cheap smooth value noise, -1..1
  return (Math.sin(x * 1.7 + 3.1 * Math.sin(y * 1.3 + z)) + Math.sin(y * 2.3 + 2.2 * Math.sin(z * 1.9 + x * 0.7)) + Math.sin(z * 2.9 + 1.7 * Math.sin(x * 1.1 + y * 2.1))) / 3;
}

// parametric surface; shared vertices so normals come out smooth across the seam
export function surf(nu, nv, fn, { cu = false, cv = false, up = false } = {}) {
  const U = cu ? nu : nu + 1, W = cv ? nv : nv + 1, pos = new Float32Array(U * W * 3), idx = [], v = [0, 0, 0];
  for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) { fn(i / nu, j / nv, v); const k = (j * U + i) * 3; pos[k] = v[0]; pos[k + 1] = v[1]; pos[k + 2] = v[2]; }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * U + i, b = j * U + (i + 1) % U, c = ((j + 1) % W) * U + i, d = ((j + 1) % W) * U + (i + 1) % U; idx.push(a, b, d, a, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); orient(g, up); return weld(g);
}
function orient(g, up) {
  const p = g.attributes.position.array, ix = g.index.array; let s = 0;
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; s += up ? ny : nx * p[a] + ny * p[a + 1] + nz * p[a + 2];
  }
  if (s < 0) for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
}
function weld(g) { // average normals of coincident vertices (poles)
  g.computeVertexNormals(); const p = g.attributes.position.array, n = g.attributes.normal.array, m = new Map();
  for (let i = 0; i < p.length; i += 3) { const k = Math.round(p[i] * 1e4) + '_' + Math.round(p[i + 1] * 1e4) + '_' + Math.round(p[i + 2] * 1e4); const e = m.get(k); if (e) e.push(i); else m.set(k, [i]); }
  for (const e of m.values()) if (e.length > 1) { let x = 0, y = 0, z = 0; for (const i of e) { x += n[i]; y += n[i + 1]; z += n[i + 2]; } const l = Math.hypot(x, y, z) || 1; for (const i of e) { n[i] = x / l; n[i + 1] = y / l; n[i + 2] = z / l; } }
  return g;
}
export function paint(g, col) {
  const p = g.attributes.position, n = g.attributes.normal, a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { C.set(typeof col === 'function' ? col(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)) : col); a[i * 3] = C.r; a[i * 3 + 1] = C.g; a[i * 3 + 2] = C.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
export function at(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) { return g.applyMatrix4(M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), Array.isArray(s) ? S.set(...s) : S.set(s, s, s))); }
export function join(...gs) { gs = gs.flat().map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'aPiv', 'aRnd'].includes(k)) g.deleteAttribute(k); if (!g.attributes.color) paint(g, 0xffffff); if (!g.index) { const n = g.attributes.position.count; g.setIndex([...Array(n).keys()]); } return g; }); return gs.length === 1 ? gs[0] : mergeGeometries(gs); }

// rounded rectangle outline as an arc-length curve. R=0: open curve centre-top -> centre-bottom. R>0: closed, starts at tube top
export function profile(R, a, b, rd, n = 40) {
  const pts = [], arc = (cx, cy, a0, a1, k = 9) => { for (let i = 0; i <= k; i++) { const t = lerp(a0, a1, i / k); pts.push([cx + Math.cos(t) * rd, cy + Math.sin(t) * rd, Math.cos(t), Math.sin(t)]); } };
  const line = (x0, y0, x1, y1, nx, ny, k) => { for (let i = 0; i < k; i++) { const t = i / k; pts.push([lerp(x0, x1, t), lerp(y0, y1, t), nx, ny]); } };
  const A = a - rd, B = b - rd, q = Math.PI / 2;
  line(0, b, A, b, 0, 1, R ? 4 : 14); arc(A, B, q, 0); line(a, B, a, -B, 1, 0, 6); arc(A, -B, 0, -q); line(A, -b, R ? -A : 0, -b, 0, -1, 8);
  if (R) { arc(-A, -B, -q, -2 * q); line(-a, -B, -a, B, -1, 0, 6); arc(-A, B, 2 * q, q); line(-A, b, 0, b, 0, 1, 4); }
  pts.push(R ? [0, b, 0, 1] : [0, -b, 0, -1]);
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = L[L.length - 1];
  const f = (s) => { if (R) s = ((s % len) + len) % len; else s = clamp(s, 0, len); let lo = 0, hi = L.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= s) lo = m; else hi = m; } const t = L[hi] > L[lo] ? (s - L[lo]) / (L[hi] - L[lo]) : 0, p = pts[lo], q2 = pts[hi]; return [R + lerp(p[0], q2[0], t), lerp(p[1], q2[1], t), lerp(p[2], q2[2], t), lerp(p[3], q2[3], t)]; };
  f.len = len; f.R = R; f.side = A + rd * q; f.pts = pts; return f;
}
// solid of revolution from a profile, `bump(u, s, y)` pushes along the normal
export function rev(f, { nu = 64, nv = 56, bump = null, y = 0 } = {}) {
  const closed = f.R > 0;
  return surf(nu, nv, (u, v, o) => { // sample more densely where the curve bends: use the points themselves
    const s = v * f.len, q = f(s), b = bump ? bump(u * TAU, s, q[1]) : 0, r = Math.max(0, q[0] + q[2] * b), a = u * TAU; o[0] = Math.cos(a) * r; o[1] = q[1] + q[3] * b + y; o[2] = Math.sin(a) * r;
  }, { cu: true, cv: closed });
}
// icing / syrup / sauce poured over a profile between two arc-length limits (both can wave with the angle)
export function coat(f, s0, s1, th = 0.07, { nu = 168, nv = 30, y = 0 } = {}) {
  return surf(nu, nv, (u, v, o) => {
    const a = u * TAU, A = s0(a), B = s1(a), s = lerp(A, B, v), q = f(s), e = f.R > 0 ? Math.min(1, Math.sqrt(Math.max(0, 1 - Math.abs(2 * v - 1) ** 9))) : Math.sqrt(Math.max(0, 1 - v ** 12)), b = -0.03 + (th + 0.03) * e; const r = Math.max(0, q[0] + q[2] * b);
    o[0] = Math.cos(a) * r; o[1] = q[1] + q[3] * b + y; o[2] = Math.sin(a) * r;
  }, { cu: true, up: true });
}
export const drips = (seed, n = 9, amp = 0.35) => { const r = rng(seed), d = []; for (let i = 0; i < n; i++) d.push([(i + r() * 0.6) / n * TAU, 0.4 + r() * 0.6, 0.16 + r() * 0.12]); return (a) => { let s = 0; for (const [c, h, w] of d) { let x = Math.abs(a - c); x = Math.min(x, TAU - x); s = Math.max(s, h * Math.exp(-((x / w) ** 2) * 1.4)); } return amp * s; }; };

// box with real rounded corners and enough vertices in the middle to be dented
export function rbox(hx, hy, hz, rd, n = 16, bump = null) {
  const c = 4, grid = (h) => { const g = []; for (let i = 0; i <= c; i++) g.push(-h + rd * (1 - Math.cos((i / c) * Math.PI / 2)) * 1); const m = Math.max(1, n); for (let i = 1; i < m; i++) g.push(lerp(-h + rd, h - rd, i / m)); for (let i = c; i >= 0; i--) g.push(h - rd * (1 - Math.cos((i / c) * Math.PI / 2))); return g; };
  const X = grid(hx), Y = grid(hy), Z = grid(hz), pos = [], idx = [];
  const face = (A, B, fn) => { const o = pos.length / 3; for (const b of B) for (const a of A) { const p = fn(a, b), q = [clamp(p[0], -hx + rd, hx - rd), clamp(p[1], -hy + rd, hy - rd), clamp(p[2], -hz + rd, hz - rd)], d = [p[0] - q[0], p[1] - q[1], p[2] - q[2]], l = Math.hypot(...d) || 1; pos.push(q[0] + d[0] / l * rd, q[1] + d[1] / l * rd, q[2] + d[2] / l * rd); }
    const w = A.length; for (let j = 0; j < B.length - 1; j++) for (let i = 0; i < w - 1; i++) { const a = o + j * w + i; idx.push(a, a + 1, a + w + 1, a, a + w + 1, a + w); } };
  face(X, Z, (a, b) => [a, hy, -b]); face(X, Z, (a, b) => [a, -hy, b]); face(X, Y, (a, b) => [a, b, hz]); face(X, Y, (a, b) => [-a, b, -hz]); face(Z, Y, (a, b) => [hx, b, -a]); face(Z, Y, (a, b) => [-hx, b, a]);
  if (bump) for (let i = 0; i < pos.length; i += 3) bump(pos, i);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return weld(g);
}
// superellipse cross-section swept along a path: buns, bacon, sausages, limbs
export function loft(nz, fn, nu = 28) { // fn(v) -> { c:[x,y,z], rx, ry, e, ang } ; the section lies in the plane facing ang (yaw)
  return surf(nu, nz, (u, v, o) => { const k = fn(v), a = u * TAU, e = 2 / (k.e || 2), cs = Math.cos(a), sn = Math.sin(a), x = Math.sign(cs) * Math.abs(cs) ** e * k.rx, y = Math.sign(sn) * Math.abs(sn) ** e * k.ry, w = k.ang || 0; o[0] = k.c[0] + x * Math.cos(w); o[1] = k.c[1] + y; o[2] = k.c[2] - x * Math.sin(w); }, { cu: true });
}
export function tube(pts, r, m = 8, taper = 0) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n = Math.max(8, pts.length * 5), fr = c.computeFrenetFrames(n), P2 = new THREE.Vector3();
  return surf(m, n, (u, v, o) => { const i = Math.round(v * n), a = u * TAU, cap = Math.sqrt(clamp(1 - Math.max(0, Math.abs(2 * v - 1) * (1 + 1.5 / n) - 1 + 1.5 / n) * n / 1.5)), q = r * (1 - taper * v) * cap; c.getPointAt(v, P2); const N = fr.normals[i], B = fr.binormals[i]; o[0] = P2.x + (N.x * Math.cos(a) + B.x * Math.sin(a)) * q; o[1] = P2.y + (N.y * Math.cos(a) + B.y * Math.sin(a)) * q; o[2] = P2.z + (N.z * Math.cos(a) + B.z * Math.sin(a)) * q; }, { cu: true });
}
export const ball = (r, sx = 1, sy = 1, sz = 1, n = 24) => surf(n, n >> 1, (u, v, o) => { const a = u * TAU, b = v * Math.PI, k = Math.sin(b); o[0] = Math.cos(a) * k * r * sx; o[1] = Math.cos(b) * r * sy; o[2] = Math.sin(a) * k * r * sz; }, { cu: true });
export const disc = (r, h, rd, o) => rev(profile(0, r, h, rd), o);
export const lathe = (pts, nu = 48, sub = 6, smooth = false) => {
  if (smooth) { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], 0)), false, 'centripetal'), V = new THREE.Vector3(); return surf(nu, (pts.length - 1) * sub, (u, v, o) => { c.getPoint(v, V); const r = Math.max(0, V.x), a = u * TAU; o[0] = Math.cos(a) * r; o[1] = V.y; o[2] = Math.sin(a) * r; }, { cu: true }); } // pts: [r,y] list, smoothed a little
  const n = (pts.length - 1) * sub; return surf(nu, n, (u, v, o) => { const f = v * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), t = f - i, tt = t, r = lerp(pts[i][0], pts[i + 1][0], tt), y = lerp(pts[i][1], pts[i + 1][1], tt), a = u * TAU; o[0] = Math.cos(a) * r; o[1] = y; o[2] = Math.sin(a) * r; }, { cu: true }); };

// little things lying on top (sprinkles, sesame): each keeps its own pivot so it rides the dent and hops
export function scatter(items) { // [{ g, p:[x,y,z], q|n, rnd }]
  const out = []; for (const it of items) { const g = it.g, n = g.attributes.position.count, piv = new Float32Array(n * 3), rnd = new Float32Array(n).fill(it.rnd); for (let i = 0; i < n; i++) piv.set(it.p, i * 3); g.setAttribute('aPiv', new THREE.BufferAttribute(piv, 3)); g.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 1)); out.push(g); } return join(out);
}
const Yup = new THREE.Vector3(0, 1, 0);
export function laid(g, p, n, spin) { const q = new THREE.Quaternion().setFromUnitVectors(Yup, new THREE.Vector3(...n).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(Yup, spin)); return g.applyMatrix4(M.compose(P.set(...p), q, S.set(1, 1, 1))); }
