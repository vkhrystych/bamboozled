// Best runs on this computer. One row per name: more poles first, then the faster time.
// The world board on top of it is online.js.
const load = () => { try { return JSON.parse(localStorage.bzBoard || '[]'); } catch { return []; } }; const better = (a, b) => a.n > b.n || (a.n === b.n && a.t < b.t);
export const board = {
  get name() { return localStorage.bzName || 'Ronin'; }, set name(v) { localStorage.bzName = v.trim().slice(0, 14) || 'Ronin'; },
  mine() { return load().find((e) => e.name === this.name); },
  submit(r) { const L = load(), i = L.findIndex((e) => e.name === this.name), old = L[i]; const row = { name: this.name, n: r.n, t: +r.t.toFixed(2), sp: r.sp, tries: (old?.tries || 0) + 1 }; let rec = false; if (!old) { if (r.n > 0) { L.push(row); rec = true; } } else if (better(row, old)) { L[i] = row; rec = true; } else old.tries = row.tries; L.sort((a, b) => (better(a, b) ? -1 : 1)); try { localStorage.bzBoard = JSON.stringify(L.slice(0, 50)); } catch {} return { rec, rank: L.findIndex((e) => e.name === this.name) + 1, of: L.length }; },
  rename(to) { const from = this.name; this.name = to; const L = load(); if (from === this.name || L.some((e) => e.name === this.name)) return; for (const e of L) if (e.name === from) e.name = this.name; try { localStorage.bzBoard = JSON.stringify(L); } catch {} }, // the same person under a new name
  top(n = 8) { return load().slice(0, n); },
};
