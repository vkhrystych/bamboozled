// Phones and tablets: a stick under the left thumb, two buttons under the right one, a drag on the right half looks around, a tap there cuts too.
const root = document.documentElement, R = 54;
export const isTouch = () => root.classList.contains('touch'); if (matchMedia('(hover:none) and (pointer:coarse)').matches) root.classList.add('touch');
export class Touch {
  constructor(canvas, ui, on) { // on: playing(), dead(), dash(), hop(down), look(dx, dy), retry(), pause()
    this.x = this.y = 0; this.hi = false; this.s = this.l = null; const $ = ui.$, st = (this.st = $('#stick')), kn = $('#stick i'), press = (el, dn, up) => { el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.classList.add('on'); dn(); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, () => { el.classList.remove('on'); up?.(); }); };
    press($('#bCut'), on.dash); press($('#bHop'), () => { this.hi = true; on.hop(); }, () => { this.hi = false; }); $('#bPause').onclick = on.pause;
    addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') root.classList.add('touch'); }, true); canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false }); // no ghost clicks, no double-tap zoom
    canvas.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch' || !on.playing()) return; if (on.dead()) return on.retry(); const p = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), far: 0 };
      if (e.clientX < innerWidth / 2 && !this.s) { this.s = p; const b = st.offsetParent.getBoundingClientRect(); st.style.left = `${p.x - b.left}px`; st.style.top = `${p.y - b.top}px`; st.classList.add('on'); } else if (e.clientX >= innerWidth / 2 && !this.l) this.l = p; });
    addEventListener('pointermove', (e) => { const s = this.s, l = this.l; if (s && e.pointerId === s.id) { let x = e.clientX - s.x, y = e.clientY - s.y; const d = Math.hypot(x, y); if (d > R) { s.x += x * (1 - R / d); s.y += y * (1 - R / d); x *= R / d; y *= R / d; } kn.style.transform = `translate(${x}px,${y}px)`; const m = Math.min(1, d / R), k = m < 0.16 ? 0 : Math.min(1, (m - 0.16) / 0.6) / m; this.x = x / R * k; this.y = -y / R * k; }
      else if (l && e.pointerId === l.id) { l.far = Math.max(l.far, Math.hypot(e.clientX - l.x0, e.clientY - l.y0)); if (l.far > 12) on.look((e.clientX - l.x) * 0.0065, (e.clientY - l.y) * 0.0065); l.x = e.clientX; l.y = e.clientY; } });
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { if (this.s?.id === e.pointerId) this.drop(); else if (this.l?.id === e.pointerId) { if (t === 'pointerup' && this.l.far <= 12 && performance.now() - this.l.t < 260) on.dash(); this.l = null; } });
    this.drop = () => { this.s = null; this.x = this.y = 0; st.classList.remove('on'); st.style.left = st.style.top = kn.style.transform = ''; };
  }
}
