import { ZONES } from './core/level.js';
const NOTES = {
  donut: 'Donut used as flooring. No permit.', pancake: 'Syrup on walkway. Adhesive.', waffle: 'Tread pattern: acceptable.', egg: 'Egg. Unattended. Runny.', toaster: 'Toaster has launched an employee.', bacon: 'Bacon does not meet handrail standard.', butter: 'Butter: no wet floor sign.',
  loaf: 'Loaf appears structurally sound.', croissant: '47 layers. None of them load-rated.', baguette: 'Baguette classed as a beam.', corgi: 'This is not bread.', cookie: 'Cookie failed under one (1) inspector.',
  fries: 'Fries stored vertically. Why.', burger: 'Burger discharged sauce at official.', nugget: 'Contents of nugget: unknown.', onion: 'Ring has a hole. Fall risk.', cheese: 'Cheese: missing several floors.', pizza: 'Slice sags at the tip. As do I.', hotdog: 'Mustard applied without method.', soda: 'Pressurised vessel. Shaken.',
  sandwich: 'Sandwich: six floors, no stairs.', toast: 'Avocado on toast. Overpriced flooring.', sushi: 'Raw fish. Warm day.', choco: 'Chocolate bar, partly evicted.', melon: 'Watermelon is square. Nobody could explain.', slice: 'Cake slice. Exposed layers.',
  jelly: 'It moved first.', macaron: 'Macaron hovering. Not on the menu.', mallow: 'Marshmallow swallowed 40 cm of staff.', scoop: 'Ice cream stored at 21 °C.', cupcake: 'Frosting exceeds height limit.',
};
const VIOL = { donut: ['Glaze applied to a pedestrian area.', 'Donut lacks guard rails.', 'Hole in floor. By design.'], pancake: ['Inspector briefly adhered to breakfast.'], waffle: ['Waffle edges unmarked.'], egg: ['Egg offered no support, emotional or otherwise.'], toaster: ['Toaster ejected a government official.'], bacon: ['Bacon proved greasy, as rumoured.'], butter: ['Slipped on butter. Textbook.'], loaf: ['Bread would not break the fall. It broke before it.'], corgi: ['Loaf was a dog. Loaf bit nobody. Loaf launched me.'], baguette: ['Stale enough to hurt.'], croissant: ['Flaky. In every sense.'], cookie: ['The cookie crumbled. That is how it goes.'], burger: ['Bun collapsed. Lettuce saw everything.'], fries: ['Lost footing in the fries.'], cheese: ['Fell through the cheese. It was labelled.'], pizza: ['Slid off a slice.'], hotdog: ['Struck by own lunch.'], onion: ['Fell through the ring.'], nugget: ['Nugget too small for one adult.'], soda: ['Carbonation incident.'], sandwich: ['Sandwich was open-faced about its intentions.'], toast: ['Landed butter side down. I was the butter.'], sushi: ['Sushi rolled. So did I.'], choco: ['Snapped off along the dotted line.'], melon: ['Slipped on a seed.'], slice: ['Not a piece of cake.'], jelly: ['Jelly declined to cooperate.'], macaron: ['Macaron drifted off mid-inspection.'], mallow: ['Consumed by a marshmallow. Released.'], scoop: ['Ice cream melted under questioning.'], cupcake: ['Frosting is not a surface.'], table: ['Tripped on the table.'] };
const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, fmtx = (t) => fmt(t) + '.' + Math.floor((t * 10) % 10);

export class UI {
  constructor(level) {
    this.L = level; const el = (this.el = document.getElementById('ui')); const z = ZONES.map((_, i) => level.plats.find((p) => p.zone === i).topY / level.height);
    el.innerHTML = `
    <div id="title"><div class="logo"><div class="tape">OFFICIAL INSPECTION · OFFICIAL INSPECTION · OFFICIAL INSPECTION · OFFICIAL INSPECTION ·</div><h1><span>HEALTH</span><span>HAZARD</span></h1></div>
      <p class="tag">One inspector. One pogo stick.<br>100 metres of unsafe food.</p><button id="go">Begin inspection</button>
      <div class="keys"><b>Mouse</b> look <b>WASD</b> lean <b>Hold Space</b> aim and jump <b>R</b> restart <b>M</b> mute</div></div>
    <div id="hud"><div id="ruler"><i id="fill"></i><i id="best"></i><i id="me"></i>${z.map((h, i) => `<u style="bottom:${h * 100}%"></u>`).join('')}<div id="alt"><b>0</b><small>m</small></div></div>
      <div id="right"><div id="time">0:00</div><div id="falls"><span>Violations</span><b>0</b></div></div></div>
    <div id="zone"><h2></h2><p></p></div>
    <div id="note"><p></p></div>
    <div id="card"><header>Violation <b></b></header><p></p><dl><dt>Dropped from</dt><dd></dd></dl><div class="stamp">Start over</div></div>
    <div id="pause"><div class="sheet"><h2>On break</h2><label>Mouse speed<input id="sens" type="range" min="0.3" max="2.5" step="0.05"></label><label>Sound<button id="mute">On</button></label><button id="res">Back to work</button></div></div>
    <div id="hair"><p>There is a hair in the cake.</p></div>
    <div id="report"><div class="sheet"><header><small>Form 27-B · Food Safety</small><h2>Inspection report</h2></header><table></table><div class="grade"><small>Grade</small><b></b></div><p class="verdict"></p><div class="stamp big">Closed</div><button id="again">Inspect again</button></div></div>
    <div id="toast"></div>`;
    this.$ = (s) => el.querySelector(s); this.typing = null;
  }
  on(h) { const $ = this.$; $('#go').onclick = h.start; $('#res').onclick = h.resume; $('#again').onclick = h.again; $('#sens').value = h.sensNow; $('#sens').oninput = (e) => h.sens(+e.target.value); $('#mute').onclick = () => this.mute(h.mute()); }
  mute(m) { this.$('#mute').textContent = m ? 'Off' : 'On'; const t = this.$('#toast'); t.textContent = m ? 'Sound off' : 'Sound on'; t.classList.add('on'); clearTimeout(this.mt); this.mt = setTimeout(() => t.classList.remove('on'), 900); }
  cls(s) { this.el.className = s; }
  play() { this.cls('play'); this.$('#report').classList.remove('on'); this.$('#hair').classList.remove('on'); }
  pause(on) { this.$('#pause').classList.toggle('on', on); }
  zone(i) { const z = this.$('#zone'); z.querySelector('h2').textContent = ZONES[i].name; z.querySelector('p').textContent = ZONES[i].sub; z.classList.remove('on'); void z.offsetWidth; z.classList.add('on'); }
  type(p, s, ms = 24) { clearInterval(p._t); let i = 0; p.textContent = ''; p._t = setInterval(() => { p.textContent = s.slice(0, ++i); if (i >= s.length) clearInterval(p._t); }, ms); }
  note(k) { if (!NOTES[k]) return; const n = this.$('#note'); n.classList.add('on'); this.type(n.querySelector('p'), NOTES[k]); clearTimeout(this.nt); this.nt = setTimeout(() => n.classList.remove('on'), 3600); }
  hideNote() { this.$('#note').classList.remove('on'); }
  card(o) { const c = this.$('#card'); if (!o) return c.classList.remove('on'); const l = VIOL[o.kind] || VIOL.table; c.querySelector('header b').textContent = 'No. ' + o.n; c.querySelector('dd').textContent = Math.max(0, o.from).toFixed(0) + ' m'; this.type(c.querySelector('p'), l[(Math.random() * l.length) | 0], 20); c.classList.remove('on'); void c.offsetWidth; c.classList.add('on'); }
  winStart() { this.cls('win'); this.$('#zone').classList.remove('on'); this.hideNote(); setTimeout(() => { if (this.el.className === 'win' && !this.$('#report').classList.contains('on')) this.$('#hair').classList.add('on'); }, 1300); }
  report(s) {
    this.$('#hair').classList.remove('on'); const f = s.falls, t = s.climb, g = f === 0 && t < 120 ? 'A' : f <= 2 ? 'B' : f <= 6 ? 'C' : f <= 14 ? 'D' : 'F', v = { A: 'Suspiciously competent.', B: 'Acceptable. The kitchen is not.', C: 'The inspector has notes. And bruises.', D: 'The floor has filed a complaint.', F: 'The inspector is the hazard.' }[g];
    this.$('#report table').innerHTML = [['Final climb', fmtx(t)], ['Time on site', fmtx(s.total)], ['Falls', f], ['Bounces', s.hops], ['Findings', '1 hair']].map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join(''); this.$('.grade b').textContent = g; this.$('.verdict').textContent = v; const r = this.$('#report'); r.classList.remove('on'); void r.offsetWidth; r.classList.add('on');
  }
  update(s, dt, mode) { const H = this.L.height, h = Math.max(0, s.state === 'tumble' || s.state === 'splat' ? s.p.y : s.footY), $ = this.$; this.h = (this.h ?? 0) + (h - (this.h ?? 0)) * Math.min(1, dt * 10); const a = Math.round(this.h); if (a !== this.a) { this.a = a; $('#alt b').textContent = a; } const p = (v) => Math.min(100, (v / H) * 100) + '%'; $('#fill').style.height = $('#me').style.bottom = $('#alt').style.bottom = p(this.h); $('#best').style.bottom = p(s.best); const t = fmt(s.total); if (t !== this.t) { this.t = t; $('#time').textContent = t; } if (s.falls !== this.f) { this.f = s.falls; $('#falls b').textContent = s.falls; } }
}
