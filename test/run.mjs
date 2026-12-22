import { buildLevel, rng } from '../src/core/level.js';
import { Sim, TUNE } from '../src/core/sim.js';
import { Bot } from '../src/core/bot.js';
const DT = 1 / 120; let bad = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : ' FAIL ') + m); if (!c) bad++; };
function play(skill, seed, maxT = 600, stopOnFall = false) {
  const s = new Sim(buildLevel()), b = new Bot(s, skill, rng(seed)); const lost = {}; let nan = false;
  while (s.time < maxT && s.state !== 'win') {
    s.step(DT, b.update()); for (const e of s.events) if (e.type === 'tumble') { const k = e.plat.i + ':' + e.plat.kind + '>' + (s.level.plats[e.plat.i + 1]?.kind); lost[k] = (lost[k] || 0) + 1; } s.events.length = 0;
    if (!Number.isFinite(s.p.x + s.p.y + s.v.x)) { nan = true; break; }
    if (s.state === 'splat') { if (stopOnFall) break; if (s.st > 0.5) s.reset(); }
  }
  return { s, lost, nan };
}
const L = buildLevel(); console.log(`level: ${L.plats.length} platforms, ${L.height.toFixed(1)} m, ${L.tower.length} dishes`);
const r = play(1, 1, 400); ok(r.s.state === 'win', `perfect bot reaches the cake: ${r.s.state}, clean climb ${r.s.climb.toFixed(0)} s, falls ${r.s.falls}, max platform ${r.s.maxI}`); console.log('   lost at', r.lost);
if (process.argv[2] === 'stats') for (const sk of [0.9, 0.8, 0.7, 0.6]) { let w = 0, reach = 0, agg = {}; for (let i = 0; i < 12; i++) { const q = play(sk, i + 10, 400, true); if (q.s.state === 'win') w++; reach += q.s.maxI; for (const k in q.lost) agg[k] = (agg[k] || 0) + q.lost[k]; } console.log('skill', sk, 'wins', w, '/12, avg platform', (reach / 12).toFixed(1), agg); }
{ // every single jump, on its own: arrive from the previous platform, reach the next one
  const lv = buildLevel(), weak = [];
  for (let i = 1; i < lv.plats.length - 1; i++) { let win = 0; const why = {}, N = 24;
    for (let k = 0; k < N; k++) { const s = new Sim(lv), rand = rng(i * 100 + k), b = new Bot(s, 0.96, rand); s.time = rand() * 12; const a = lv.plats[i - 1]; s.step(DT, { x: 0, z: 0 }); s.foot = lv.plats[i - 2] || lv.plats[i]; s.p.copy(s.foot.pos); const [x, z] = b.aim(a, 0); s.p.set(x, a.topY + 1.2, z); s.v.set(0, 0, 0); s.footY = a.topY; s.foot = lv.plats[i - 2] || s.foot; s.events.length = 0; let t = 0;
      while (t < 14 && s.maxI <= i && s.state !== 'tumble') { s.step(DT, b.update()); t += DT; } if (s.maxI > i) win++; else { const e = s.events.filter((e) => e.type === 'bonk').pop(), l = s.state === 'tumble' ? s.foot.i + (e ? ' bonk ' + e.plat.kind : ' miss') : 'timeout at ' + s.foot.i; why[l] = (why[l] || 0) + 1; } }
    if (win / N < 0.8) weak.push([`${i} ${lv.plats[i].kind} > ${lv.plats[i + 1].kind}: ${win}/${N}`, why]); }
  ok(!weak.length, 'every jump is makeable'); for (const w of weak) console.log('   ', ...w);
}
{ // every fall ends on the table, from everywhere
  let stuck = 0, tmax = 0; const lv = buildLevel(), rand = rng(5);
  for (const p of lv.plats) for (let k = 0; k < 6; k++) { const s = new Sim(lv); s.p.set(p.pos.x + (rand() - .5) * 5, p.topY + 2, p.pos.z + (rand() - .5) * 5); s.state = 'tumble'; s.from = p.topY; s.v.set((rand() - .5) * 6, 0, (rand() - .5) * 6); s.st = 0; let tt = 0; while (s.state === 'tumble' && tt < 14) { s.step(DT, { x: 0, z: 0 }); tt += DT; } if (s.state !== 'splat') stuck++; tmax = Math.max(tmax, tt); s.events.length = 0; }
  ok(stuck === 0, `falls always reach the table (${stuck} stuck, longest ${tmax.toFixed(1)} s)`);
}
{ const s = new Sim(buildLevel()); for (let i = 0; i < 120 * 60; i++) { s.step(DT, { x: 0, z: 0, charge: false }); } ok(s.state !== 'splat' && Math.abs(s.p.x - s.level.start.x) < 0.01, 'hands off: hops on the spot for a minute'); }
{ const s = new Sim(buildLevel()), rand = rng(9); let nan = 0; for (let k = 0; k < 40; k++) { let i = { x: 0, z: 0, charge: false }; s.reset(); const p = s.level.plats[(rand() * s.level.plats.length) | 0]; s.p.set(p.pos.x, p.topY + 1, p.pos.z); s.footY = p.topY; for (let j = 0; j < 1500; j++) { if (j % 40 === 0) { const a = rand() * 6.28; i = { x: Math.cos(a), z: Math.sin(a), charge: rand() > .4 }; } s.step(DT, i); } if (!Number.isFinite(s.p.length() + s.v.length())) nan++; } ok(!nan, 'random mashing never breaks the physics'); }
process.exit(bad ? 1 : 0);
