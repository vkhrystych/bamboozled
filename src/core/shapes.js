// Signed distance functions for everything you can land on. Local space, y up.
const H = Math.hypot;

function rrect(qx, qy, rd) { // rounded rectangle distance from |p|-half extents (already minus rd)
  return H(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rd;
}

export function sdPrim(s, x, y, z) {
  x -= s.x || 0; y -= s.y || 0; z -= s.z || 0;
  switch (s.t) {
    case 'ring': return rrect(Math.abs(H(x, z) - s.R) - (s.a - s.rd), Math.abs(y) - (s.b - s.rd), s.rd);
    case 'box': {
      const a = Math.abs(x) - (s.hx - s.rd), b = Math.abs(y) - (s.hy - s.rd), c = Math.abs(z) - (s.hz - s.rd);
      return H(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - s.rd;
    }
    case 'sph': { // ellipsoid (good enough near the surface)
      const sy = s.sy || 1, k = H(x, y / sy, z) / s.r, k2 = H(x, y / (sy * sy), z) / (s.r * s.r) * s.r;
      return k < 1e-4 ? -s.r * Math.min(1, sy) : k * (k - 1) * s.r / Math.max(k2 / s.r * s.r, 1e-4);
    }
    case 'tri': { // pizza slice: tip at -z, crust at +z
      const n = H(s.hw, 2 * s.hl), e = (Math.abs(x) * 2 * s.hl - s.hw * (z + s.hl)) / n, c = z - s.hl;
      return rrect(Math.max(e, c) + s.rd, Math.abs(y) - (s.b - s.rd), s.rd);
    }
  }
  return 1e9;
}

export function sdShape(shape, x, y, z) {
  let d = 1e9;
  for (const s of shape.prims) d = Math.min(d, sdPrim(s, x, y, z));
  if (shape.holes) for (const h of shape.holes) d = Math.max(d, h.r - H(x - h.x, z - h.z));
  return d;
}
