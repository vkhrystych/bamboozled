// What every food is made of: collision shape + how it treats a pogo stick.
// bounce  multiplies launch speed      soft  stretches contact time
// dent    how deep the tip sinks (m)   slip  how much sideways speed survives
// kick    how hard sloped spots throw you sideways
// auto    launches by itself: { delay, v }  (toaster, soda, corgi)
const ring = (R, a, b, rd, o = {}) => ({ t: 'ring', R, a, b, rd, ...o });
const box = (hx, hy, hz, rd, o = {}) => ({ t: 'box', hx, hy, hz, rd, ...o });
const D = { bounce: 1, soft: 1, dent: 0.2, slip: 0.06, kick: 0.22, squash: 0.1, shear: 0.12 };

export const KINDS = {
  donut: (o) => { const s = o.s || 1; return { ...D, dent: 0.3, squash: 0.16, top: 0.5, bot: 0.5, rad: 2.2 * s,
    prims: [ring(1.24 * s, 0.94 * s, 0.5, 0.26), ring(0, 0.4 * s, 0.3, 0.05, { y: 0.02 })] }; },
  pancake: (o) => { const s = o.s || 1; return { ...D, bounce: 0.93, soft: 2.2, dent: 0.24, slip: 0, squash: 0.14, sticky: true, top: 0.6, bot: 0.6, rad: 1.75 * s,
    prims: [ring(0, 1.75 * s, 0.6, 0.2)] }; },
  egg: () => ({ ...D, dent: 0.12, top: 0.16, bot: 0.35, rad: 2.3, prims: [ring(0, 2.2, 0.16, 0.1), { t: 'sph', r: 0.9, sy: 0.55, y: 0.1 }], kick: 0.05, yolk: { r: 0.9, bounce: 1.15 } }),
  toaster: () => ({ ...D, dent: 0.05, kick: 0.15, squash: 0.05, top: 1.45, bot: 1.1, rad: 2.5, prims: [box(1.95, 1.1, 1.55, 0.35), box(1.65, 0.8, 1.35, 0.12, { y: 0.65 })], auto: { delay: 0.55, v: 17.6 } }),
  waffle: (o) => { const s = o.s || 1; return { ...D, dent: 0.14, top: 0.26, bot: 0.26, rad: 2.6 * s, prims: [box(1.9 * s, 0.26, 1.9 * s, 0.14)] }; },
  bacon: () => ({ ...D, bounce: 1.05, dent: 0.2, slip: 0.2, top: 0.14, bot: 0.2, rad: 3, prims: [box(1.15, 0.14, 2.8, 0.1)] }),
  butter: () => ({ ...D, bounce: 0.97, soft: 1.4, dent: 0.2, slip: 0.5, reach: 1, top: 0.6, bot: 0.6, rad: 2.4, prims: [box(1.5, 0.6, 1.9, 0.12)] }),
  loaf: () => ({ ...D, dent: 0.26, squash: 0.14, top: 0.8, bot: 0.8, rad: 2.6, prims: [box(1.45, 0.8, 2.0, 0.42)] }),
  corgi: () => ({ ...D, soft: 2, dent: 0.42, squash: 0.3, shear: 0.3, kick: 0.1, top: 0.8, bot: 0.8, rad: 2.6, prims: [box(1.45, 0.8, 2.0, 0.42)], auto: { delay: 0.45, v: 17 } }),
  baguette: () => ({ ...D, dent: 0.16, top: 0.55, bot: 0.55, rad: 3.4, prims: [box(1.3, 0.55, 3.2, 0.34)] }),
  croissant: () => ({ ...D, dent: 0.22, squash: 0.16, kick: 0.15, top: 0.72, bot: 0.5, rad: 2.8, prims: [{ t: 'sph', r: 1.2, sy: 0.6, z: 0.35 }, { t: 'sph', r: 1.05, sy: 0.6, x: 1.0, z: 0.05 }, { t: 'sph', r: 1.05, sy: 0.6, x: -1.0, z: 0.05 }, { t: 'sph', r: 0.75, sy: 0.7, x: 1.7, z: -0.6 }, { t: 'sph', r: 0.75, sy: 0.7, x: -1.7, z: -0.6 }] }),
  cookie: () => ({ ...D, bounce: 0.98, dent: 0.05, squash: 0.03, top: 0.2, bot: 0.2, rad: 2, prims: [ring(0, 1.9, 0.2, 0.14)], crumble: true }),
  burger: () => ({ ...D, bounce: 1.08, soft: 1.6, dent: 0.4, kick: 0.35, squash: 0.32, shear: 0.25, top: 1.15, bot: 1.15, rad: 2.2, prims: [ring(0, 2.15, 1.15, 0.6)] }),
  fries: () => ({ ...D, bounce: 0.97, soft: 1.3, dent: 0.55, squash: 0.05, top: 1.35, bot: 1.3, rad: 2.1, prims: [box(1.75, 1.3, 1.6, 0.12, { y: 0.05 })] }),
  cheese: () => ({ ...D, dent: 0.03, squash: 0.06, slip: 0.3, top: 0.32, bot: 0.32, rad: 3.9, prims: [box(2.3, 0.32, 3.0, 0.08)],
    holes: [{ x: 1.25, z: -1.9, r: 0.62 }, { x: -1.2, z: -0.2, r: 0.8 }, { x: 1.15, z: 1.5, r: 0.72 }] }),
  pizza: () => ({ ...D, dent: 0.3, squash: 0.04, shear: 0.2, top: 0.16, bot: 0.2, rad: 3.6, prims: [{ t: 'tri', hw: 2.5, hl: 2.5, b: 0.16, rd: 0.12 }] }),
  hotdog: () => ({ ...D, dent: 0.26, squash: 0.14, kick: 0.2, top: 0.72, bot: 0.65, rad: 2.9, prims: [box(1.4, 0.65, 2.35, 0.4), box(0.72, 0.36, 2.75, 0.3, { y: 0.36 })] }),
  onion: () => ({ ...D, dent: 0.12, bounce: 1.03, top: 0.45, bot: 0.45, rad: 2.4, prims: [ring(1.42, 0.98, 0.45, 0.24), ring(0, 0.6, 0.3, 0.05, { y: -0.02 })] }),
  nugget: () => ({ ...D, dent: 0.14, top: 0.45, bot: 0.45, rad: 1.8, prims: [ring(0, 1.7, 0.45, 0.28)] }),
  soda: () => ({ ...D, dent: 0.05, kick: 0.1, squash: 0.08, top: 1.7, bot: 1.7, rad: 1.6, prims: [ring(0, 1.55, 1.7, 0.18)], auto: { delay: 0.8, v: 21 } }),
  jelly: (o) => { const s = o.s || 1; return { ...D, bounce: 1.32, soft: 2.3, dent: 0.55, slip: 0.3, kick: 0.9, squash: 0.4, shear: 0.5, top: 0.9 * s, bot: 0.9 * s, rad: 1.75 * s, prims: [ring(0, 1.65 * s, 0.9 * s, 0.4 * s)] }; },
  scoop: () => ({ ...D, bounce: 0.98, soft: 1.3, dent: 0.2, slip: 0.5, kick: 0.25, top: 0.95, bot: 1, rad: 1.9, prims: [{ t: 'sph', r: 1.85, sy: 0.52 }] }),
  macaron: () => ({ ...D, dent: 0.16, top: 0.6, bot: 0.6, rad: 1.8, prims: [ring(0, 1.7, 0.6, 0.32)] }),
  mallow: () => ({ ...D, soft: 2, dent: 0.6, squash: 0.3, shear: 0.3, top: 1, bot: 1, rad: 2, prims: [box(1.5, 1, 1.5, 0.4)] }),
  cupcake: () => ({ ...D, soft: 1.5, dent: 0.35, squash: 0.2, kick: 0.25, top: 0.8, bot: 1.5, rad: 1.9, prims: [{ t: 'sph', r: 1.85, sy: 0.44 }, ring(0, 1.35, 0.7, 0.1, { y: -0.8 })] }),
  sandwich: (o) => ({ ...D, soft: 1.3, dent: 0.3, squash: 0.2, top: 0.85, bot: 0.85, rad: 3, prims: [box(2.1, 0.85, 2.1, 0.2)] }),
  toast: () => ({ ...D, dent: 0.12, top: 0.3, bot: 0.3, rad: 3, prims: [box(2.0, 0.3, 2.0, 0.16)] }),
  sushi: () => ({ ...D, soft: 1.3, dent: 0.3, squash: 0.18, top: 0.8, bot: 0.8, rad: 2.9, prims: [box(1.45, 0.8, 2.3, 0.32)] }),
  choco: () => ({ ...D, dent: 0.05, squash: 0.03, top: 0.36, bot: 0.36, rad: 3, prims: [box(1.75, 0.36, 2.3, 0.1)] }),
  melon: () => ({ ...D, bounce: 1.03, dent: 0.16, squash: 0.12, top: 1.3, bot: 1.3, rad: 2.9, prims: [box(1.8, 1.3, 1.8, 0.2)] }),
  slice: () => ({ ...D, soft: 1.5, dent: 0.35, squash: 0.18, shear: 0.2, top: 0.95, bot: 0.95, rad: 3.7, prims: [{ t: 'tri', hw: 2.3, hl: 2.6, b: 0.95, rd: 0.1 }] }),
  cake: () => ({ ...D, soft: 1.6, dent: 0.3, squash: 0.08, top: 1.3, bot: 1.3, rad: 3.9, prims: [ring(0, 3.8, 1.3, 0.3)], win: true }),
};
