// The gameplay video for X, rendered frame by frame with the game's own sound: node tools/film.mjs plan | shoot | sheet
// Every attempt is a seeded human-like bot playing by the normal rules (clock, records and helmets are real); the camera is the game's own.
// Sound and picture share one virtual clock, so cuts land on the beat and nothing stutters. Output: film/bamboozled.mp4
import { chromium } from 'playwright-core'; import { createServer } from 'vite'; import { mkdirSync, writeFileSync, readdirSync, rmSync } from 'fs'; import { execFileSync } from 'child_process';
const FPS = 60, WORKERS = 5, OUT = 'film', mode = process.argv[2] || 'plan';
// hands, seed, windows [from pole, to pole] (null = until he dies), seconds on the death screen
const FILM = [
  { h: 'newbie', seed: 30, w: [[0, null]], dead: 2.1 },
  { h: 'player', seed: 227, w: [[0, 1], [8, 11], [16, null]], dead: 1.9 },
  { h: 'master', seed: 1511, w: [[0, 1], [20, 23], [43, 45], [65, 68], [70, 72], [87, 89], [91, 93], [102, null]], dead: 3.4, haiku: 'I could see the bell' },
];
const inPage = async ([FILM, FPS, from, to]) => {
  const { Bot, HANDS } = await import('/src/core/bot.js'), { rng } = await import('/src/core/level.js'), H = window.HH, sim = H.sim, snd = H.sound, R = H.renderer, draw = R.render.bind(R), none = () => {}, dt = 1 / FPS;
  await document.fonts.load('40px "Yuji Boku"', 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,!?\'’-死竹林風枯赤日終雪馬'); await document.fonts.load('40px "Potta One"', 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789:.,+−');
  let bot = null, clock = 0, ticks = 0, want = ''; const hk = H.ui.haiku.bind(H.ui); H.ui.haiku = (o) => { let s; do s = hk(o); while (!s.includes(want)); return s; }; const orig = sim.step.bind(sim); sim.step = (d, inp) => { if (bot && H.mode === 'play') Object.assign(inp, bot.update(d)); orig(d, inp); };
  const seen = new Map(), css = () => { for (const a of document.getAnimations()) { if (!seen.has(a)) { a.pause(); seen.set(a, clock); } a.currentTime = (clock - seen.get(a)) * 1000; } };
  const tick = (vis) => { R.render = vis ? draw : none; __seed(ticks++); H.step(dt); clock += dt; css(); };
  const cut = () => { const s16 = 60 / (118 + snd.z * 7) / 4, b = snd.next + ((4 - (snd.bar % 4)) % 4) * s16; for (let k = 0; k < 5; k++) if (Math.abs(b - k * s16 * 4 - __at) <= dt / 2) return true; return false; };
  const log = []; let f = 0;
  function* film() {
    for (const [n, a] of FILM.entries()) {
      bot = null; want = a.haiku || ''; if (n) dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' })); else H.start(); bot = new Bot(sim, rng(a.seed), HANDS[a.h]);
      for (const [i, [p0, p1]] of a.w.entries()) {
        snd.on = false; let g = 0; while (sim.foot < p0 && g++ < 9000) { tick(false); if (sim.state === 'dead') throw new Error(`attempt ${n} died at ${sim.foot} before ${p0}`); }
        if (!n && !i) for (let k = 0; k < 19; k++) tick(false); // the ink wipe is almost over on the first frame
        snd.on = true; const f0 = f; while (sim.state !== 'dead') { yield; if (p1 !== null && sim.foot >= p1 && sim.state === 'air' && cut()) break; } log.push([n, p0, sim.foot, +(f0 / FPS).toFixed(2), +((f - f0) / FPS).toFixed(2), sim.state, snd.wind && +snd.z]);
      }
      for (let k = 0; k < a.dead * FPS; k++) yield; log.push([n, 'dead', document.querySelector('#death .dl').innerText.replace(/\n+/g, ' / ')]);
    }
  }
  const it = film(); let done = false; window.nextFrame = () => { if (it.next().done) { done = true; return false; } const vis = f >= from && f < to; __at = f / FPS; tick(vis); f++; return true; };
  while (f < from && nextFrame()); if (to === 0) { while (nextFrame()); } return { f, log };
};
const srv = await createServer({ server: { port: 5249, strictPort: true, hmr: false }, logLevel: 'error' }); await srv.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = async (from, to, scale = 2) => { const c = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: scale }), p = await c.newPage(); p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await p.addInitScript(() => { let a = 20261223; Math.random = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; window.__at = 0; window.__seed = (n) => { a = Math.imul(n + 1, 0x9e3779b1); };
    window.AudioContext = class extends OfflineAudioContext { constructor() { super(2, 48000 * 80, 48000); window.__ac = this; } get currentTime() { return window.__at; } resume() { return Promise.resolve(); } }; });
  await p.goto('http://localhost:5249/?manual'); await p.waitForFunction(() => window.HH?.ready, null, { timeout: 60000 }); return [p, await p.evaluate(inPage, [FILM, FPS, from, to])]; };
mkdirSync(OUT, { recursive: true }); const t0 = Date.now();
const [ap, info] = await page(0, 0, 1); console.log(info.log.map((l) => l.join('  ')).join('\n')); console.log('length', (info.f / FPS).toFixed(2), 's', info.f, 'frames'); const len = info.f / FPS;
const wav = await ap.evaluate(async (len) => { const r = await OfflineAudioContext.prototype.startRendering.call(__ac), n = Math.round(len * 48000), L = r.getChannelData(0), R = r.getChannelData(1), o = new Int16Array(n * 2); for (let i = 0; i < n; i++) { o[i * 2] = Math.max(-1, Math.min(1, L[i] * 0.6)) * 32767; o[i * 2 + 1] = Math.max(-1, Math.min(1, R[i] * 0.6)) * 32767; } const u = new Uint8Array(o.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }, len);
writeFileSync(`${OUT}/sound.pcm`, Buffer.from(wav, 'base64')); console.log('sound done', ((Date.now() - t0) / 1000).toFixed(0), 's');
if (mode !== 'plan') { const sheet = mode !== 'shoot', S0 = +(process.argv[3] || 0) * FPS, S1 = +(process.argv[4] || 999) * FPS, every = +(process.argv[5] || 45); const dir = `${OUT}/${mode}`; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true }); const N = Math.min(info.f, S1) - S0, W = sheet ? 4 : WORKERS;
  await Promise.all(Array.from({ length: W }, async (_, w) => { const a = Math.round(S0 + N * w / W), z = Math.round(S0 + N * (w + 1) / W), [p] = await page(a, z, sheet ? 0.5 : 2), cdp = await p.context().newCDPSession(p);
    for (let i = a; i < z; i++) { await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => { nextFrame(); requestAnimationFrame(r); }))); if (sheet && i % every) continue; const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 95, optimizeForSpeed: true }); writeFileSync(`${dir}/${String(i).padStart(5, '0')}.jpg`, Buffer.from(data, 'base64')); } }));
  console.log('frames', readdirSync(dir).length, ((Date.now() - t0) / 1000).toFixed(0), 's');
  if (!sheet) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', `${FPS}`, '-i', `${dir}/%05d.jpg`, '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', `${OUT}/sound.pcm`, '-vf', 'scale=1920:1080:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p', '-af', `loudnorm=I=-15:TP=-3:LRA=11,aresample=48000,alimiter=limit=0.7:level=false:attack=1,afade=t=out:st=${(len - 0.6).toFixed(2)}:d=0.6`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-maxrate', '16M', '-bufsize', '32M', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-movflags', '+faststart', '-shortest', `${OUT}/bamboozled.mp4`], { stdio: 'inherit' }); }
await b.close(); await srv.close(); process.exit(0);
