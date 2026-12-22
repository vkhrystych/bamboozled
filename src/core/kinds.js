// What every food is made of: collision shape + how it treats a pogo stick.
// bounce  multiplies launch speed      soft  stretches contact time
// dent    how deep the tip sinks (m)   slip  how much sideways speed survives
// kick    how hard sloped spots throw you sideways
// auto    launches by itself: { delay, v }  (toaster, soda, corgi)
const ring = (R, a, b, rd, o = {}) => ({ t: 'ring', R, a, b, rd, ...o });
const box = (hx, hy, hz, rd, o = {}) => ({ t: 'box', hx, hy, hz, rd, ...o });
const D = { bounce: 1, soft: 1, dent: 0.2, slip: 0.2, kick: 0.6, squash: 0.1, shear: 0.12 };

export const KINDS = {
  donut: (o) => { const s = o.s || 1; return { ...D, dent: 0.3, squash: 0.16, top: 0.5 * s, bot: 0.5 * s, rad: 1.8 * s,
    prims: [ring(1.08 * s, 0.74 * s, 0.5 * s, 0.42 * s), ring(0, 0.4 * s, 0.25 * s, 0.05, { y: -0.2 * s })] }; },
  pancake: (o) => { const s = o.s || 1; return { ...D, bounce: 0.93, soft: 2.2, dent: 0.24, slip: 0, squash: 0.14, sticky: true, top: 0.6, bot: 0.6, rad: 1.75 * s,
    prims: [ring(0, 1.75 * s, 0.6, 0.2)] }; },
  egg: () => ({ ...D, dent: 0.12, top: 0.16, bot: 0.35, rad: 2, prims: [ring(0, 1.95, 0.16, 0.1), { t: 'sph', r: 0.78, sy: 0.72, y: 0.1 }], yolk: { r: 0.8, bounce: 1.22 } }),
  toaster: () => ({ ...D, dent: 0.05, kick: 0.15, squash: 0.05, top: 1.45, bot: 1.1, rad: 2, prims: [box(1.55, 1.1, 1.05, 0.35), box(1.3, 0.8, 0.88, 0.12, { y: 0.65 })], auto: { delay: 0.55, v: 17.6 } }),
  waffle: (o) => { const s = o.s || 1; return { ...D, dent: 0.14, top: 0.26, bot: 0.26, rad: 2.1 * s, prims: [box(1.55 * s, 0.26, 1.55 * s, 0.16)] }; },
  bacon: () => ({ ...D, bounce: 1.05, dent: 0.2, slip: 0.45, top: 0.14, bot: 0.2, rad: 2.6, prims: [box(0.72, 0.14, 2.5, 0.1)] }),
  butter: () => ({ ...D, bounce: 0.95, soft: 1.4, dent: 0.2, slip: 0.55, top: 0.5, bot: 0.5, rad: 1.7, prims: [box(0.95, 0.5, 1.35, 0.12)] }),
  loaf: () => ({ ...D, dent: 0.26, squash: 0.14, top: 0.8, bot: 0.8, rad: 2, prims: [box(1.0, 0.8, 1.65, 0.55)] }),
  corgi: () => ({ ...D, soft: 2, dent: 0.42, squash: 0.3, shear: 0.3, kick: 0.25, top: 0.8, bot: 0.8, rad: 2, prims: [box(1.0, 0.8, 1.65, 0.4)], auto: { delay: 0.3, v: 17 } }),
  baguette: () => ({ ...D, dent: 0.14, top: 0.45, bot: 0.45, rad: 2.8, prims: [box(0.72, 0.45, 2.75, 0.34)] }),
  croissant: () => ({ ...D, dent: 0.22, squash: 0.16, top: 0.62, bot: 0.5, rad: 2.2, prims: [
    { t: 'sph', r: 0.82, sy: 0.76, z: 0.35 }, { t: 'sph', r: 0.7, sy: 0.76, x: 0.72, z: 0.1 }, { t: 'sph', r: 0.7, sy: 0.76, x: -0.72, z: 0.1 },
    { t: 'sph', r: 0.5, sy: 0.76, x: 1.22, z: -0.4 }, { t: 'sph', r: 0.5, sy: 0.76, x: -1.22, z: -0.4 }] }),
  cookie: () => ({ ...D, bounce: 0.97, dent: 0.05, squash: 0.03, top: 0.2, bot: 0.2, rad: 1.45, prims: [ring(0, 1.42, 0.2, 0.14)], crumble: true }),
  burger: () => ({ ...D, bounce: 1.1, soft: 1.8, dent: 0.4, kick: 1.05, squash: 0.36, shear: 0.25, top: 1.15, bot: 1.15, rad: 1.85, prims: [ring(0, 1.85, 1.15, 0.85)] }),
  fries: () => ({ ...D, bounce: 0.95, soft: 1.3, dent: 0.55, squash: 0.05, top: 1.35, bot: 1.3, rad: 1.6, prims: [box(1.2, 1.3, 0.85, 0.15, { y: 0.05 })] }),
  cheese: () => ({ ...D, dent: 0.03, squash: 0.06, slip: 0.3, top: 0.32, bot: 0.32, rad: 4.2, prims: [box(1.8, 0.32, 3.7, 0.08)],
    holes: [{ x: 0.75, z: -2.3, r: 0.62 }, { x: -0.7, z: -0.85, r: 0.75 }, { x: 0.8, z: 0.7, r: 0.7 }, { x: -0.75, z: 2.1, r: 0.72 }] }),
  pizza: () => ({ ...D, dent: 0.3, squash: 0.04, shear: 0.2, top: 0.16, bot: 0.2, rad: 2.6, prims: [{ t: 'tri', hw: 1.75, hl: 2.1, b: 0.16, rd: 0.12 }] }),
  hotdog: () => ({ ...D, dent: 0.26, squash: 0.14, kick: 0.8, top: 0.72, bot: 0.6, rad: 2.5, prims: [box(0.82, 0.6, 2.0, 0.5), { t: 'box', hx: 0.36, hy: 0.36, hz: 2.4, rd: 0.35, y: 0.36 }] }),
  onion: () => ({ ...D, dent: 0.12, bounce: 1.03, top: 0.42, bot: 0.42, rad: 1.85, prims: [ring(1.35, 0.46, 0.42, 0.34)] }),
  nugget: () => ({ ...D, dent: 0.14, top: 0.42, bot: 0.42, rad: 1.3, prims: [ring(0, 1.22, 0.42, 0.34)] }),
  soda: () => ({ ...D, dent: 0.05, kick: 0.15, squash: 0.08, top: 1.7, bot: 1.7, rad: 1.15, prims: [ring(0, 1.15, 1.7, 0.2)], auto: { delay: 0.7, v: 21 } }),
  jelly: (o) => { const s = o.s || 1; return { ...D, bounce: 1.32, soft: 2.3, dent: 0.55, slip: 0.3, kick: 0.9, squash: 0.4, shear: 0.5, top: 0.9 * s, bot: 0.9 * s, rad: 1.75 * s, prims: [ring(0, 1.65 * s, 0.9 * s, 0.4 * s)] }; },
  scoop: () => ({ ...D, bounce: 0.97, soft: 1.3, dent: 0.2, slip: 0.55, kick: 0.75, top: 0.95, bot: 1, rad: 1.45, prims: [{ t: 'sph', r: 1.42, sy: 0.68 }] }),
  macaron: () => ({ ...D, dent: 0.16, top: 0.52, bot: 0.52, rad: 1.3, prims: [ring(0, 1.25, 0.52, 0.36)] }),
  mallow: () => ({ ...D, bounce: 0.96, soft: 2.4, dent: 0.6, squash: 0.3, shear: 0.3, top: 0.85, bot: 0.85, rad: 1.2, prims: [ring(0, 1.15, 0.85, 0.35)] }),
  cupcake: () => ({ ...D, soft: 1.6, dent: 0.35, squash: 0.2, kick: 0.8, top: 0.8, bot: 1.5, rad: 1.5, prims: [{ t: 'sph', r: 1.4, sy: 0.58 }, ring(0, 1.0, 0.7, 0.1, { y: -0.8 })] }),
  cake: () => ({ ...D, soft: 1.6, dent: 0.3, squash: 0.08, top: 1.3, bot: 1.3, rad: 3.9, prims: [ring(0, 3.8, 1.3, 0.3)], win: true }),
};
