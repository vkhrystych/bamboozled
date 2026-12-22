import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import '@fontsource/lilita-one/400.css'; import '@fontsource/special-elite/400.css'; import './style.css';
import { buildLevel } from './core/level.js'; import { Sim } from './core/sim.js'; import { Bot } from './core/bot.js';
import { World } from './gfx/world.js'; import { FoodView, utensils } from './gfx/platforms.js'; import { Inspector } from './gfx/inspector.js'; import { FX, colorsOf } from './gfx/fx.js'; import { shared } from './gfx/toon.js';
import { UI } from './ui.js'; import { Sound } from './audio.js';

const q = new URLSearchParams(location.search), clamp = THREE.MathUtils.clamp, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), ang = (a) => Math.atan2(Math.sin(a), Math.cos(a));
await Promise.all([document.fonts.load('40px "Lilita One"'), document.fonts.load('20px "Special Elite"')]);

const canvas = document.getElementById('c'), renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(56, 1, 0.1, 900);
const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), composer = new EffectComposer(renderer, target);
composer.addPass(new RenderPass(scene, camera)); composer.addPass(new OutputPass());
const post = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uSpeed: { value: 0 }, uIris: { value: 2 }, uAsp: { value: 1 }, uC: { value: new THREE.Vector2(0.5, 0.5) } },
  vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: /* glsl */`varying vec2 u; uniform sampler2D tDiffuse; uniform float uT,uSpeed,uIris,uAsp; uniform vec2 uC;
  float h(float n){ return fract(sin(n*91.7)*4375.5); }
  void main(){ vec3 c=texture2D(tDiffuse,u).rgb; float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.12); vec2 p=(u-.5)*vec2(uAsp,1.);
    c*=1.-.2*smoothstep(.5,1.2,length(p));
    if(uSpeed>.01){ float a=atan(p.y,p.x)*30., id=floor(a), r=h(id+floor(uT*18.)*7.); float w=smoothstep(.5,.0,abs(fract(a)-.5)/max(.05,(length(p)-.32)*1.3)); c=mix(c,vec3(1.),w*step(.62,r)*smoothstep(.34,.8,length(p))*uSpeed*.75); }
    float d=length((u-uC)*vec2(uAsp,1.)); float k=smoothstep(uIris+.004,uIris-.004,d); c=mix(vec3(.169,.07,.125),c,k); if(uIris<1.9) c=mix(c,vec3(1.,.82,.25),smoothstep(.012,.008,abs(d-uIris-.012)));
    gl_FragColor=vec4(c,1.); }` });
composer.addPass(post);
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); post.uniforms.uAsp.value = w / h; } addEventListener('resize', resize); resize();

const level = buildLevel(), sim = new Sim(level), world = new World(scene, level), fx = new FX(scene), hero = new Inspector(scene), ui = new UI(level), sound = new Sound();
let views = [], gal = null;
if (q.has('gallery')) { const { gallery } = await import('./gallery.js'); gal = gallery(scene, q.get('gallery')); hero.root.visible = hero.tie.mesh.visible = false; ui.el.style.display = 'none'; for (const o of [...scene.children]) if (o !== world.sun && o !== world.hemi && o !== world.sun.target && o !== world.sky && !gal.views.some((v) => v.g === o)) o.visible = false; }
else { views = level.plats.map((p) => new FoodView(p, scene)); utensils(level, scene); }

// ---------------------------------------------------------------- input
const keys = {}, inp = { x: 0, z: 0, charge: false }; let mode = 'title', yaw = 0, pitch = 0.42, sens = +(localStorage.hhSens || 1), idle = 9, mouse = false; const bot = q.has('bot') ? new Bot(sim, +(q.get('bot') || 1)) : null;
function face() { const a = level.plats[0].pos, s = level.start; yaw = Math.atan2(-(a.x - s.x), -(a.z - s.z)); } face(); hero.yaw = yaw + Math.PI;
addEventListener('keydown', (e) => { if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault(); if (e.repeat) return; keys[e.code] = true; if (e.code === 'KeyM') ui.mute(sound.toggle()); if (mode === 'title' && (e.code === 'Space' || e.code === 'Enter')) start(); else if (mode === 'pause' && (e.code === 'Space' || e.code === 'Enter')) resume(); else if (mode === 'play' && e.code === 'KeyR') restart(); else if (mode === 'report' && (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyR')) again(); else if ((e.code === 'Escape' || e.code === 'KeyP') && mode === 'play') pause(); });
addEventListener('keyup', (e) => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; btn = false; if (mode === 'play' && !bot) pause(); });
let btn = false; canvas.addEventListener('mousedown', () => { if (mode === 'play') { if (!document.pointerLockElement) lock(); else btn = true; } }); addEventListener('mouseup', () => { btn = false; });
addEventListener('mousemove', (e) => { if (document.pointerLockElement !== canvas || mode !== 'play') return; if (Math.abs(e.movementX) > 400) return; yaw -= e.movementX * 0.0023 * sens; pitch = clamp(pitch + e.movementY * 0.0019 * sens, -0.35, 1.3); idle = 0; mouse = true; });
addEventListener('wheel', (e) => { zoom = clamp(zoom + Math.sign(e.deltaY) * 0.6, 5, 12); }, { passive: true }); let zoom = 7.6;
const lock = () => { if (!bot && !q.has('nolock')) { const r = canvas.requestPointerLock?.(); r?.catch?.(() => {}); } }; document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && mode === 'play' && mouse) pause(); });
function start() { mode = 'play'; ui.play(); sound.start(); lock(); titleT = 0; sim.reset(); sim.falls = 0; sim.total = 0; sim.hops = 0; ui.zone(0); }
function pause() { if (mode !== 'play') return; mode = 'pause'; ui.pause(true); sound.duck(true); document.exitPointerLock?.(); }
function resume() { mode = 'play'; ui.pause(false); sound.duck(false); lock(); mouse = false; }
function restart() { if (sim.state !== 'win' && iris.dir === 0) { iris.dir = -1; iris.cb = () => { sim.reset(); snap(); ui.card(null); }; } }
function again() { iris.dir = -1; iris.cb = () => { mode = 'play'; ui.play(); sim.reset(); sim.falls = 0; sim.total = 0; sim.hops = 0; sim.running = false; zoneNow = 0; snap(); lock(); ui.zone(0); }; }
ui.on({ start, resume, again, sens: (v) => { sens = v; localStorage.hhSens = v; }, sensNow: sens, mute: () => sound.toggle() });
function readInput() {
  if (bot && mode === 'play') { const o = bot.update(); inp.x = o.x; inp.z = o.z; inp.charge = o.charge; return; }
  if (mode !== 'play') { inp.x = inp.z = 0; inp.charge = false; return; }
  let x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), y = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), ch = !!keys.Space || btn;
  const g = navigator.getGamepads?.()[0]; if (g) { const dz = (v) => (Math.abs(v) < 0.15 ? 0 : v); x += dz(g.axes[0]); y -= dz(g.axes[1]); const cx = dz(g.axes[2] || 0), cy = dz(g.axes[3] || 0); if (cx || cy) { yaw -= cx * 0.022 * sens; pitch = clamp(pitch + cy * 0.014 * sens, -0.35, 1.3); idle = 0; mouse = true; } ch ||= g.buttons[0]?.pressed || g.buttons[7]?.pressed; }
  if (keys.KeyQ) yaw += 0.02; if (keys.KeyE) yaw -= 0.02;
  const L = Math.hypot(x, y); if (L > 1) { x /= L; y /= L; } const s = Math.sin(yaw), c = Math.cos(yaw); inp.x = x * c - y * s; inp.z = -x * s - y * c; inp.charge = ch;
}

// ---------------------------------------------------------------- events -> juice
const iris = { r: 2, dir: 0, cb: null }; let shake = 0, fovK = 0, zoneNow = 0, winT = 0, titleT = 0, face0 = 0, fallT = 0; const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
const noted = new Set();
function on(e) {
  const p = e.plat, v = p && p.i >= 0 ? views[p.i] : null, k = p?.kind, live = mode !== 'title' || true;
  switch (e.type) {
    case 'land': {
      v?.land(e); hero.kick(Math.min(e.impact, 22) * 0.6); tmp.copy(e.local).applyQuaternion(p.quat).add(p.pos); const c = colorsOf(k), pw = e.impact;
      fx.burst(tmp, clamp(pw * 0.9, 3, 18) | 0, c, 1.4 + pw * 0.16, { n: e.n, flat: true, r: k === 'table' ? 0.05 : 0.075 }); if (pw > 9 && k !== 'table') fx.ring(tmp, e.n, 0.7 + pw * 0.05, c[c.length > 1 ? 1 : 0]);
      if (k === 'burger') { const n = tmp2.copy(e.local).setY(0).normalize(); if (n.lengthSq() < 0.1) n.set(1, 0, 0); for (const s of [1, -1]) { const d = n.clone().multiplyScalar(s).applyQuaternion(p.quat); fx.jet(p.pos.clone().addScaledVector(d, 1.8), d.clone().setY(0.25), 13, [0xe8283a, 0xffc21f][s > 0 ? 0 : 1], 7, 0.35, 0.11); } sound.squirt(); }
      if (e.yolk) { fx.burst(tmp, 26, [0xffb41f, 0xffd257], 5, { r: 0.12, n: e.n }); sound.squirt(); }
      if (k === 'hotdog') fx.jet(tmp, tmp2.set(0, 1, 0), 9, 0xffd21f, 4, 0.8, 0.08); if (k === 'corgi') { sound.bark(); setTimeout(() => sound.bark(1.2), 190); } if (k === 'soda') sound.fizz(0.7);
      sound.land(k, pw); shake = Math.max(shake, clamp((pw - 13) * 0.02, 0, 0.3));
      if (mode === 'play' && p.i >= 0) { if (e.first && !noted.has(k)) { noted.add(k); ui.note(k); sound.scribble(); } if (p.zone !== zoneNow) { if (p.zone > zoneNow) { ui.zone(p.zone); sound.zone(); } zoneNow = p.zone; } }
      break; }
    case 'launch': {
      v?.release(e.power); if (v) v.rel = 1; hero.kick(-e.power * 0.32); tmp.copy(e.local).applyQuaternion(p.quat).add(p.pos); fx.burst(tmp, 4 + e.power * 0.5 | 0, colorsOf(k), 1 + e.power * 0.17, { n: sim.n }); sound.launch(k, e.power, e.auto);
      if (e.auto) { fovK = 1; shake = Math.max(shake, 0.14); } if (k === 'toaster') { fx.burst(tmp, 22, [0xf3c070, 0x9c5a22, 0x5a2a18], 6, { r: 0.09 }); sound.ding(); } if (k === 'soda') { fx.jet(tmp, tmp2.set(0, 1, 0), 70, 0xffffff, 17, 0.14, 0.15); fx.jet(tmp, tmp2, 30, 0xc98a5a, 15, 0.2, 0.12); sound.fizz(1.4); geyser = { p: tmp.clone(), t: 0.7 }; } break; }
    case 'bonk': if (e.power > 1.5) { v?.hit(e.power * 0.7, null); fx.burst(e.at, 6, colorsOf(k), 2, { n: e.n }); sound.bonk(k); hero.kick(4); shake = Math.max(shake, 0.06); } break;
    case 'tumble': if (mode === 'play') { sound.fall(); fallT = 0; } ui.hideNote(); break;
    case 'thud': v?.hit(e.power, e.local); fx.burst(e.at.clone().setY(e.at.y + 0.6), 14, colorsOf(k), 4 + e.power * 0.12, { n: e.n }); sound.land(k, e.power); sound.grunt(); shake = Math.max(shake, 0.16); break;
    case 'splat': hero.flat = 1; shake = 0.7; tmp.copy(sim.p); fx.burst(tmp, 40, [0xffffff, 0xf0d9b0, 0xffb0b0], 7, { flat: true, r: 0.12 }); fx.ring(tmp, tmp2.set(0, 1, 0), 4); fx.ring(tmp, tmp2, 2.4); sound.splat(); if (mode === 'play') { ui.card({ n: sim.falls, from: e.from, kind: sim.foot.kind }); setTimeout(() => sound.stamp(), 520); } break;
    case 'crumble': fx.burst(p.pos, 34, colorsOf('cookie'), 3, { r: 0.16, g: 18, life: 1.2 }); sound.crack(); break;
    case 'win': { winT = 0; if (mode === 'play') { mode = 'win'; sound.win(); ui.winStart(); fx.burst(sim.p, 60, colorsOf('cake'), 8, { r: 0.13 }); document.exitPointerLock?.(); } break; }
    case 'spawn': hero.flat = 0; hero.first = true; hero.mode = 'pogo'; break;
  }
}
let geyser = null;

// ---------------------------------------------------------------- camera
const focus = level.start.clone().setY(1.4), camP = new THREE.Vector3(), camL = new THREE.Vector3(), dir = new THREE.Vector3(); let camD = 7.6;
function snap() { focus.copy(sim.p); focus.y = 1.4; face(); pitch = 0.42; world.h = 0; hero.yaw = yaw + Math.PI; hero.first = true; }
function cam(dt, p) {
  if (gal) { const a = +(q.get('a') || 0.5), e = +(q.get('e') || 0.75), d = +(q.get('d') || Math.max(gal.w, gal.d * 1.6) * 0.8); camera.position.set(Math.sin(a) * Math.cos(e) * d, Math.sin(e) * d, Math.cos(a) * Math.cos(e) * d); camera.lookAt(0, +(q.get('ly') || 0.8), 0); return; }
  if (HH.freeze) { const f = HH.freeze; camera.position.set(f[0], f[1], f[2]); camera.lookAt(f[3], f[4], f[5]); camera.fov = 45; camera.updateProjectionMatrix(); return; }
  if (mode === 'title') { titleT += dt; const s = level.start, A = Math.atan2(s.z, s.x), b = A - 0.3 + Math.sin(titleT * 0.15) * 0.07, r = 16.2; camera.position.set(Math.cos(b) * r, 1.15 + Math.sin(titleT * 0.2) * 0.15, Math.sin(b) * r); camera.lookAt(Math.cos(A + 0.05) * 9.6, 3.9, Math.sin(A + 0.05) * 9.6); if (Math.abs(camera.fov - 58) > 0.01) { camera.fov = 58; camera.updateProjectionMatrix(); } focus.copy(sim.p); focus.y = 1.4; return; }
  const tum = sim.state === 'tumble', win = mode === 'win' || mode === 'report'; focus.x = damp(focus.x, p.x, 11, dt); focus.z = damp(focus.z, p.z, 11, dt);
  const fy = tum ? p.y + 1.2 + clamp(sim.v.y * 0.05, -2, 0) : win ? p.y + 1.35 : Math.max(sim.footY, 0) * 0.35 + p.y * 0.65 + 1.45; focus.y = damp(focus.y, fy, tum ? 16 : win ? 5 : 8, dt); if (focus.y > p.y + 3) focus.y = p.y + 3; if (focus.y < p.y - 0.7) focus.y = p.y - 0.7;
  if ((tum || sim.state === 'splat') && pitch < 0.62) pitch = damp(pitch, 0.62, 3, dt);
  let d = zoom + (sim.c ? -0.7 * sim.c.charge : 0) + (tum ? 2.5 : 0), pt = pitch, yw = yaw;
  if (win) { winT += dt; const f = hero.yaw, tgt = f + 0.55 + winT * 0.05; yaw = yw = yaw + ang(tgt - yaw) * (1 - Math.exp(-dt * 2.2)); pitch = pt = damp(pitch, 0.12, 2, dt); d = 3.7 + 2.5 * Math.exp(-winT * 1.2); }
  idle += dt; if ((bot || !mouse || idle > 0.6) && !win && !tum && sim.state !== 'splat') { const n = level.plats[clamp(sim.foot.i + 1, 0, level.plats.length - 1)], w = Math.atan2(-(n.pos.x - p.x), -(n.pos.z - p.z)); const far = Math.hypot(n.pos.x - p.x, n.pos.z - p.z), k = sim.c ? 6 : far > 3 ? 2.4 : 0; /* never swing round while flying over the target */ yaw += ang(w - yaw) * (1 - Math.exp(-dt * k * (mouse ? 0.7 * clamp((idle - 0.6) * 2, 0, 1) : 1))); } // the camera turns to the next dish by itself unless you are moving the mouse
  dir.set(Math.sin(yw) * Math.cos(pt), Math.sin(pt), Math.cos(yw) * Math.cos(pt)); let ok = d; for (let s = 1.2; s < d;) { const e = sim.sd(focus.x + dir.x * s, focus.y + dir.y * s, focus.z + dir.z * s, true); if (e < 0.35) { ok = Math.max(1.6, s - 0.3); break; } s += Math.max(0.2, Math.min(e * 0.7, 1.5)); } if (win) ok = d;
  camD = ok < camD ? damp(camD, ok, 18, dt) : damp(camD, ok, 4, dt); shake = Math.max(0, shake - dt * 1.3); const sh = shake * shake * 1.6;
  camera.position.copy(focus).addScaledVector(dir, camD); camera.position.y = Math.max(camera.position.y, 0.4); camera.position.x += (Math.random() - 0.5) * sh; camera.position.y += (Math.random() - 0.5) * sh; camL.copy(focus); if (win) { const k = Math.min(1, Math.max(0, winT - 2.4)) * 0.95; camL.y += 0.15; camL.x += Math.cos(yw) * k; camL.z -= Math.sin(yw) * k; } camera.lookAt(camL);
  fovK = Math.max(0, fovK - dt * 0.9); const f = 56 + 13 * fovK * fovK + (tum ? 10 : 0) - (sim.c ? sim.c.charge * 4 : 0) - (win ? 12 : 0); camera.fov = damp(camera.fov, f, 8, dt); camera.updateProjectionMatrix();
}

// ---------------------------------------------------------------- loop
const fr = new THREE.Frustum(), fm = new THREE.Matrix4(), sp = new THREE.Sphere();
function cull() { camera.updateMatrixWorld(); fr.setFromProjectionMatrix(fm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); for (const v of views) { sp.center.copy(v.p.pos); sp.radius = v.p.bound + 2.2; v.g.visible = v.scale > 0.02 && (sp.center.distanceToSquared(focus) < 144 || fr.intersectsSphere(sp)); v.lod(sp.center.distanceTo(camera.position)); } }
const DT = 1 / 120, pp = sim.p.clone(), pl = sim.lean.clone(), tip = new THREE.Vector3(), lean = new THREE.Vector2(), land = new THREE.Vector3(); let acc = 0, last = performance.now(), T = 0, slow = 1; const HH = (window.HH = { sim, level, views, hero, camera, scene, renderer, ui, step, start, world, fx, get mode() { return mode; }, set mode(v) { mode = v; }, bot, set yaw(v) { yaw = v; }, set pitch(v) { pitch = v; }, set zoom(v) { zoom = v; }, get yaw() { return yaw; }, fps: 0, focus, snap, on, sound, ui });
function step(dt) {
  T += dt; shared.uTime.value = T; const paused = mode === 'pause'; if (paused) dt = 0;
  if (!gal && !paused) {
    if (sim.state === 'splat' && sim.st > (mode === 'play' ? 2.6 : 1) && iris.dir === 0) { iris.dir = -1; iris.cb = () => { sim.reset(); snap(); ui.card(null); }; } if (sim.state === 'splat' && sim.st > 0.7 && sim.st < 2.6 && (keys.Space || btn) && iris.dir === 0) { iris.dir = -1; iris.cb = () => { sim.reset(); snap(); ui.card(null); }; }
    readInput(); acc = Math.min(acc + dt, 0.1); while (acc >= DT) { acc -= DT; pp.copy(sim.p); pl.copy(sim.lean); if (bot && mode === 'play') readInput(); sim.step(DT, inp); if (sim.p.distanceToSquared(pp) > 9) pp.copy(sim.p); for (const e of sim.events) on(e); sim.events.length = 0; }
    const a = acc / DT; tip.lerpVectors(pp, sim.p, a); lean.lerpVectors(pl, sim.lean, a);
    for (const v of views) v.update(dt, sim); const c = sim.c, v = sim.foot.i >= 0 ? views[sim.foot.i] : null; if ((c || sim.state === 'win') && v) tip.y -= v.sink() * (sim.state === 'win' ? 0 : 1);
    if (sim.state === 'splat') { hero.flat = sim.st < 0.9 ? 1 : 1 - clamp((sim.st - 0.9) * 5, 0, 1); if (sim.st > 0.9 && !hero.popped) { hero.popped = true; hero.s.vsq = -5; sound.pop(); } } else hero.popped = false;
    const mv = Math.hypot(inp.x, inp.z) > 0.15; if (mv && sim.state !== 'win') face0 = Math.atan2(inp.x, inp.z); else if (sim.state !== 'win') face0 = yaw + Math.PI; let fw = yaw + Math.PI; const df = ang(face0 - fw); fw += clamp(df, -1.15, 1.15) * (Math.abs(df) > 2.2 ? 0.25 : 0.8); if (sim.state === 'win') fw = hero.yaw; if (mode === 'title') fw = Math.atan2(camera.position.x - tip.x, camera.position.z - tip.z) + 0.45;
    const st = { tip, lean, v: sim.v, comp: c ? c.comp : 0, charge: c ? c.charge : 0, yaw: fw, st: sim.st, mode: sim.state === 'splat' && sim.st > 0.95 ? 'pogo' : sim.state }; hero.update(dt, st);
    if (geyser) { geyser.t -= dt; fx.jet(geyser.p, tmp2.set(0, 1, 0), 5, 0xffffff, 15, 0.16, 0.14); if (geyser.t < 0) geyser = null; }
    const load = mode === 'play' && sim.c && !sim.c.plat.def.auto && inp.charge && sim.c.charge > 0.04, pr = load ? sim.preview(inp, fx.arc, land) : mode === 'play' && sim.state === 'air' ? sim.predict(inp, land) : null; fx.showArc(load && pr ? pr.count : 0, T, camera); fx.mark.visible = !!pr?.plat;
    if (pr?.plat) { // green ring = food, red = the table
      fx.mark.position.copy(land); fx.mark.quaternion.setFromUnitVectors(tmp2.set(0, 1, 0), pr.n); const good = pr.plat.i >= 0 && land.y > sim.footY - 7 && pr.n.y > 0.4; fx.ringM.material.color.set(good ? (pr.plat === sim.foot ? 0xffffff : 0x8dff4a) : 0xff3b4e); const k = (0.95 + 0.12 * Math.sin(T * 12)) * clamp(land.distanceTo(camera.position) / 8, 0.9, 2); fx.mark.scale.setScalar(k); }
    sound.update(dt, sim, mode); post.uniforms.uSpeed.value = damp(post.uniforms.uSpeed.value, sim.state === 'tumble' ? clamp(-sim.v.y / 30, 0, 1) : sim.v.y > 13.5 && mode === 'play' ? 0.55 : 0, 8, dt);
    if (mode === 'win' && winT > 3.4) { mode = 'report'; ui.report(sim); sound.scribble(); setTimeout(() => sound.stamp(), 1150); }
    ui.update(sim, dt, mode);
  } else if (gal) for (const v of gal.views) { v.update(dt, sim); v.g.position.y -= 0; }
  if (iris.dir) { iris.r = clamp(iris.r + iris.dir * dt * (iris.dir < 0 ? 4.4 : 3.4), 0, 1.4); if (iris.dir < 0 && iris.r <= 0) { iris.cb?.(); iris.cb = null; iris.dir = 1; } else if (iris.dir > 0 && iris.r >= 1.4) { iris.dir = 0; iris.r = 2; } } post.uniforms.uIris.value = iris.dir ? iris.r : 2;
  cam(dt, tip); cull(); if (!paused) fx.update(dt, T, camera); world.update(T, dt, gal ? tmp.set(0, 0, 0) : focus, camera); post.uniforms.uT.value = T; composer.render();
}
function loop(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; HH.fps = HH.fps * 0.95 + (1 / Math.max(dt, 1e-3)) * 0.05; if (!HH.manual) { step(dt); adapt(dt); } requestAnimationFrame(loop); }
// weak GPU: lower the resolution instead of the frame rate
let slowT = 0, pr = renderer.getPixelRatio(); function adapt(dt) { slowT = dt > 1 / 42 ? slowT + dt : Math.max(0, slowT - dt * 0.5); if (slowT > 1.5 && pr > 0.75) { slowT = 0; pr = Math.max(0.75, pr * 0.8); renderer.setPixelRatio(pr); resize(); } }
if (bot && q.has('auto')) start(); if (q.has('manual')) HH.manual = true; requestAnimationFrame(loop); document.body.classList.add('ready'); HH.ready = true;
