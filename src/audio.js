// Everything is synthesised: squishes, boings, a bark, and supermarket muzak.
const mtof = (m) => 440 * 2 ** ((m - 69) / 12), rnd = (a, b) => a + Math.random() * (b - a);
const HARD = { table: 1, dish: 1, toaster: 1, soda: 1, cookie: 1 }, WET = { jelly: 1, pancake: 1, egg: 1, burger: 1, scoop: 1, cupcake: 1, cake: 1, donut: 1, mallow: 1 };
export class Sound {
  constructor() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const c = (this.c = new AC()); this.muted = localStorage.hhMute === '1';
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.8; const cp = c.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 5; this.master.connect(cp).connect(c.destination);
    this.sfx = c.createGain(); this.sfx.gain.value = 0.9; this.sfx.connect(this.master); this.mus = c.createGain(); this.mus.gain.value = 0; this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 5200; this.mus.connect(this.lp).connect(this.master);
    const n = (this.nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const L = c.sampleRate * 1.3, ir = c.createBuffer(2, L, c.sampleRate); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < L; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / L) ** 3.2; } this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.16; this.rev.connect(rg).connect(this.master); this.sfx.connect(this.rev);
    this.wind = this.loop(500, 0.6); this.creak = null; this.bar = 0; this.next = 0;
  }
  start() { if (!this.c) return; this.c.resume(); if (!this.on) { this.on = true; this.next = this.c.currentTime + 0.15; this.mus.gain.setTargetAtTime(0.3, this.c.currentTime, 0.5); } }
  toggle() { if (!this.c) return true; this.muted = !this.muted; localStorage.hhMute = this.muted ? '1' : '0'; this.master.gain.setTargetAtTime(this.muted ? 0 : 0.8, this.c.currentTime, 0.03); return this.muted; }
  duck(on) { if (this.c) this.mus.gain.setTargetAtTime(on ? 0.1 : 0.3, this.c.currentTime, 0.2); }
  loop(f, q) { const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(this.sfx); s.start(); return { b, g }; }
  tone(f0, f1, dur, vol, type = 'sine', t = 0, o = {}) { if (!this.c || !this.on) return; const c = this.c, T = c.currentTime + t, s = c.createOscillator(), g = c.createGain(); s.type = type; s.frequency.setValueAtTime(Math.max(20, f0), T); s.frequency.exponentialRampToValueAtTime(Math.max(20, f1), T + dur * (o.bend || 1)); if (o.vib) { const l = c.createOscillator(), a = c.createGain(); l.frequency.value = o.vib; a.gain.setValueAtTime(o.vd || 30, T); a.gain.linearRampToValueAtTime(0, T + dur); l.connect(a).connect(s.frequency); l.start(T); l.stop(T + dur); } g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(vol, T + (o.at || 0.005)); g.gain.exponentialRampToValueAtTime(0.0008, T + dur); s.connect(g).connect(o.to || this.sfx); s.start(T); s.stop(T + dur + 0.02); }
  noise(f0, f1, dur, vol, type = 'bandpass', q = 1, t = 0, o = {}) { if (!this.c || !this.on) return; const c = this.c, T = c.currentTime + t, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, T); b.frequency.exponentialRampToValueAtTime(f1, T + dur); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(vol, T + (o.at || 0.004)); g.gain.exponentialRampToValueAtTime(0.0008, T + dur); s.connect(b).connect(g).connect(o.to || this.sfx); s.start(T, Math.random()); s.stop(T + dur + 0.02); }
  land(k, pw) { const v = Math.min(1, 0.25 + pw / 20); if (HARD[k]) { this.noise(1800, 500, 0.06, 0.35 * v, 'bandpass', 1.5); this.tone(k === 'dish' ? 1900 : k === 'soda' ? 620 : 260, k === 'dish' ? 1850 : 150, k === 'dish' ? 0.3 : 0.1, 0.22 * v, 'triangle'); } else { this.tone(190, 62, 0.13, 0.5 * v, 'sine'); this.noise(WET[k] ? 900 : 1500, WET[k] ? 260 : 700, WET[k] ? 0.17 : 0.09, 0.42 * v, 'bandpass', WET[k] ? 4 : 1.2); if (WET[k]) this.noise(420, 1300, 0.09, 0.2 * v, 'bandpass', 7, 0.05); } }
  launch(k, pw, auto) { const b = k === 'jelly' ? 0.62 : k === 'mallow' ? 0.75 : 1, p = pw / 14; this.tone(150 * b, (330 + 330 * p) * b, 0.2 + 0.16 * p, 0.27, 'triangle', 0, { vib: 26, vd: 45 * p, bend: 0.6 }); this.tone(300 * b, (660 + 600 * p) * b, 0.13 + 0.1 * p, 0.09, 'sine', 0, { vib: 26, vd: 80 * p }); if (WET[k]) this.noise(500, 2100, 0.1, 0.22, 'bandpass', 5); if (auto) this.noise(400, 2600, 0.5, 0.3, 'bandpass', 1.2, 0, { at: 0.05 }); if (k === 'jelly') for (let i = 0; i < 6; i++) this.tone(95 + i * 4, 130, 0.09, 0.2 * (1 - i / 6), 'sine', 0.06 + i * 0.085); }
  ding() { for (const [f, v] of [[2093, 0.22], [4190, 0.1], [6270, 0.04]]) this.tone(f, f, 1.1, v, 'sine'); }
  bark(p = 1) { this.tone(330 * p, 620 * p, 0.05, 0.3, 'sawtooth', 0); this.tone(640 * p, 250 * p, 0.13, 0.34, 'sawtooth', 0.045); this.noise(1200 * p, 700, 0.15, 0.4, 'bandpass', 2.2, 0.01); }
  fizz(d) { this.noise(5200, 7600, d, 0.24, 'highpass', 0.5, 0, { at: 0.08 }); }
  squirt() { this.noise(700, 2600, 0.24, 0.3, 'bandpass', 8); this.tone(240, 110, 0.2, 0.12, 'sawtooth'); }
  bonk(k) { this.tone(HARD[k] ? 720 : 330, HARD[k] ? 380 : 170, 0.12, 0.36, 'triangle'); this.tone(HARD[k] ? 1460 : 660, 500, 0.07, 0.12, 'square'); }
  crack() { for (let i = 0; i < 8; i++) this.noise(rnd(1500, 4500), 900, 0.04, 0.3, 'bandpass', 2, i * 0.022); }
  fall() { this.tone(1500, 190, 2.4, 0.13, 'sine', 0, { vib: 6, vd: 40, at: 0.05 }); }
  grunt() { this.tone(rnd(150, 180), 88, 0.16, 0.3, 'sawtooth'); this.noise(600, 380, 0.13, 0.2, 'bandpass', 4); }
  splat() { this.noise(1500, 180, 0.3, 0.8, 'lowpass', 1); this.tone(130, 38, 0.32, 0.85, 'sine'); this.noise(700, 1800, 0.22, 0.4, 'bandpass', 6, 0.05); if (this.c) { const g = this.mus.gain, t = this.c.currentTime; g.setTargetAtTime(0.03, t, 0.03); g.setTargetAtTime(0.3, t + 1.7, 0.5); } }
  pop() { this.tone(180, 900, 0.13, 0.35, 'sine'); }
  scribble() { for (let i = 0; i < 9; i++) this.noise(rnd(2600, 4200), rnd(2600, 4200), 0.055, 0.075, 'bandpass', 2.5, i * 0.085 + rnd(0, 0.03)); }
  stamp() { this.tone(120, 42, 0.16, 0.9, 'sine'); this.noise(900, 260, 0.07, 0.7, 'lowpass', 1); }
  zone() { [60, 64, 67, 71, 72].forEach((m, i) => { this.tone(mtof(m + 12), mtof(m + 12), 0.5, 0.11, 'triangle', i * 0.075); }); }
  win() { [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => { this.tone(mtof(m), mtof(m), 0.9, 0.15, 'triangle', i * 0.09); this.tone(mtof(m + 12), mtof(m + 12), 0.6, 0.05, 'square', i * 0.09); }); setTimeout(() => { this.tone(196, 185, 0.4, 0.2, 'sawtooth'); this.tone(185, 130, 0.9, 0.2, 'sawtooth', 0.42); }, 1400); }
  update(dt, sim, mode) {
    if (!this.c || !this.on) return; const t = this.c.currentTime, sp = sim.v.length(), k = mode === 'play' ? Math.min(1, Math.max(0, (sp - 9) / 26)) : 0; this.wind.g.gain.setTargetAtTime(k * 0.55, t, 0.08); this.wind.b.frequency.setTargetAtTime(350 + sp * 38, t, 0.1);
    const ch = sim.c && mode === 'play' ? sim.c.charge : 0; if (ch > 0.05 && (this.tick = (this.tick || 0) - dt) < 0) { this.tick = 0.055; this.tone(140 + ch * 270, 160 + ch * 300, 0.045, 0.07 + ch * 0.05, 'square'); }
    this.lp.frequency.setTargetAtTime(sim.state === 'tumble' ? 700 : 5200, t, 0.1); if (mode !== 'pause') this.muzak();
  }
  // bossa nova for people waiting in line at the deli
  muzak() {
    const c = this.c, BPM = 126, s8 = 30 / BPM; if (this.next < c.currentTime - 1) this.next = c.currentTime + 0.05; const to = this.mus;
    const CH = [[48, [64, 67, 71, 74]], [45, [64, 67, 72, 76]], [50, [65, 69, 72, 76]], [43, [65, 69, 71, 76]], [52, [62, 67, 71, 74]], [45, [61, 67, 70, 76]], [50, [65, 69, 72, 77]], [43, [65, 68, 71, 75]]];
    const MEL = ['4.7.b.9.7.4.', '..4.7.9...7.', '5.9.c.b.9.5.', '..b.9.7...5.', '4.7.b.e.b.7.', '..9.a.9...7.', '9.c.e.c.9.5.', '7...b...7...'];
    while (this.next < c.currentTime + 0.25) {
      const i = this.bar, st = i % 8, b = Math.floor(i / 8) % 8, [root, ch] = CH[b], t = this.next - c.currentTime + (st % 2 ? s8 * 0.08 : 0); this.next += s8; this.bar++;
      if (st === 0 || st === 3 || st === 4 || st === 7) this.tone(mtof(st === 3 || st === 4 ? root - 5 + (st === 3 ? 12 : 0) : root), mtof(st === 3 ? root + 7 : st === 4 ? root + 7 : root), s8 * (st % 4 ? 1 : 2.4), 0.34, 'triangle', t, { to });
      if ([0, 3, 6].includes(st) || (b % 2 && st === 5)) ch.forEach((m, j) => this.tone(mtof(m), mtof(m), s8 * 1.9, 0.062, 'triangle', t + j * 0.006, { to, at: 0.012 }));
      this.noise(8000, 8000, 0.045, st % 2 ? 0.05 : 0.09, 'highpass', 0.7, t, { to }); if ([0, 3, 6].includes(st) || (b % 2 && st === 2)) this.noise(2300, 2300, 0.03, 0.16, 'bandpass', 9, t, { to });
      const ph = MEL[b], q = Math.floor(st * 1.5), ck = ph[q]; if (ck && ck !== '.' && Math.floor(i / 64) % 4 !== 3) { const m = 72 + parseInt(ck, 16); this.tone(mtof(m), mtof(m), s8 * 2.6, 0.12, 'sine', t, { to, vib: 5.5, vd: 7, at: 0.02 }); this.tone(mtof(m + 12), mtof(m + 12), s8 * 1.1, 0.03, 'sine', t, { to }); }
    }
  }
}
