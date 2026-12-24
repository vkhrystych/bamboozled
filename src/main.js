import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'; import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'; import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'; import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import '@fontsource/potta-one/400.css'; import '@fontsource/yuji-boku/400.css'; import './style.css';
import { buildLevel } from './core/level.js'; import { Sim } from './core/sim.js'; import { Bot, HANDS } from './core/bot.js';
import { World } from './gfx/world.js'; import { PoleView, GateView, LanternView, ZONE_BAM } from './gfx/poles.js'; import { Samurai } from './gfx/samurai.js'; import { FX } from './gfx/fx.js'; import { shared, uFocus } from './gfx/toon.js'; import { UI } from './ui.js'; import { Sound } from './audio.js'; import { board } from './board.js'; import { online } from './online.js'; import { Recorder, round, DT } from './core/replay.js'; import { Touch, isTouch } from './touch.js';

const q = new URLSearchParams(location.search), clamp = THREE.MathUtils.clamp, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), ang = (a) => Math.atan2(Math.sin(a), Math.cos(a));
await Promise.all([document.fonts.load('40px "Potta One"', 'BAMBOO108'), document.fonts.load('40px "Yuji Boku"', '死斬跳竹馬林風枯赤日終雪One')]);
const canvas = document.getElementById('c'), renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch() ? 1.5 : 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(56, 1, 0.1, 900), level = buildLevel(), sim = new Sim(level), world = new World(scene, level), fx = new FX(scene), hero = new Samurai(scene), ui = new UI(level), sound = new Sound();
const views = level.plats.map((p) => new PoleView(p, scene, level)), gates = level.gates.map((g) => new GateView(g, scene, level)), lans = level.lans.map((l) => new LanternView(l, scene, level));
const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), composer = new EffectComposer(renderer, target), rp = new RenderPass(world.bg, camera), rs = new RenderPass(scene, camera); rs.clear = false; composer.addPass(rp); composer.addPass(rs); composer.addPass(new OutputPass());
const post = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uSpeed: { value: 0 }, uFlash: { value: 0 }, uWipe: { value: 0 }, uDeath: { value: 0 }, uAsp: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: /* glsl */`varying vec2 u; uniform sampler2D tDiffuse; uniform float uT,uSpeed,uFlash,uWipe,uDeath,uAsp;
  float h(float n){ return fract(sin(n*91.7)*4375.5); } float h2(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); } float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); }
  void main(){ vec3 c=texture2D(tDiffuse,u).rgb; vec2 p=(u-.5)*vec2(uAsp,1.); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.10);
    float paper=n2(p*vec2(520.,90.))*.5+n2(p*vec2(110.,640.))*.5; c*=1.-(.035+.05*uDeath)*(paper-.35); c*=1.-.22*smoothstep(.55,1.25,length(p));
    if(uSpeed>.01){ float a=atan(p.y,p.x)*30., id=floor(a), r=h(id+floor(uT*18.)*7.); float w=smoothstep(.5,.0,abs(fract(a)-.5)/max(.05,(length(p)-.32)*1.3)); c=mix(c,vec3(1.),w*step(.62,r)*smoothstep(.34,.8,length(p))*uSpeed*.75); }
    c=mix(c,vec3(1.,.98,.92),uFlash);
    if(uWipe>.001){ float e=u.x*.86+u.y*.14+.09*(n2(vec2(u.y*26.,3.))-.5)+.05*(n2(vec2(u.y*120.,u.x*3.))-.5); c=mix(c,vec3(.09,.07,.11),smoothstep(1.12*(1.-uWipe)-.004,1.12*(1.-uWipe)+.004,e)); }
    gl_FragColor=vec4(c,1.); }` }); composer.addPass(post);
const INK = new THREE.MeshBasicMaterial({ color: 0x0d0a10, side: THREE.DoubleSide, fog: true });
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); post.uniforms.uAsp.value = w / h; } addEventListener('resize', resize); resize();

// ---------------------------------------------------------------- input
const keys = {}, inp = { x: 0, z: 0, hi: false, dash: false, fx: 0, fz: -1 }, bk = q.get('bot'), bot = bk ? new Bot(sim, Math.random, HANDS[bk] || null) : null; let mode = 'title', yaw = 0, dashB = 0, hiB = 0, mHeld = false;
sim.from = clamp(+(q.get('from') || 0), 0, level.count - 2); const practice = sim.from > 0 || !!bot; sim.reset(); sim.events.length = 0;
const wantDash = () => { dashB = 0.13; };
addEventListener('keydown', (e) => { if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault(); if (e.repeat || e.metaKey || e.ctrlKey) return; keys[e.code] = true; const go = e.code === 'Space' || e.code === 'Enter';
  if (e.code === 'KeyM') ui.mute(sound.toggle()); else if (mode === 'title') { if (go) start(); } else if (mode === 'how') learned(); else if (mode === 'pause') { if (go || ((e.code === 'Escape' || e.code === 'KeyP') && performance.now() - pausedAt > 250)) resume(); } else if (mode === 'win') { if (go || e.code === 'KeyR') { if (winT > 2.5) again(); } } else if (e.code === 'Escape' || e.code === 'KeyP') pause(); else if (sim.state === 'dead') retry(); else if (e.code === 'KeyR') restart(); else if (e.code.startsWith('Shift') || e.code === 'KeyJ' || e.code === 'KeyK') wantDash(); else if (e.code === 'Space') hiB = 0.1; });
addEventListener('keyup', (e) => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (mode === 'play' && !bot && !q.has('manual') && sim.state !== 'dead') pause(); }); addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('mousedown', () => { if (mode !== 'play') return; if (!locked()) lock(); if (sim.state === 'dead') retry(); else wantDash(); });
// the camera is the player's: mouse or right stick. It only follows the path while nobody has touched it (keyboard-only play)
let pausedAt = 0, pitch = 0.2, free = false, moved = 0, sens = +(localStorage.bzSens || 1); const locked = () => document.pointerLockElement === canvas, lock = () => { if (!bot && !isTouch() && !q.has('manual')) canvas.requestPointerLock?.()?.catch?.(() => {}); }, unlock = () => { if (locked()) document.exitPointerLock(); };
function look(dx, dy) { if (sim.state === 'dead') deadYaw += dx; else yaw = ang(yaw + dx); pitch = clamp(pitch + dy, -0.35, 1.35); }
addEventListener('mousemove', (e) => { if (mode !== 'play') return; const x = clamp(e.movementX, -250, 250), y = clamp(e.movementY, -250, 250); if (!free && (moved += Math.abs(x) + Math.abs(y)) < 12) return; free = true; look(x * 0.0023 * sens, y * 0.0023 * sens); });
document.addEventListener('pointerlockchange', () => { if (!locked() && mode === 'play') pause(); });
let lookT = 0; const pad = new Touch(canvas, ui, { playing: () => mode === 'play', dead: () => sim.state === 'dead', dash: () => { if (mode === 'play') wantDash(); }, hop: () => { hiB = 0.1; }, look: (x, y) => { free = true; lookT = 1.4; look(x * sens, y * sens); }, retry: () => { if (deadT > 0.5) retry(); }, pause: () => { if (sim.state !== 'dead') pause(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden && !bot && !q.has('manual') && sim.state !== 'dead') pause(); });
const lead = () => { const F = level.plats, i = sim.foot, a = F[i], n = F[Math.min(F.length - 1, i + 1)], m = F[Math.min(F.length - 1, i + 2)]; return Math.atan2(n.bx * 0.7 + m.bx * 0.3 - a.bx, -(n.bz * 0.7 + m.bz * 0.3 - a.bz)); }; // heading: 0 looks down -z
let runs = 0, sp = [], freeze = 0, slow = 1, winT = 0, deadT = 0, titleT = 0, shake = 0, fovK = 0, zoneNow = 0, lastGate = false, padWas = false, recN = 0; const tape = new Recorder();
function begin() { mode = 'play'; pad.drop(); ui.cls('play'); ui.death(null); sim.reset(); tape.reset(); snap(); sp = []; lastGate = false; zoneNow = level.plats[sim.from].zone; recN = board.mine()?.n || 0; sound.level(0.42, 0.15); }
let howT = 0; function how() { mode = 'how'; howT = performance.now(); document.activeElement?.blur?.(); ui.cls('how'); ui.how(true); }
function learned() { if (performance.now() - howT < 450) return; localStorage.bzSeen = '1'; ui.how(false); start(); }
function start() { if (!localStorage.bzSeen && !practice && !q.has('manual')) return how(); document.activeElement?.blur?.(); lock(); sound.start(); sim.deaths = 0; begin(); if (!sim.from) ui.zone(0); post.uniforms.uWipe.value = 1; }
function retry() { if (deadT < 0.32) return; undie(); begin(); post.uniforms.uWipe.value = 1; }
function restart() { if (sim.ran && sim.max > sim.from) save(); undie(); begin(); post.uniforms.uWipe.value = 1; }
function again() { lock(); begin(); sim.deaths = 0; post.uniforms.uWipe.value = 1; }
function pause() { if (mode !== 'play') return; mode = 'pause'; pausedAt = performance.now(); unlock(); ui.rows(); ui.cls('pause'); ui.pause(true); sound.level(0.08); } function resume() { sound.c?.resume(); lock(); mode = 'play'; ui.cls(sim.state === 'dead' ? 'play dead' : 'play'); ui.pause(false); sound.level(0.42); }
function save() { if (practice) return { rec: false }; const r = board.submit({ n: sim.max, t: sim.split, sp }); share(); ui.rows(); return r; }
function share() { // the world board: at once when signed in, otherwise the best run waits for a sign-up
  const r = { n: sim.max, t: sim.split }; ui.world(''); if (!(r.n > 0) || !online.keep({ ...r, tries: board.mine()?.tries || 1, run: tape.text() })) return; const id = tape.id = {}; if (!online.on) return;
  if (!online.me) { const p = online.place(r); if (p && online.mail) ui.world(`That is place ${p} in the world. Sign up in the pause menu.`); return; } online.send().then((b) => { if (b?.rec && tape.id === id && b.me) ui.world(`Place ${b.me.place} in the world`); }); }
function undie() { if (scene.overrideMaterial) { scene.overrideMaterial = null; world.death(false); } deadT = 0; }
ui.on({ start, learned, resume, again, sens: (v) => { sens = v; localStorage.bzSens = v; }, mute: () => sound.toggle() }); ui.cls('title');
function readInput(dt) {
  inp.fx = Math.sin(yaw); inp.fz = -Math.cos(yaw); if (mode !== 'play') { inp.x = inp.z = 0; inp.hi = inp.dash = false; return; }
  if (bot) return; let x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), y = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), hi = !!keys.Space || pad.hi; x += pad.x; y += pad.y;
  const g = navigator.getGamepads?.()[0]; if (g) { const dz = (v) => (Math.abs(v) < 0.18 ? 0 : v); x += dz(g.axes[0]); y -= dz(g.axes[1]); hi ||= g.buttons[0]?.pressed; const d = g.buttons[2]?.pressed || g.buttons[1]?.pressed || g.buttons[7]?.pressed || g.buttons[5]?.pressed; if (d && !padWas) wantDash(); padWas = d; if (sim.state === 'dead' && (g.buttons[0]?.pressed || d)) retry(); }
  if (g) { const rx = g.axes[2] || 0, ry = g.axes[3] || 0; if (Math.hypot(rx, ry) > 0.2) { free = true; look(rx * Math.abs(rx) * 3 * dt, ry * Math.abs(ry) * 2 * dt); } }
  const L = Math.hypot(x, y); if (L > 1) { x /= L; y /= L; } inp.x = inp.fx * y - inp.fz * x; inp.z = inp.fz * y + inp.fx * x; inp.hi = hi || hiB > 0; inp.dash = dashB > 0;
}

// ---------------------------------------------------------------- events -> juice
const v3 = new THREE.Vector3(), w3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), LEAF = [0x7cc653, 0x4d9a42, 0xd8efb0], PETAL = [0xffb3c4, 0xffffff, 0xff8fa8];
function on(e) {
  const p = e.q, live = mode === 'play'; switch (e.type) {
    case 'land': { const i = p.i; views[i].hit(e.imp); hero.kick(Math.min(e.imp, 20) * 0.62); v3.set(p.x + e.dx, p.y + 0.05, p.z + e.dz); const z = p.zone, col = p.kind === 'panda' ? [0xfffaf0, 0x241c28] : p.kind === 'drum' ? [0xf6e6c4, 0xd3301f, 0xe9b23c] : p.kind === 'dry' ? [0xd8b070, 0xfff0cf] : z === 4 ? [0xffffff, 0xdcecff] : ZONE_BAM[z]; fx.burst(v3, e.center ? 10 : 6, col, 1.6 + e.imp * 0.16, { flat: true, r: 0.07 }); if (e.center && e.first) { fx.burst(v3, 10, PETAL, 5, { r: 0.075, g: 7, life: 1.3 }); } if (p.kind === 'drum') { shake = 0.3; }
      sound.land(p, e.first, e.center, e.imp); if (!live) break; if (e.first && i && i % 10 === 0) { sp.push(+sim.climb.toFixed(2)); const b = board.mine()?.sp?.[i / 10 - 1]; if (b && !practice) ui.split(sim.climb - b); } if (p.zone > zoneNow) { zoneNow = p.zone; ui.zone(p.zone); sound.zone(); } if (e.first && i === recN + 1 && recN > 3 && !practice) { fx.burst(v3, 40, [0xf2b83c, 0xffffff, 0xd3281c], 8, { r: 0.1 }); sound.pon(0, 0.8); } break; }
    case 'jump': hero.kick(-e.v * 0.3); if (e.auto) { fovK = 1; shake = Math.max(shake, 0.2); } sound.jump(e.hi, e.auto); break;
    case 'dash': { dashB = 0; sound.dash(); v3.set(sim.p.x + e.x * 1.2, sim.p.y + 1.15, sim.p.z + e.z * 1.2); fx.slash(v3, Math.atan2(e.x, e.z)); fovK = Math.max(fovK, 0.45); break; }
    case 'lantern': { v3.set(e.l.x, e.l.y, e.l.z); fx.burst(v3, 34, [0xffd23f, 0xff6a3a, 0xfff3d0], 8, { r: 0.09 }); fx.ring(v3, w3.set(sim.v.x, 0.2, sim.v.z).normalize(), 2.2, 0xfff3d0); sound.lantern(); freeze = 0.055; shake = 0.25; break; }
    case 'gate': { const g = gates[e.g.i]; g.y = e.y; for (let k = -4; k <= 4; k++) { v3.set(e.g.x + e.g.nz * k * 0.84, e.y, e.g.z - e.g.nx * k * 0.84); fx.burst(v3, 5, LEAF, 5, { r: 0.07 }); } sound.slice(6); freeze = 0.075; shake = 0.35; break; }
    case 'bonk': if (e.gate) lastGate = true; v3.set(sim.p.x, sim.p.y + 0.4, sim.p.z); fx.burst(v3, 8, LEAF, 3); sound.bonk(e.power); hero.kick(5); shake = Math.max(shake, 0.16); break;
    case 'crack': v3.set(p.x, p.y - 0.2, p.z); fx.burst(v3, 22, [0xd8b070, 0x9a6a38, 0xfff0cf], 4, { r: 0.1 }); sound.crack(); break;
    case 'fall': if (live) { sound.fall(); slow = 0.5; ui.hint(-1, 0); } break;
    case 'dead': die(e); break;
    case 'win': { winT = 0; mode = 'win'; unlock(); const old = board.mine(), r = save(); sound.bell(); world.bv = 1.5; fx.burst(v3.set(sim.p.x, sim.p.y + 1, sim.p.z), 60, [0xffffff, 0xdcecff, 0xf2b83c], 9, { r: 0.12 }); shake = 0.8; freeze = 0.1; setTimeout(() => { ui.win({ t: sim.climb, rec: r.rec, best: old?.t || sim.climb, deaths: sim.deaths }); ui.cls('win'); }, 1500); break; }
  }
}
function die(e) { // one frame of white, then everything is ink on paper
  deadT = 0; slow = 1; freeze = 0; const n = sim.max, a = level.plats[sim.foot], b = level.plats[Math.min(level.count - 1, sim.foot + 1)]; hero.pose = [0, 1, 2][runs++ % 3]; const live = mode === 'play'; if (!live) { sim.reset(); return; }
  const r = save(); sound.dead(); post.uniforms.uFlash.value = 1; shake = 0.5; for (const o of fx.rings) o.m.visible = false; for (const o of fx.arcs) o.m.visible = false; fx.clear?.(); v3.set(sim.p.x, sim.p.y + 0.6, sim.p.z); fx.burst(v3, 26, [0], 6, { r: 0.045, g: 12, life: 1.6 }); fx.jet(v3, UP, 16, 0, 8, 0.3, 0.035); scene.overrideMaterial = INK; world.death(true, w3.set(0, 0, -1), 0.3); ui.death({ n, t: sim.split, rec: r.rec, deaths: sim.deaths, gate: lastGate, kind: a.kind, next: b.kind, mv: !!(a.mv || b.mv), zone: a.zone }); ui.cls('play dead'); if (!practice) world.grave(sim.p.x + 0.55, sim.p.y + 0.12, sim.p.z - 0.35);
}

// ---------------------------------------------------------------- camera
const focus = new THREE.Vector3(), dir = new THREE.Vector3(), camL = new THREE.Vector3(); let camD = 8.4, deadYaw = 0, face0 = 0;
function snap() { yaw = lead(); focus.set(sim.p.x, sim.p.y + 0.6, sim.p.z); hero.yaw = face0 = Math.atan2(Math.sin(yaw), -Math.cos(yaw)); world.z = level.plats[sim.from].zone; camera.fov = 56; }
const wide = (f) => (camera.aspect > 1 ? f : Math.max(f, (2 * Math.atan(Math.tan(0.4) / camera.aspect) * 180) / Math.PI));
function cam(dt, p) {
  if (HH.freeze) { const f = HH.freeze; camera.position.set(f[0], f[1], f[2]); camera.lookAt(f[3], f[4], f[5]); camera.fov = f[6] || 45; camera.updateProjectionMatrix(); return; }
  shake = Math.max(0, shake - dt * 1.5); const sh = shake * shake * 1.3, jit = () => (Math.random() - 0.5) * sh;
  if (mode === 'title') { titleT += dt; const f = level.plats[0], n = level.plats[1], a = Math.atan2(n.bx - f.bx, -(n.bz - f.bz)) - 0.16 + Math.sin(titleT * 0.18) * 0.06, r = 7.2; camera.position.set(f.bx - Math.sin(a) * r + Math.cos(a) * 0.4, f.by + 1.5 + Math.sin(titleT * 0.25) * 0.12, f.bz + Math.cos(a) * r + Math.sin(a) * 0.4); camL.set(f.bx + Math.sin(a) * 4, f.by + (camera.aspect < 1 ? 4.9 : 1.75), f.bz - Math.cos(a) * 4); camera.lookAt(camL); camera.fov = camera.aspect < 1 ? 78 : 58; camera.updateProjectionMatrix(); focus.set(p.x, p.y, p.z); return; }
  if (sim.state === 'dead') { // low, close, the sun exactly behind him
    if (deadT < 0.02) { const m = level.plats[Math.min(level.count - 1, sim.foot + 1)], a = level.plats[sim.foot]; deadYaw = Math.atan2(m.bx - a.bx, -(m.bz - a.bz)) + 0.5; hero.yaw = Math.atan2(-Math.sin(deadYaw), Math.cos(deadYaw)) + (hero.pose === 0 ? 0.25 : hero.pose === 1 ? 1.45 : 0.1); } const r = 5.6 - 0.5 * (1 - Math.exp(-deadT * 0.8)), cx = p.x, cy = p.y + 0.72, cz = p.z; camera.position.set(cx - Math.sin(deadYaw) * r + jit(), cy + 0.12 + jit(), cz + Math.cos(deadYaw) * r + jit()); const tall = camera.aspect < 1; camera.lookAt(cx - Math.cos(deadYaw) * (tall ? 0 : 0.42), cy + (tall ? 1.15 : 0.45), cz - Math.sin(deadYaw) * (tall ? 0 : 0.42)); camera.fov = tall ? 72 : 46; camera.updateProjectionMatrix(); world.sky.material.uniforms.dd.value.set(cx - camera.position.x, cy + 0.95 - camera.position.y, cz - camera.position.z).normalize(); world.sky.material.uniforms.dr.value = 0.285; return; }
  if (lookT > 0 && !pad.l && (lookT -= dt) <= 0) free = false; if (!free && isTouch()) pitch = damp(pitch, 0.2, 2.6, dt); const win = mode === 'win', w = lead(); if (!free || win) yaw += ang(w - yaw) * (1 - Math.exp(-dt * (sim.state === 'contact' ? 4.5 : 2.6))); focus.x = damp(focus.x, p.x, 13, dt); focus.z = damp(focus.z, p.z, 13, dt); const base = level.plats[sim.foot].y; focus.y = damp(focus.y, (sim.state === 'fall' ? p.y : base * 0.45 + p.y * 0.55) + 0.95, sim.state === 'fall' ? 14 : 7, dt);
  let pt = pitch, d = 9.0, yw = yaw; if (win) { winT += dt; const k = Math.min(1, winT * 0.5); yw = yaw - 0.34 * k * k * (3 - 2 * k); pt = 0.07; d = 10.8; } camD = damp(camD, d, 4, dt); dir.set(-Math.sin(yw) * Math.cos(pt), Math.sin(pt), Math.cos(yw) * Math.cos(pt)); camL.copy(focus); camL.y += win ? 0.5 : 1.9 * Math.cos(pt); camera.position.copy(camL).addScaledVector(dir, camD); if (!win) camera.position.y = Math.max(camera.position.y, level.ground(camera.position.x, camera.position.z) + 2.7); camera.position.x += jit(); camera.position.y += jit(); camera.lookAt(camL);
  fovK = Math.max(0, fovK - dt * 1.6); camera.fov = damp(camera.fov, wide(58) + 13 * fovK * fovK + (sim.state === 'fall' ? 9 : 0) - (win ? 6 : 0), 9, dt); camera.updateProjectionMatrix();
}

// ---------------------------------------------------------------- loop
const pp = { ...sim.p }, tip = new THREE.Vector3(), vel = new THREE.Vector3(), lean = { x: 0, z: 0 }; let acc = 0, last = performance.now(), T = 0;
const HH = (window.HH = { sim, level, views, hero, camera, scene, renderer, ui, step, start, online, tape, world, fx, bot, sound, board, inp, focus, get mode() { return mode; }, get yaw() { return yaw; }, get pitch() { return pitch; }, look(a, b) { free = true; look(a, b); }, pad, fps: 0, die: () => { sim.p.y = 0; } });
const near = (o) => { if (HH.freeze || o.to > sim.foot) return false; const x = o.x - camera.position.x, z = o.z - camera.position.z; return Math.abs(x * Math.sin(yaw) - z * Math.cos(yaw)) < 4.6 && x * x + z * z < 90; }; // props between the lens and the hero
const platUnder = (p) => { for (let i = Math.max(0, sim.foot - 1); i < Math.min(level.count, sim.foot + 3); i++) { const q = level.plats[i]; if (!q.broken && q.kind !== 'panda' && q.kind !== 'bell' && p.y > q.y - 0.1 && Math.hypot(p.x - q.x, p.z - q.z) < q.r) return q; } return null; };
function step(dt) {
  uFocus.value.set(focus.x, focus.y + 0.4, focus.z);
  const real = dt; T += dt; shared.uTime.value = T; if (mode === 'pause') dt = 0; if (freeze > 0) { freeze -= dt; dt = 0; } slow = damp(slow, 1, 3.2, dt); const gdt = dt * (sim.state === 'fall' ? slow : 1); dashB -= dt; hiB -= dt; readInput(real); if (mode === 'play') round(inp);
  if (dt > 0) { acc = Math.min(acc + gdt, 0.1); while (acc >= DT) { acc -= DT; Object.assign(pp, sim.p); if (bot && mode === 'play') Object.assign(inp, bot.update(DT)); if (mode === 'play' && !practice && sim.state !== 'dead') tape.push(inp); sim.step(DT, inp); if (inp.dash && sim.d) inp.dash = false; if (sim.events.length) { const E = sim.events.splice(0); for (const e of E) on(e); } if (Math.hypot(pp.x - sim.p.x, pp.y - sim.p.y, pp.z - sim.p.z) > 2) Object.assign(pp, sim.p); } }
  const a = acc / DT; tip.set(pp.x + (sim.p.x - pp.x) * a, pp.y + (sim.p.y - pp.y) * a, pp.z + (sim.p.z - pp.z) * a); vel.set(sim.v.x, sim.v.y, sim.v.z); const c = sim.c, comp = c ? 0.3 * Math.sin(Math.min(1, c.t / (c.q.auto ? 0.15 : 0.1)) * Math.PI) ** 0.7 : 0; if (c) tip.y = views[c.q.i].g.position.y - (c.q.kind === 'bam' || c.q.kind === 'dry' ? 0.05 : c.q.kind === 'panda' ? Math.max(0, views[c.q.i].sq || 0) * 1.5 : 0);
  if (dt > 0) { lean.x = damp(lean.x, clamp(sim.v.x * 0.035 + inp.x * 0.12, -0.42, 0.42), 12, dt); lean.z = damp(lean.z, clamp(sim.v.z * 0.035 + inp.z * 0.12, -0.42, 0.42), 12, dt); }
  if (sim.d) face0 = Math.atan2(sim.d.x, sim.d.z); else if (Math.hypot(inp.x, inp.z) > 0.2) { const m = ang(Math.atan2(inp.x, inp.z) - face0); if (Math.abs(m) < 2.4) face0 += m * (1 - Math.exp(-dt * 9)); } // he looks where he goes, not where the camera looks; braking does not spin him
  if (mode === 'win') face0 = Math.atan2(camera.position.x - tip.x, camera.position.z - tip.z); if (mode === 'title') face0 = Math.atan2(camera.position.x - tip.x, camera.position.z - tip.z) - 0.5;
  const heroDt = sim.state === 'dead' ? real : gdt; if (sim.state === 'dead') deadT += real; hero.update(heroDt, { tip, lean, v: vel, comp, yaw: face0, front: mode === 'title' || mode === 'win' || sim.state === 'dead', st: sim.state === 'dead' ? deadT : sim.st, mode: sim.state === 'win' ? 'win' : sim.state === 'dead' ? 'dead' : sim.state === 'fall' ? 'fall' : sim.d ? 'dash' : 'ride' });
  if (sim.state === 'win' && dt) { tip.y -= 0; }
  for (const v of views) { const d2 = (v.p.bx - focus.x) ** 2 + (v.p.bz - focus.z) ** 2; v.g.visible = d2 < 105 * 105 && !v.gone && sim.state !== 'dead'; if (d2 < 60 * 60 || v.p.broken || v.bt) v.update(dt, T); } for (const g of gates) { g.update(dt); g.root.visible = sim.state !== 'dead' && !(g.g.cut && near(g.g)); } for (const l of lans) { l.update(dt, T); l.g.visible = sim.state !== 'dead' && !near(l.l); }
  const under = mode === 'play' && sim.state === 'air' ? platUnder(tip) : null; fx.blob.visible = !!under; if (under) fx.blob.position.set(tip.x, under.y + 0.035, tip.z);
  if (mode === 'play') { ui.update(sim); if (sim.state === 'air' || sim.state === 'contact') ui.hint(sim.foot, Math.max(recN, 0)); } sound.update(dt, sim, mode);
  const U = post.uniforms; U.uSpeed.value = damp(U.uSpeed.value, sim.d ? 1 : sim.state === 'fall' ? 0.5 : sim.v.y > 14.3 && mode === 'play' ? 0.6 : 0, sim.d ? 40 : 8, dt); U.uFlash.value = Math.max(0, U.uFlash.value - real * 9); U.uWipe.value = Math.max(0, U.uWipe.value - real * 3.6); U.uDeath.value = sim.state === 'dead' ? 1 : 0; U.uT.value = T;
  cam(real, tip); fx.update(sim.state === 'dead' ? real * 0.45 : dt, T, camera); world.update(T, dt, focus, camera, level.plats[sim.foot].zone + clamp((sim.foot - level.plats[sim.foot].zone * 22 - 14) / 8, 0, 1) * (level.plats[sim.foot].zone < 4 ? 0.85 : 0), sim.state === 'dead'); composer.render();
}
function loop(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; HH.fps = HH.fps * 0.95 + (1 / Math.max(dt, 1e-3)) * 0.05; if (!q.has('manual')) { step(dt); adapt(dt); } requestAnimationFrame(loop); }
let slowT = 0, pr = renderer.getPixelRatio(); function adapt(dt) { slowT = dt > 1 / 42 ? slowT + dt : Math.max(0, slowT - dt * 0.5); if (slowT > 1.5 && pr > 0.75) { slowT = 0; pr = Math.max(0.75, pr * 0.8); renderer.setPixelRatio(pr); resize(); } } // weak GPU: fewer pixels, same speed
yaw = lead(); snap(); requestAnimationFrame(loop); HH.ready = true; online.load();
