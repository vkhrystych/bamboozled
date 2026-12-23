// Replaces all sound of a video with the game's music played in one go, ending on a drum hit: node tools/music.mjs in.mp4 out.mp4 [zone 0-4]
import { chromium } from 'playwright-core'; import { createServer } from 'vite'; import { writeFileSync } from 'fs'; import { execFileSync } from 'child_process';
const [src, out, zone = '2'] = process.argv.slice(2), len = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src]).toString();
const srv = await createServer({ server: { port: 5249, strictPort: true, hmr: false }, logLevel: 'error' }); await srv.listen(); const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] }), p = await b.newPage(); p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await p.goto('http://localhost:5249/?manual'); await p.waitForFunction(() => window.HH?.ready, null, { timeout: 60000 });
const { pcm, bars } = await p.evaluate(async ([len, z]) => {
  let at = 0, ac; window.AudioContext = class extends OfflineAudioContext { constructor() { super(2, Math.ceil(48000 * len), 48000); ac = this; } get currentTime() { return at; } resume() { return Promise.resolve(); } };
  const { Sound } = await import('/src/audio.js'), s = new Sound(); s.master.gain.value = 0.5; s.on = true; s.z = z; s.mus.gain.value = 0.7; s.next = 0.02; const bar = 60 / (118 + z * 7) * 4, bars = Math.floor((len - 1.6) / bar);
  while (s.bar < bars * 16) { at = Math.max(0, s.next - 0.199); s.play(); } // one sixteenth at a time, no cuts
  const t = s.next - at; s.taiko(0.9, t, s.mus); s.taiko(0.5, t, s.mus, 0.7); for (const m of [38, 50, 62, 69]) s.koto(m, 0.5, t, s.mus);
  const r = await ac.startRendering(), n = r.length, L = r.getChannelData(0), R = r.getChannelData(1), o = new Int16Array(n * 2); let mx = 0; for (let i = 0; i < n; i++) mx = Math.max(mx, Math.abs(L[i]), Math.abs(R[i])); for (let i = 0; i < n; i++) { o[i * 2] = L[i] / mx * 29000; o[i * 2 + 1] = R[i] / mx * 29000; } const u = new Uint8Array(o.buffer); let q = ''; for (let i = 0; i < u.length; i += 32768) q += String.fromCharCode(...u.subarray(i, i + 32768)); return { pcm: btoa(q), bars };
}, [len, +zone]);
await b.close(); await srv.close(); writeFileSync('film/music.pcm', Buffer.from(pcm, 'base64')); console.log(len, 's', bars, 'bars');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', 'film/music.pcm', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', `loudnorm=I=-15:TP=-2:LRA=11,aresample=48000,alimiter=limit=0.75:level=false:attack=1,afade=t=out:st=${(len - 0.5).toFixed(2)}:d=0.5`, '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', out], { stdio: 'inherit' }); process.exit(0);
