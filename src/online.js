// The world leaderboard. It works only where its server is, at vkhrystych.dev/ideas/<slug>/; anywhere else (your own copy,
// npm run dev) `online.on` stays false, nothing is requested and the game keeps the board of this browser (board.js).
// While the server cannot send codes and nobody is on it, the local board stays too. The best recorded run waits in localStorage until it is accepted, so signing up later or a lost connection costs nothing.
import { REV } from './core/replay.js';
const slug = location.pathname.match(/^\/ideas\/([\w-]+)\//)?.[1], better = (a, b) => !b || a.n > b.n || (a.n === b.n && a.t < b.t - 1e-6);
const read = () => { try { const r = JSON.parse(localStorage.bzRun || 'null'); return r?.rev === REV ? r : null; } catch { return null; } };
const call = async (path, body) => { let r; try { r = await fetch('/api/' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' }); } catch { return { error: 'offline' }; } try { return await r.json(); } catch { return { error: 'offline' }; } };
export const online = {
  on: false, mail: false, top: [], players: 0, me: null, change: () => {},
  take(b) { if (!b.top) return; Object.assign(this, { on: b.mail || b.players > 0, mail: b.mail, top: b.top, players: b.players, me: b.me }); this.change(); },
  async load() { if (!slug) return; const b = await call('board/' + slug); if (b.top) { this.take(b); await this.send(); } },
  waiting() { const r = read(); return r && better(r, this.me?.n ? this.me : null) ? r : null; }, // a run the board does not have yet
  /** keeps a finished run if it is the best recorded one: { n, t, tries, run }. True when it could go on the board */
  keep(r) { if (!slug || !r.run || !(r.n > 0)) return false; if (this.me && !better(r, this.me.n ? this.me : null)) return false; if (!better(r, read())) return false; try { localStorage.bzRun = JSON.stringify({ ...r, rev: REV }); } catch { return false; } return true; },
  async send() { // signed in and something is waiting: the server plays it again
    if (!this.me || this.busy) return null; const r = this.waiting(); if (!r) return null; this.busy = true; const b = await call('run/' + slug, { rev: REV, run: r.run, tries: r.tries }); this.busy = false;
    if (b.error === 'signed_out') { this.me = null; this.change(); } if (b.error && !['bad_run', 'old_game'].includes(b.error)) return null; if (read()?.run === r.run) delete localStorage.bzRun; if (b.error) return null; this.take(b); const more = read(); if (more) await this.send(); return b;
  },
  /** the place a run would take, while it is among the ones we know */
  place(r) { const i = this.top.findIndex((e) => better(r, e)); return i >= 0 ? i + 1 : this.top.length === this.players ? this.players + 1 : 0; },
  code: (email) => call('code', { email, game: slug }),
  async verify(email, code, name) { const r = await call('verify', { email, code, name, game: slug }); if (!r.error) await this.load(); return r; },
  async rename(name) { const r = await call('name', { name }); if (!r.error) { this.me.name = r.name; await this.load(); } return r; },
  async leave() { await call('leave', {}); this.me = null; await this.load(); },
};
export const WHY = { // what went wrong, in words
  offline: 'No connection. Try again.', bad_email: 'This does not look like an email.', just_sent: 'A code is already on its way. Wait half a minute.', too_many: 'Too many codes. Try again in an hour.', slow_down: 'Too fast. Wait a minute.',
  mail_full: 'No more emails today. Your run is saved, come back tomorrow.', mail_off: 'Emails are off right now. Your run is saved.', mail_failed: 'The email did not go out. Check the address and try again.',
  bad_code: 'Wrong code.', code_old: 'This code no longer works. Send a new one.', bad_name: 'Up to 14 letters or digits, please.', name_taken: 'Somebody already has this name.', signed_out: 'You are signed out.',
};
