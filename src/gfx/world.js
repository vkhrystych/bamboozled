import * as THREE from 'three';
import { TAU, lerp, clamp, ss, mix, noise, surf, paint, at, join, rbox, loft, tube, ball, rev, profile, disc, lathe, coat } from './geo.js';
import { part, toon, fogU } from './toon.js';
import { canvasTex, patch } from './inspector.js';
import { rng } from '../core/level.js';

// sky mood by height: breakfast light -> noon -> golden hour -> neon dusk -> dessert night
const MOOD = [ // h, zenith, mid, horizon, sun colour, sun power, ambient sky, ambient ground, ambient power
  [0, 0x3fb0f5, 0x93dcff, 0xe6f7ff, 0xfff3dc, 2.75, 0xcfeaff, 0xe6c2f0, 1.6],
  [26, 0x35a7f2, 0x8fdcff, 0xe9fbff, 0xfff6e4, 2.8, 0xcfeaff, 0xdcc6f5, 1.6],
  [52, 0x4a8fe8, 0xffc98a, 0xffe6b0, 0xffe2b0, 2.8, 0xffe0c0, 0xd79ac4, 1.5],
  [80, 0x5a4fc4, 0xff8a8a, 0xffc48a, 0xffc9a0, 2.6, 0xe8b8ff, 0xc987c0, 1.75],
  [112, 0x221a5c, 0x6a3fb0, 0xff8fc8, 0xffd9ee, 2.35, 0xb6a4ff, 0xa468c8, 2.0],
];
const latheHi = (p) => lathe(p, 144, 7, true);
const c1 = new THREE.Color(), c2 = new THREE.Color();

export class World {
  constructor(scene, level) {
    this.scene = scene; this.level = level;
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(2048, 2048); s.camera.near = 1; s.camera.far = 90; s.bias = -0.0008; s.normalBias = 0.05; s.radius = 2.5; Object.assign(s.camera, { left: -17, right: 17, top: 17, bottom: -17 }); s.camera.updateProjectionMatrix();
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.5); scene.add(this.sun, this.sun.target, this.hemi); scene.fog = new THREE.FogExp2(0xffffff, 0.0062);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(420, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() }, t: { value: 0 }, night: { value: 0 }, sd: { value: new THREE.Vector3(0.5, 0.6, 0.4) } },
      vertexShader: 'varying vec3 d; void main(){ d=normalize(position); vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: /* glsl */`varying vec3 d; uniform vec3 a,b,c,sd; uniform float t,night;
      float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      void main(){ vec3 n=normalize(d); float y=n.y; vec3 k=mix(c,b,smoothstep(-.12,.24,y)); k=mix(k,a,smoothstep(.16,.85,y));
        float an=atan(n.z,n.x); float rays=smoothstep(.0,.06,sin(an*14.+t*.05)); k=mix(k,k*1.05+.018,rays*(1.-night*.6)*smoothstep(-.3,.3,y));
        float sdot=dot(n,normalize(sd)); k=mix(k,vec3(1.,.97,.85),smoothstep(.9885,.9895,sdot)*(1.-night)); k+=vec3(1.,.8,.5)*.16*smoothstep(.93,1.,sdot)*(1.-night);
        vec2 g=vec2(an*24.,asin(y)*36.); vec2 id=floor(g), f=fract(g)-.5; float r=h1(id); vec2 o=vec2(h1(id+3.),h1(id+7.))*.6-.3; vec2 q=abs(f-o); float st=smoothstep(.09*r+.02,.0,q.x+q.y+3.*q.x*q.y*4.); k+=night*step(.72,r)*st*(.6+.4*sin(t*3.+r*50.))*smoothstep(-.05,.2,y);
        gl_FragColor=vec4(k,1.);
        #include <colorspace_fragment>
      }` })); this.sky.frustumCulled = false; this.sky.renderOrder = -10; scene.add(this.sky);
    this.table(); this.tower(); this.clouds(); this.skyline(); this.mood(0);
  }
  mood(h) {
    let i = 0; while (i < MOOD.length - 2 && h > MOOD[i + 1][0]) i++; const A = MOOD[i], B = MOOD[i + 1], t = ss(0, 1, (h - A[0]) / (B[0] - A[0])), L = (k, out) => out.copy(c1.set(A[k])).lerp(c2.set(B[k]), t), u = this.sky.material.uniforms;
    L(1, u.a.value); L(2, u.b.value); L(3, u.c.value); L(4, this.sun.color); this.sun.intensity = lerp(A[5], B[5], t); L(6, this.hemi.color); L(7, this.hemi.groundColor); this.hemi.intensity = lerp(A[8], B[8], t); u.night.value = ss(70, 108, h);
    this.scene.fog.color.copy(u.b.value).lerp(u.c.value, 0.3); fogU.color.value.copy(this.scene.fog.color); fogU.density.value = this.scene.fog.density;
  }
  update(t, dt, focus, cam) {
    this.mood(this.h = lerp(this.h ?? focus.y, focus.y, 1 - Math.exp(-dt * 1.5))); this.sky.position.copy(cam.position); this.sky.material.uniforms.t.value = t;
    const d = this.dir ||= new THREE.Vector3(0.55, 1, 0.38).normalize(); this.sky.material.uniforms.sd.value.set(0.55, 0.42, 0.38);
    // snap the shadow camera to texels so shadows do not crawl
    const g = 34 / 2048 * 8; this.sun.target.position.set(Math.round(focus.x / g) * g, Math.round(focus.y / g) * g, Math.round(focus.z / g) * g); this.sun.position.copy(this.sun.target.position).addScaledVector(d, 45);
    for (const c of this.cl) { c.rotation.y += dt * c.userData.w; }
  }
  table() {
    const S = this.scene, R = this.level.tableR, tex = canvasTex(256, 256, (c) => { c.fillStyle = '#fff8ee'; c.fillRect(0, 0, 256, 256); c.fillStyle = 'rgba(232,58,74,.55)'; c.fillRect(0, 0, 128, 256); c.fillRect(0, 0, 256, 128); }); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1 / 5, 1 / 5);
    const top = patch(120, 40, (u, v, o) => { const a = u * TAU, r = v * R; o[0] = Math.cos(a) * r; o[1] = 0; o[2] = Math.sin(a) * r; }); { const p = top.attributes.position, uv = top.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i)); const n = top.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); }
    const cloth = part(top, { map: tex, vc: false, ink: 0, side: 2, rim: 0, cast: false }); S.add(cloth);
    const skirt = patch(400, 14, (u, v, o) => { const a = u * TAU, d = 1 - v, w = Math.sin(a * 34) * 1.1 * d, r = R + 1.2 * Math.sin(Math.min(1, d * 6) * 1.57) + w + d * 1.4; o[0] = Math.cos(a) * r; o[1] = -d * (14 + Math.sin(a * 17) * 0.8); o[2] = Math.sin(a) * r; }); { const p = skirt.attributes.position, uv = skirt.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, uv.getX(i) * 290, p.getY(i)); }
    S.add(part(skirt, { map: tex, vc: false, side: 2, ink: 1 }));
    // things left on the table
    const g = [], gl = [], r = rng(42), W = 0xfdfdff;
    const plate = (x, z, s, c) => { g.push(paint(at(lathe([[0, 0], [2.4, 0], [3.4, 0.3], [4.4, 0.62], [4.5, 0.72], [4.4, 0.78], [3.3, 0.46], [2.5, 0.2], [0, 0.18]], 64), x, 0, z, 0, 0, 0, s), (X, Y, Z) => { const d = Math.hypot(X - x, Z - z) / s; return d > 3.95 && d < 4.3 ? c : W; })); };
    plate(24, 8, 1.5, 0x4f8fe8); plate(-21, 17, 1.7, 0xe8503a); plate(-10, -29, 1.6, 0x3fb48a);
    // half-eaten fruit salad, mug, shakers, cutlery
    for (let i = 0; i < 7; i++) { const a = r() * 6, d = r() * 3.2, c = [0xff8a1f, 0x8fd13f, 0xe8283a, 0xffd23f][i % 4]; gl.push(paint(at(ball(1 + r() * 0.5, 1, 0.9, 1, 24), -21 + Math.cos(a) * d, 1.4, 17 + Math.sin(a) * d), c)); }
    g.push(paint(at(lathe([[0, 0], [3.2, 0], [3.5, 0.4], [3.6, 7.4], [3.7, 7.6], [3.4, 7.6], [3.3, 6.6], [0, 6.5]], 56), 23, 0, -19), (x, y, z) => (y > 6.4 && y < 6.7 && Math.hypot(x - 23, z + 19) < 3.32 ? 0x6b3a1e : y > 2.4 && y < 4.6 ? 0xffc93c : 0x3f7fe0)), paint(tube([[19.6, 6, -19], [17.4, 5.9, -19], [16.8, 4, -19], [17.6, 2.2, -19], [19.6, 2, -19]], 0.5, 12), 0x3f7fe0));
    for (const [x, z, c] of [[-29, -8, 0xffffff], [-31, -1.5, 0x4a4250]]) { g.push(paint(at(lathe([[0, 0], [2, 0], [2.2, 0.3], [1.5, 5], [1.45, 5.2], [0, 5.2]], 40), x, 0, z), c)); gl.push(paint(at(lathe([[1.5, 0], [1.6, 0.4], [1.4, 1.2], [0.8, 1.8], [0, 1.9]], 40), x, 5.1, z), 0xd5dbe6)); }
    const knife = paint(loft(40, (v) => ({ c: [0, 0.18, (v - 0.5) * 17], rx: v < 0.45 ? 0.45 : lerp(0.85, 0.5, (v - 0.45) / 0.55) * Math.sqrt(clamp(1 - ((v - 0.45) / 0.55) ** 8)), ry: 0.16, e: 3 })), (x, y, z) => (z < -1 ? 0xe8503a : 0xe4e9f3)); gl.push(at(knife, 4, 0, 25, 0, 1.2));
    g.push(paint(at(rbox(4.2, 0.1, 4.2, 0.08, 8), 12, 0.1, 27, 0, 0.35), 0x7fd0f0), paint(at(rbox(4.1, 0.1, 3, 0.08, 8), 11.4, 0.25, 26.4, 0, 0.5), 0x9fe0fa));
    for (let i = 0; i < 46; i++) { const a = r() * TAU, d = 12 + r() * 30; g.push(paint(at(ball(0.12 + r() * 0.28, 1, 0.75, 1.2, 8), Math.cos(a) * d, 0.1, Math.sin(a) * d, r(), r() * 6), mix(0xe8a24f, 0x9c5a22, r()))); }
    // spilled milk
    const milk = paint(surf(70, 12, (u, v, o) => { const a = u * TAU, R2 = 4.6 + 1.2 * Math.sin(a * 3) + 0.7 * Math.sin(a * 5 + 1), q = Math.sqrt(1 - v ** 8); o[0] = -4 + Math.cos(a) * R2 * v; o[1] = 0.02 + 0.13 * q; o[2] = -19 + Math.sin(a) * R2 * v * 0.8; }, { cu: true, up: true }), W);
    S.add(part(join(g), { gloss: 0.4, tight: 0.95, rim: 0.2 }), part(join(gl), { gloss: 0.9, tight: 0.94, rim: 0.35 }), part(milk, { gloss: 1, tight: 0.96 }));
    // the sign
    const st = this.level.start, A = Math.atan2(st.z, st.x), sign = new THREE.Group(), sx = Math.cos(A - 0.2) * 6.6, sz = Math.sin(A - 0.2) * 6.6;
    const tx = canvasTex(400, 560, (c) => { c.fillStyle = '#ffd21f'; c.fillRect(0, 0, 400, 560); c.fillStyle = '#2b1220'; c.textAlign = 'center'; c.font = '78px "Lilita One"'; c.fillText('CAUTION', 200, 110); c.font = '46px "Lilita One"'; c.fillText('FOOD IS', 200, 440); c.fillText('SLIPPERY', 200, 494); c.lineWidth = 16; c.lineCap = 'round'; c.strokeStyle = '#2b1220'; c.beginPath(); c.arc(205, 190, 26, 0, 7); c.fill(); c.beginPath(); c.moveTo(200, 225); c.lineTo(165, 300); c.lineTo(235, 330); c.moveTo(165, 300); c.lineTo(110, 350); c.moveTo(190, 245); c.lineTo(270, 235); c.moveTo(190, 245); c.lineTo(130, 215); c.stroke(); c.lineWidth = 10; c.beginPath(); c.arc(255, 372, 26, 0, 7); c.stroke(); });
    for (const k of [1, -1]) { const p = new THREE.Group(); p.add(part(paint(rbox(0.75, 1.05, 0.05, 0.05, 4), 0xffd21f), { rim: 0.2 })); const f = part(new THREE.PlaneGeometry(1.36, 1.92), { map: tx, vc: false, ink: 0, cast: false }); f.position.z = 0.056; p.add(f); p.position.set(0, 1.0, k * 0.3); p.rotation.set(-0.28, k < 0 ? Math.PI : 0, 0); p.rotation.order = 'YXZ'; p.rotation.set(-0.28, k < 0 ? Math.PI : 0, 0); sign.add(p); }
    sign.position.set(sx, 0, sz); sign.rotation.y = -A - 0.35 + Math.PI / 2 + Math.PI / 2; this.signA = A; S.add(sign);
  }
  tower() {
    let g = [], gl = []; const flush = () => { if (g.length) this.scene.add(part(join(g), { gloss: 0.55, tight: 0.95, rim: 0.28 })); if (gl.length) this.scene.add(part(join(gl), { gloss: 1, tight: 0.93, rim: 0.4 })); g = []; gl = []; }, W = 0xf8f8ff, r = rng(3), PAL = [0x4f8fe8, 0xe8503a, 0x38b7a2, 0xffc23c, 0xf07fae, 0x7d6be0];
    let cnt = 0; for (const t of this.level.tower) {
      if (cnt++ % 5 === 4) flush();
      const c = PAL[(t.tint * 6) | 0], R = t.r, h = t.h, put = (geo) => at(geo, t.x, t.y, t.z, 0, t.rot, 0), k = [], add = (q, col, gloss) => (gloss ? gl : k).push(put(paint(q, col)));
      const pat = (base) => (x, y, z) => { const a = Math.atan2(z, x), v = y / h; if (t.tint < 0.33) return v > 0.5 && v < 0.72 ? c : base; if (t.tint < 0.66) return Math.abs(((a / TAU * 14 + 20) % 1) - 0.5) < 0.2 && v > 0.12 && v < 0.88 ? c : base; const cx = ((a / TAU * 12 + (Math.floor(v * 3) % 2) * 0.5 + 20) % 1) - 0.5, cy2 = ((v * 3) % 1) - 0.5; return Math.hypot(cx * R * 0.52, cy2 * h / 3) < 0.26 ? c : base; };
      switch (t.t) {
        case 'plates': { const n = 4, q = h / n; for (let i = 0; i < n; i++) { const p = lathe([[0, 0], [R * 0.55, 0], [R * 0.62, 0.06], [R * 0.97, q * 0.8], [R, q * 0.94], [R * 0.97, q], [R * 0.6, 0.22], [0, 0.2]], 64); k.push(put(at(paint(p, (x, y, z) => (Math.hypot(x, z) > R * 0.86 && Math.hypot(x, z) < R * 0.985 ? PAL[(i + ((t.tint * 6) | 0)) % 6] : W)), (r() - 0.5) * 0.3, i * q, (r() - 0.5) * 0.3))); } break; }
        case 'bowl': add(latheHi([[0, 0], [R * 0.45, 0], [R * 0.47, h * 0.12], [R * 0.72, h * 0.3], [R * 0.92, h * 0.62], [R, h * 0.97], [R * 1.01, h], [R * 0.96, h], [0, h * 0.97]], 72), pat(W)); break;
        case 'mug': add(latheHi([[0, 0], [R * 0.9, 0], [R * 0.98, h * 0.05], [R, h * 0.12], [R, h * 0.96], [R * 0.98, h], [R * 0.9, h], [0, h * 0.98]], 64), pat(W)); add(tube([[R * 0.95, h * 0.82, 0], [R * 1.45, h * 0.8, 0], [R * 1.58, h * 0.5, 0], [R * 1.4, h * 0.24, 0], [R * 0.95, h * 0.2, 0]], 0.24, 12), c); break;
        case 'pot': add(lathe([[0, 0], [R * 0.93, 0], [R * 0.99, 0.12], [R, 0.3], [R, h * 0.8], [R * 1.05, h * 0.81], [R * 1.06, h * 0.86], [R * 0.98, h * 0.9], [R * 0.6, h * 0.98], [0, h]], 72), (x, y) => (y > h * 0.8 ? 0xe4e9f3 : c), 1); for (const s of [1, -1]) add(tube([[s * R * 0.97, h * 0.6, 0.55], [s * R * 1.2, h * 0.63, 0.5], [s * R * 1.24, h * 0.63, 0], [s * R * 1.2, h * 0.63, -0.5], [s * R * 0.97, h * 0.6, -0.55]], 0.15, 10), 0x2f2a38); break;
        case 'teapot': add(latheHi([[0, 0], [R * 0.6, 0], [R * 0.66, h * 0.05], [R * 0.94, h * 0.25], [R, h * 0.45], [R * 0.9, h * 0.68], [R * 0.62, h * 0.86], [R * 0.6, h * 0.9], [R * 0.52, h * 0.97], [0, h]], 72), pat(W)); add(tube([[R * 0.85, h * 0.32, 0], [R * 1.25, h * 0.4, 0], [R * 1.42, h * 0.68, 0], [R * 1.62, h * 0.8, 0]], 0.42, 14, 0.5), c); add(tube([[-R * 0.75, h * 0.76, 0], [-R * 1.3, h * 0.8, 0], [-R * 1.42, h * 0.5, 0], [-R * 0.93, h * 0.28, 0]], 0.2, 12), c); break;
        case 'pan': add(lathe([[0, 0], [R * 0.86, 0], [R * 0.92, 0.1], [R, h * 0.94], [R * 0.99, h], [R * 0.95, h], [R * 0.88, h * 0.75], [0, h * 0.72]], 72), 0x3f4354, 1); add(loft(16, (v) => { const e = Math.sqrt(clamp(1 - Math.abs(2 * v - 1) ** 10)); return { c: [0, h * 0.7 + v * 0.3, R * 0.95 + v * 2.6], rx: 0.27 * e, ry: 0.15 * e, e: 3 }; }), c); break;
        case 'jar': { const f = [0xe8283a, 0x7bbf3a, 0xffa53c][(t.tint * 3) | 0]; add(lathe([[0, 0], [R * 0.9, 0], [R, 0.2], [R, h * 0.72], [R * 0.86, h * 0.82], [R * 0.84, h * 0.84]], 60), (x, y) => (y > h * 0.7 ? 0xdff3ff : f), 1); add(lathe([[R * 0.9, h * 0.83], [R * 0.92, h * 0.85], [R * 0.92, h * 0.98], [R * 0.88, h], [0, h]], 60), (x, y, z) => (Math.sin(Math.atan2(z, x) * 40) > 0 ? 0xffffff : c)); add(lathe([[R * 1.004, h * 0.2], [R * 1.012, h * 0.22], [R * 1.012, h * 0.58], [R * 1.004, h * 0.6]], 60), (x, y, z) => (Math.abs(y / h - 0.4) < 0.05 ? c : 0xfff6e2)); break; }
        case 'cups': for (let i = 0; i < 3; i++) { const q = h / 3; k.push(put(at(paint(lathe([[0, 0], [R * 0.55, 0], [R * 0.6, 0.05], [R * 0.9, q * 0.6], [R, q], [R * 0.95, q * 1.02], [0, q]], 48), PAL[(i * 2 + ((t.tint * 6) | 0)) % 6]), 0, i * q, 0))); k.push(put(at(paint(tube([[R * 0.8, q * 0.75, 0], [R * 1.3, q * 0.8, 0], [R * 1.28, q * 0.35, 0], [R * 0.72, q * 0.35, 0]], 0.12, 8), W), 0, i * q, 0, 0, i * 2))); } break;
        case 'stand': add(lathe([[0, 0], [R * 0.55, 0], [R * 0.5, 0.15], [R * 0.16, h * 0.3], [R * 0.13, h * 0.5], [R * 0.2, h - 0.6], [R * 0.95, h - 0.35], [R * 1.02, h - 0.22], [R * 1.02, h - 0.06], [R * 0.98, h], [0, h]], 72), (x, y, z) => (y > h - 0.4 && Math.sin(Math.atan2(z, x) * 30) > 0.2 ? 0xffb9d3 : W)); break;
      }
      g.push(...k);
      if (r() > 0.45 && t.t !== 'stand') { // grime running down the side
        const a = r() * TAU, gc = [0x9a6a2c, 0x7a8f2f, 0xb5402a][(r() * 3) | 0], l = Math.min(h * 0.7, 0.8 + r() * 1.6), rr = R * (t.t === 'bowl' ? 0.9 : t.t === 'teapot' ? 0.9 : 1); if (['mug', 'pot', 'jar'].includes(t.t)) for (let j = 0; j < 3; j++) { const b = a + j * 0.22, m = l * (0.5 + r() * 0.5), y1 = h * 0.78; k.length = 0; gl.push(put(paint(tube([[Math.cos(b) * rr, y1, Math.sin(b) * rr], [Math.cos(b) * (rr + 0.02), y1 - m * 0.5, Math.sin(b) * (rr + 0.02)], [Math.cos(b) * (rr + 0.05), y1 - m, Math.sin(b) * (rr + 0.05)]], 0.13, 8, -0.5), gc))); }
      }
    }
    flush();
  }
  clouds() {
    this.cl = []; const r = rng(11), mk = (n, s) => { const g = []; for (let i = 0; i < n; i++) { const u = i / (n - 1) - 0.5; g.push(paint(at(ball(1, 1, 0.82, 0.9, 48), u * s * 3.4, (1 - (2 * u) ** 2) * s * 0.62 + (r() - 0.5) * 0.3 * s, (r() - 0.5) * s * 0.9, 0, 0, 0, s * (0.62 + 0.55 * (1 - Math.abs(2 * u)) + r() * 0.2)), 0xffffff)); } return join(g); };
    const mat = { gloss: 0, rim: 0.15, ink: 0, cast: false, receive: false, emissive: 0xaebfe0, ei: 0.5 };
    for (let ring = 0; ring < 3; ring++) { const G = new THREE.Group(), g = []; G.userData.w = [0.006, -0.004, 0.003][ring]; for (let i = 0; i < 17; i++) { const a = (i / 17) * TAU + r() * 0.3, d = [36, 60, 95][ring] + r() * 16, y = 6 + r() * 125, q = mk(6 + ((r() * 4) | 0), 2.2 + r() * 2.4 + ring * 1.3); g.push(at(q, Math.cos(a) * d, y, Math.sin(a) * d, 0, -a + Math.PI / 2)); } G.add(part(join(g), mat)); this.cl.push(G); this.scene.add(G); }
  }
  skyline() { // enormous kitchen far away in the haze
    const g = [], r = rng(8), P = [0xf08a8a, 0x8ac8f0, 0xf0d08a, 0xa8e0a0, 0xd0a0e8];
    for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU + r() * 0.1, d = 165 + r() * 50, s = 10 + r() * 9, c = P[(r() * 5) | 0], h = 3 + r() * 5, k = r(); const q = k < 0.35 ? lathe([[0, 0], [1, 0], [1, h * 0.55], [0.4, h * 0.75], [0.38, h], [0, h]], 24) : k < 0.6 ? lathe([[0, 0], [1.3, 0], [1.35, 1.8], [1.45, 1.85], [0.8, 2.3], [0.15, 2.45], [0.2, 2.8], [0, 2.85]], 24) : k < 0.8 ? lathe([[0, 0], [0.8, 0], [1.1, h * 0.5], [1.0, h * 0.5], [0, h * 0.48]], 24) : rbox(1, h * 0.4, 0.6, 0.1, 3).translate(0, h * 0.4, 0); g.push(paint(at(q, Math.cos(a) * d, -46, Math.sin(a) * d, 0, r() * 6, 0, s), c)); }
    this.scene.add(part(join(g), { ink: 0, cast: false, receive: false, rim: 0.1 }));
  }
}
