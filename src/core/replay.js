// A run as the list of what the player pressed, one entry per physics step. The same steps give the same run, so the
// server of the online leaderboard (vkhrystych.dev) plays it again and believes its own numbers, not the browser's.
// Plain JS, no three.js and no DOM: this file, sim.js and level.js run there unchanged.
import { buildLevel } from './level.js'; import { Sim } from './sim.js';
export const REV = 1;             // +1 when the course or the physics change: old recordings do not fit the new ones (and the online board needs a fresh start)
export const DT = 1 / 120, MAX_STEPS = 120 * 600; // ten minutes, about six times a perfect run
const q8 = (v) => Math.max(-127, Math.min(127, Math.round(v * 127)));
// the game itself steers with these rounded values (0.8% steps), so the recording is exact
export const round = (i) => { i.x = q8(i.x) / 127; i.z = q8(i.z) / 127; i.fx = q8(i.fx) / 127; i.fz = q8(i.fz) / 127; };

// bytes: how many steps (varint), flags (1 big hop, 2 dash), x, z, and with a dash also where the camera looks
export class Recorder {
  constructor() { this.reset(); }
  reset() { this.b = []; this.k = ''; this.c = 0; this.n = 0; }
  push(i) { if (++this.n > MAX_STEPS) return; const x = q8(i.x), z = q8(i.z), fx = i.dash ? q8(i.fx) : 0, fz = i.dash ? q8(i.fz) : 0, f = (i.hi ? 1 : 0) | (i.dash ? 2 : 0), k = `${f},${x},${z},${fx},${fz}`; if (k === this.k) { this.c++; return; } this.flush(); this.k = k; this.v = [f, x, z, fx, fz]; this.c = 1; }
  flush() { if (!this.c) return; let c = this.c; while (c > 127) { this.b.push((c & 127) | 128); c >>>= 7; } this.b.push(c); const [f, x, z, fx, fz] = this.v; this.b.push(f, x & 255, z & 255); if (f & 2) this.b.push(fx & 255, fz & 255); this.c = 0; this.k = ''; }
  text() { if (this.n > MAX_STEPS) return null; this.flush(); let s = ''; for (let i = 0; i < this.b.length; i += 8192) s += String.fromCharCode(...this.b.slice(i, i + 8192)); return btoa(s); }
}

/** plays a recording from the first pole: { n: poles, t: seconds, win }. Throws on a broken one. */
export function replay(text) {
  const s = atob(text), sim = new Sim(buildLevel()), inp = { x: 0, z: 0, hi: false, dash: false, fx: 0, fz: 0 }; sim.events = { push() {} }; let at = 0, steps = 0;
  const byte = () => { if (at >= s.length) throw new Error('cut short'); return s.charCodeAt(at++); }, axis = () => { const v = byte(); return Math.max(-127, v > 127 ? v - 256 : v) / 127; };
  while (at < s.length && sim.state !== 'dead' && sim.state !== 'win') {
    let c = 0, sh = 0, b; do { b = byte(); c |= (b & 127) << sh; sh += 7; } while (b & 128 && sh < 21); if ((steps += c) > MAX_STEPS) throw new Error('too long'); const f = byte(); inp.hi = !!(f & 1); inp.dash = !!(f & 2); inp.x = axis(); inp.z = axis(); inp.fx = inp.dash ? axis() : 0; inp.fz = inp.dash ? axis() : 0;
    const l = Math.hypot(inp.x, inp.z); if (l > 1.02) throw new Error('faster than legs'); // a corner of the rounded unit circle is a hair over 1
    while (c-- > 0 && sim.state !== 'dead' && sim.state !== 'win') sim.step(DT, inp);
  }
  return { n: sim.max, t: sim.split, win: sim.state === 'win' };
}
