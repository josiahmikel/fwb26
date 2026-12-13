// Two versions of the same page, stacked: a small 3D cover ring, and a grid of every release.
//  - Drag (or swipe, or scroll) up from the ring and the page stretches like it is being pulled, blurs, and slides into the grid.
//  - From the top of the grid, drag down to pull back into the ring.
//  - Drag sideways on the ring to turn it. Arrow keys turn it too.
// The ring is small and fixed; as it turns, covers are swapped in behind it, so every release comes round.
const deck = document.getElementById('deck');
const vC = deck.querySelector('.view-carousel');
const vG = deck.querySelector('.view-grid');
const stage = vC.querySelector('.stage');
const ring = vC.querySelector('.ring');
const info = vC.querySelector('.info');
document.querySelector('.grid-year').textContent = new Date().getFullYear();

const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mod = (a, b) => ((a % b) + b) % b;
function bindAprilSpin(item) {
  const img = item.querySelector('img');
  let rotation = 0, animation = null;
  const start = () => {
    if (RM || item.dataset.artist !== 'April Fridae' || animation) return;
    animation = img.animate(
      [{ transform: `rotate(${rotation}deg)` }, { transform: `rotate(${rotation + 360}deg)` }],
      { duration: 10000, iterations: Infinity, easing: 'linear' },
    );
  };
  const stop = (keepRotation = true) => {
    const wasAnimating = Boolean(animation);
    if (animation) {
      if (keepRotation) rotation = (rotation + (Number(animation.currentTime) || 0) / 10000 * 360) % 360;
      animation.cancel(); animation = null;
    }
    if (keepRotation && (wasAnimating || rotation || img.style.transform)) img.style.transform = `rotate(${rotation}deg)`;
    else if (!keepRotation) { rotation = 0; img.style.removeProperty('transform'); }
  };
  item.addEventListener('pointerenter', start);
  item.addEventListener('pointerleave', () => stop(true));
  return { start, reset: () => stop(false) };
}
vG.querySelectorAll('.grid li').forEach(bindAprilSpin);
const TYPES = { album: 'Album', ep: 'EP', single: 'Single', compile: 'Compilation' };
const INSTAGRAM_HANDLES = {
  'creaturethief': 'creaturethief',
  'april fridae': 'aprilfridae',
  'zaiyo': 'zaibbruhh',
  'zayok': 'zayoklove',
  'pestworldwide': 'pestworlwide',
  'stargirl mare': 'stargirl.mare1',
  'stargirl ✰ mare': 'stargirl.mare1',
  'plugp': 'p.avl_',
};
const fmt = (d) => { const t = new Date(d + 'T12:00:00'); return isNaN(t) ? d : t.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }); };

// ================= the ring =================
const data = JSON.parse(document.getElementById('releases-data').textContent);
const releases = data.map((d) => ({
  href: d.links[0] && d.links[0].url, src: d.cover, alt: [d.artist, d.title].filter(Boolean).join(' \u2014 '),
  title: d.title || '', artist: d.artist || '', date: d.date || '', type: d.type || '',
}));
const N = releases.length;
if (!N) throw new Error('no releases');
releases.forEach((r) => { const i = new Image(); i.src = r.src; }); // warm the cache so swaps never flash

const K = 10;               // slots in the ring
const step = 360 / K;
const slots = Array.from({ length: K }, (_, j) => {
  const li = document.createElement('li');
  li.innerHTML = '<a target="_blank" rel="noopener"><span class="ring-reflection"><span class="ring-crop"><img draggable="false" decoding="async"></span></span></a>';
  return { li, a: li.firstChild, img: li.querySelector('img'), spin: bindAprilSpin(li), m: null, j, rel: 0 };
});
ring.replaceChildren(...slots.map((s) => s.li));
ring.classList.add('ready');

let angle = 0, velocity = 0, rotating = false, idleAt = 0, target = null;
const AUTO = -0.025; // degrees per frame
const frontM = () => Math.round(-angle / step);
const goTo = (m) => { target = -m * step; };

let size, radius, H = innerHeight;
function layout() {
  H = innerHeight;
  size = Math.min(innerWidth * 0.15, innerHeight * 0.27, 230);
  if (innerWidth < 700) size = Math.min(innerWidth * 0.5, innerHeight * 0.36);
  // Spacing = cover width plus a gap: 1.4 x on a desktop window, tightening to 1.15 x on a phone-sized one.
  const gap = 1.15 + 0.25 * Math.min(1, Math.max(0, (innerWidth - 500) / 600));
  radius = Math.round((size * gap * 1.08) / 2 / Math.tan(Math.PI / K));   // x1.08: the stronger perspective pulls the sides in a little, this keeps the ring about the same width as before
  document.body.style.setProperty('--size', size + 'px');
  // The covers and the text under them are one block; lift it so the whole block sits near the vertical middle of the screen.
  document.body.style.setProperty('--shift', Math.round(0.3 * size + 10) + 'px');
  slots.forEach((s) => { s.li.style.transform = `rotateY(${s.j * step}deg) translateZ(${radius}px) scale(var(--sx, 1), var(--sy, 1))`; });
  paint();
}

let shownM = null, fade;
function showInfo(s) {
  if (!s || s.m === shownM) return;
  shownM = s.m;
  const r = releases[mod(s.m, N)];
  const releaseM = s.m;
  info.style.removeProperty('--release-accent');
  coverColour(r.src).then((rgb) => {
    if (rgb && shownM === releaseM) info.style.setProperty('--release-accent', `rgb(${rgb.join(', ')})`);
  });
  info.classList.add('swap');
  clearTimeout(fade);
  fade = setTimeout(() => {
    info.querySelector('.i-title').textContent = r.title;
    info.querySelector('.i-artist').textContent = r.artist;
    info.setAttribute('aria-label', `Open ${r.title} by ${r.artist}`);
    info.classList.remove('swap');
  }, 140);
}
function assign() {
  const pr = frontM();
  for (const s of slots) {
    let rel = mod(s.j - pr, K);
    if (rel > K / 2) rel -= K;                 // -4 .. +5; ±5 is straight behind, where swaps can't be seen
    s.rel = rel;
    const m = pr + rel;
    if (s.m !== m) {
      const r = releases[mod(m, N)];
      s.m = m;
      s.spin.reset();
      s.li.dataset.artist = r.artist;
      s.img.src = r.src; s.img.alt = r.alt;
      if (s.li.matches(':hover')) s.spin.start();
      s.a.href = r.href;
    }
  }
  showInfo(slots.find((s) => s.rel === 0));    // the text belongs to the cover at the centre
}

// ================= switching between the two versions =================
let pd = null, gd = null, gt = null;   // the drag in progress on the ring (pd), on the grid with a mouse (gd), on the grid with a finger (gt)
let mode = 'c';       // which version is showing: 'c' = ring, 'g' = grid
let s = 0;            // how far (px) the page has been pulled toward the other version; 0 = at rest
let anim = null;      // the running release animation, if any
const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const easeOut = (k) => 1 - Math.pow(1 - k, 4);
const easeBack = (k) => { const c = 1.5; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); }; // overshoots a touch, like a spring

// Finger distance -> page distance. The page stretches like rubber: it starts at 40% of the finger and gets heavier and heavier
// until it hits its stretch limit (22% of the screen height). Only a pull that gets (almost) all the way there switches versions.
const SMAX = () => 0.22 * H;
const resist = (p) => (p <= 0 ? 0 : SMAX() * (1 - Math.exp((-p * 0.4) / SMAX())));
const threshold = () => 0.7 * SMAX();     // = a finger pull of about two thirds of the screen height

// How stretched the page looks, 0..1: grows as you pull toward the stretch limit, then relaxes as the switch finishes landing.
const stretchOf = (sp) => (sp <= SMAX() ? sp / SMAX() : 1 - smooth(SMAX(), H, sp));
const STRETCH_Y = 0.2;    // the page you are pulling gets up to 20% taller ...
const PINCH_X = 0.045;    // ... and up to 4.5% narrower, like something being stretched
// The stretch is applied to every cover card itself (scale in the card's own plane, after it is placed in 3D), so each card keeps its
// perspective: the end that is further away still looks shorter than the end that is nearer. It never touches a flat ancestor of the covers.
function setRing() { ring.style.transform = `translateZ(${-radius}px) rotateY(${angle}deg)`; }
function setStretch(sx, sy) { ring.style.setProperty('--sx', sx.toFixed(4)); ring.style.setProperty('--sy', sy.toFixed(4)); vC.style.setProperty('--ystretch', sy.toFixed(4)); }

function paint() {
  const out = mode === 'c' ? vC : vG, inn = mode === 'c' ? vG : vC;
  const sp = Math.max(0, s);
  const st = RM ? 0 : stretchOf(sp);
  const sy = 1 + STRETCH_Y * st, sx = 1 - PINCH_X * st;
  const syIn = 1 + STRETCH_Y * 0.75 * st, sxIn = 1 - PINCH_X * 0.75 * st;
  // Only ever translate the carousel layer (a plain move). Its stretch goes on the ring (3D) and the text; the grid has no 3D, so it can scale as a whole.
  if (mode === 'c') {
    setStretch(sx, sy);
    vG.style.transformOrigin = '50% 0%';
    vC.style.transform = `translate3d(0, ${-s}px, 0)`;
    vG.style.transform = `translate3d(0, ${H - s}px, 0) scale(${sxIn}, ${syIn})`;
  } else {
    setStretch(sxIn, syIn);
    vG.style.transformOrigin = '50% 0%';
    vG.style.transform = `translate3d(0, ${s}px, 0) scale(${sx}, ${sy})`;
    vC.style.transform = `translate3d(0, ${-H + s}px, 0)`;
  }
  // The page you are leaving blurs and fades as you pull; the one arriving starts blurred and sharpens as it lands.
  const bOut = RM ? 0 : 8 * smooth(0, 0.25 * H, sp);
  const bIn = RM ? 0 : 8 * (1 - smooth(0.2 * H, H, sp));
  out.style.filter = bOut > 0.05 ? `blur(${bOut.toFixed(2)}px)` : 'none';
  inn.style.filter = sp > 0 && bIn > 0.05 ? `blur(${bIn.toFixed(2)}px)` : 'none';
  out.style.opacity = String(1 - 0.4 * smooth(0, 0.8 * H, sp));
  inn.style.opacity = '1';
  const resting = sp < 0.5;
  inn.style.visibility = resting ? 'hidden' : 'visible';
  inn.inert = resting; out.inert = false;
  out.style.visibility = 'visible';
}

function stopAnim() { if (anim) { cancelAnimationFrame(anim); anim = null; } }
let busy = false;     // a release animation is running; ignore new pulls until it lands
function animateTo(to, ms, ease, done) {
  stopAnim();
  busy = true;
  const from = s, t0 = performance.now();
  const frame = (t) => {
    const k = ms <= 0 ? 1 : Math.min(1, (t - t0) / ms);
    s = from + (to - from) * ease(k);
    paint();
    if (k < 1) anim = requestAnimationFrame(frame); else { anim = null; busy = false; done && done(); }
  };
  anim = requestAnimationFrame(frame);
}
function commit() {       // slide the rest of the way into the other version
  if (busy) return;
  // The drag that got us here is finished: anything the finger does from now on must not pull again.
  pd = null; gd = null; gt = null; stage.classList.remove('dragging');
  const next = mode === 'c' ? 'g' : 'c';
  animateTo(H, RM ? 0 : 620, easeOut, () => {
    mode = next; s = 0;
    if (mode === 'g') vG.scrollTop = 0;
    paint();
  });
}
function cancel() { if (!busy && s !== 0) animateTo(0, RM ? 0 : 520, easeBack); }
function beginPull() { if (mode === 'c' && s === 0) vG.scrollTop = 0; }
function pullTo(p) {      // p = how far the finger has moved toward the other version (negative = wrong way: only stretches a little)
  if (busy) return;
  beginPull();
  s = p >= 0 ? resist(p) : -Math.min(22, -p * 0.12);
  paint();
  if (s >= threshold()) commit();           // pulled all the way: it gives way and carries on by itself, no need to let go
}
function pullEnd() {      // let go before the end: snap straight back (a fast flick doesn't count either)
  if (busy) return;
  cancel();
}

// A small helper: finger speed over the last ~100 ms
function velocityTracker() {
  const pts = [];
  return {
    add(t, y) { pts.push([t, y]); while (pts.length > 2 && t - pts[0][0] > 100) pts.shift(); },
    get() { if (pts.length < 2) return 0; const a = pts[0], b = pts[pts.length - 1]; return b[0] === a[0] ? 0 : (b[1] - a[1]) / (b[0] - a[0]); },
    reset() { pts.length = 0; },
  };
}

// ----- pointer drags on the ring: sideways turns it, upward pulls into the grid -----
const vt = velocityTracker();
stage.addEventListener('pointerdown', (e) => {
  if (mode !== 'c' || busy) return;
  pd = { x0: e.clientX, y0: e.clientY, lastX: e.clientX, axis: null };
  vt.reset(); vt.add(e.timeStamp, e.clientY);
  stage.setPointerCapture(e.pointerId);
});
stage.addEventListener('pointermove', (e) => {
  if (!pd) return;
  const tx = e.clientX - pd.x0, ty = e.clientY - pd.y0;
  if (!pd.axis && Math.hypot(tx, ty) > 8) {
    pd.axis = Math.abs(ty) > Math.abs(tx) * 1.2 ? 'pull' : 'rotate';
    if (pd.axis === 'rotate') { rotating = true; velocity = 0; target = null; pd.lastX = e.clientX; stage.classList.add('dragging'); }
    else stage.classList.add('dragging');
  }
  if (pd.axis === 'rotate') {
    const dx = e.clientX - pd.lastX; pd.lastX = e.clientX;
    const d = dx * 0.18; angle += d; velocity = d;
  } else if (pd.axis === 'pull') {
    vt.add(e.timeStamp, e.clientY);
    pullTo(-ty);
  }
});
function endPointer(e, cancelled) {
  if (!pd) return;
  const p = pd; pd = null;
  stage.classList.remove('dragging');
  if (p.axis === 'pull') { cancelled ? cancel() : pullEnd(); return; }
  if (p.axis === 'rotate') {
    rotating = false; idleAt = performance.now();
    if (Math.abs(velocity) < 0.5) goTo(frontM());
    return;
  }
  if (cancelled) return;
  // A click on any cover opens its highlight view.
  const hit = document.elementsFromPoint(e.clientX, e.clientY).map((el) => el.closest('.ring li')).find(Boolean);
  const sl = hit && slots.find((x) => x.li === hit);
  if (sl) openHL(mod(sl.m, N));
}
stage.addEventListener('pointerup', (e) => endPointer(e, false));
stage.addEventListener('pointercancel', (e) => endPointer(e, true));
ring.addEventListener('click', (e) => e.preventDefault());
info.addEventListener('click', (e) => {
  e.stopPropagation();
  if (shownM !== null) openHL(mod(shownM, N));
});
info.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault(); e.stopPropagation();
  if (shownM !== null) openHL(mod(shownM, N));
});

// ----- pulling back from the grid: only when it is scrolled to the very top -----
vG.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse' || mode !== 'g' || busy || vG.scrollTop > 0) return;
  gd = { x0: e.clientX, y0: e.clientY, active: false };
  vt.reset(); vt.add(e.timeStamp, e.clientY);
});
vG.addEventListener('pointermove', (e) => {
  if (!gd) return;
  const tx = e.clientX - gd.x0, ty = e.clientY - gd.y0;
  if (!gd.active && ty > 8 && ty > Math.abs(tx) * 1.2 && vG.scrollTop <= 0) { gd.active = true; vG.setPointerCapture(e.pointerId); }
  if (gd.active) { vt.add(e.timeStamp, e.clientY); pullTo(ty); }
});
let suppressClick = false;
function endGridMouse(cancelled) {
  if (!gd) return;
  const g = gd; gd = null;
  if (g.active) { suppressClick = true; setTimeout(() => { suppressClick = false; }, 50); cancelled ? cancel() : pullEnd(); }
}
vG.addEventListener('pointerup', () => endGridMouse(false));
vG.addEventListener('pointercancel', () => endGridMouse(true));
vG.addEventListener('click', (e) => { if (suppressClick) { e.preventDefault(); e.stopPropagation(); } }, true);
vG.addEventListener('click', (e) => {
  const a = e.target.closest('.grid a');
  if (!a) return;
  e.preventDefault();                                              // the link stays in the HTML (middle-click, no JS); a plain click opens the highlight view
  openHL(+a.closest('li').dataset.i);
});

// touch screens: the browser scrolls the grid itself; we only step in when the grid is already at the top and the finger moves down
vG.addEventListener('touchstart', (e) => {
  if (mode !== 'g' || busy || e.touches.length !== 1) { gt = null; return; }
  const t = e.touches[0];
  gt = { x0: t.clientX, y0: t.clientY, atTop: vG.scrollTop <= 0, active: false };
  vt.reset(); vt.add(e.timeStamp, t.clientY);
}, { passive: true });
vG.addEventListener('touchmove', (e) => {
  if (!gt || !gt.atTop) return;
  const t = e.touches[0], tx = t.clientX - gt.x0, ty = t.clientY - gt.y0;
  if (!gt.active && ty > 8 && ty > Math.abs(tx) * 1.2) gt.active = true;
  if (gt.active) { if (e.cancelable) e.preventDefault(); vt.add(e.timeStamp, t.clientY); pullTo(ty); }
}, { passive: false });
function endGridTouch(cancelled) { if (gt && gt.active) { cancelled ? cancel() : pullEnd(); } gt = null; }
vG.addEventListener('touchend', () => endGridTouch(false));
vG.addEventListener('touchcancel', () => endGridTouch(true));

// ----- wheel / trackpad -----
// The grid scrolls natively, always. The only wheel event it ever intercepts is a gesture that STARTS at the very top and goes up (pulling
// back to the ring). A gesture is a run of wheel events with no pause longer than 180 ms, so scrolling up the grid and arriving at the top
// inside one gesture does not start the pull: that takes a fresh gesture.
let wheelAcc = 0, wheelTimer = null, lastWheel = 0, gestureAtTop = false;
function wheelPull(d) {
  if (busy) return;
  wheelAcc += d * 1.5;
  clearTimeout(wheelTimer);
  pullTo(wheelAcc);                                                           // gives way by itself once it has been pulled far enough
  if (busy) { wheelAcc = 0; return; }
  wheelTimer = setTimeout(() => { wheelAcc = 0; pullEnd(); }, 160);           // the scrolling stopped before the end = let go: snap back
}
deck.addEventListener('wheel', (e) => {
  const now = performance.now();
  if (now - lastWheel > 180) gestureAtTop = vG.scrollTop <= 0;                // a new gesture starts after a pause
  lastWheel = now;
  if (mode === 'g') {
    if (!busy && gestureAtTop && vG.scrollTop <= 0 && e.deltaY < 0) { e.preventDefault(); wheelPull(-e.deltaY); }
    return;                                                                   // everything else: plain native scrolling
  }
  e.preventDefault();                                                         // the ring page does not scroll; it turns or pulls
  if (busy) return;
  if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { target = null; velocity -= e.deltaX * 0.01; idleAt = now; }
  else if (e.deltaY > 0) wheelPull(e.deltaY);
}, { passive: false });


// ================= highlight view: a click on any cover opens that release (styled like an Apple Music album page) =================
const hl = document.getElementById('hl');
const hlSheet = hl.querySelector('.hl-sheet'), hlCoverFrame = hl.querySelector('.hl-cover-frame'), hlCover = hl.querySelector('.hl-cover'), hlClose = hl.querySelector('.hl-close');
const hlCoverSpin = bindAprilSpin(hlCoverFrame);
const hlTracks = hl.querySelector('.hl-tracks'), hlLinks = hl.querySelector('.hl-links');
let hlIdx = 0, hlLastFocus = null;
const isHLOpen = () => hl.classList.contains('open');

const ICON = {
  play: '<svg class="ic-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.8v14.4a1 1 0 0 0 1.5.86l12-7.2a1 1 0 0 0 0-1.72l-12-7.2A1 1 0 0 0 7 4.8z"/></svg>',
  pause: '<svg class="ic-pause" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h3.4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm7.6 0H18a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-3.4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"/></svg>',
};
// ----- the accent colour of a release page comes from its own cover -----
const coverColours = new Map();                      // cover url -> [r, g, b]
function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const sat = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, sat, l];
}
function hslToRgb(h, s, l) {
  const f = (n) => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
  return [f(0), f(8), f(4)];
}
const lum = ([r, g, b]) => { const c = [r, g, b].map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const contrastOnWhite = (rgb) => 1.05 / (lum(rgb) + .05);
function accentFrom(px) {                             // px: RGBA pixels of a small copy of the cover
  const bins = Array.from({ length: 12 }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
  let n = 0, ar = 0, ag = 0, ab = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 128) continue;
    const r = px[i], g = px[i + 1], b = px[i + 2], [h, s, l] = rgbToHsl(r, g, b);
    n++; ar += r; ag += g; ab += b;
    const w = s * Math.pow(1 - Math.abs(2 * l - 1), 1.5);     // vivid, mid-light pixels count most; near white / black / gray barely count
    if (w < .004) continue;
    const bin = bins[Math.floor(h / 30) % 12];
    bin.w += w; bin.r += r * w; bin.g += g * w; bin.b += b * w;
  }
  const best = bins.reduce((a, b) => (b.w > a.w ? b : a), bins[0]);
  let h, s, l;
  if (n && best.w > n * .006) {                               // a real colour: the strongest hue on the cover
    [h, s, l] = rgbToHsl(best.r / best.w, best.g / best.w, best.b / best.w);
    s = Math.min(.85, Math.max(s, .45));
  } else {                                                    // a gray or colourless cover: keep it neutral
    [h, s, l] = rgbToHsl(ar / (n || 1), ag / (n || 1), ab / (n || 1));
    s = Math.min(s, .12);
  }
  l = Math.min(l, .52);
  let rgb = hslToRgb(h, s, l);
  while (contrastOnWhite(rgb) < 4.6 && l > .1) { l -= .02; rgb = hslToRgb(h, s, l); }     // always readable on the white sheet
  return rgb;
}
function coverColour(src) {
  if (coverColours.has(src)) return Promise.resolve(coverColours.get(src));
  return new Promise((res) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';                              // Apple's and Deezer's image servers allow this
    im.onload = () => {
      try {
        const cv = document.createElement('canvas'); cv.width = cv.height = 40;
        const cx = cv.getContext('2d', { willReadFrequently: true });
        cx.drawImage(im, 0, 0, 40, 40);
        const rgb = accentFrom(cx.getImageData(0, 0, 40, 40).data);
        coverColours.set(src, rgb); res(rgb);
      } catch { res(null); }
    };
    im.onerror = () => res(null);
    im.src = src;
  });
}
const gridAccentLoaded = new WeakSet();
function loadGridAccent(item) {
  if (!item || gridAccentLoaded.has(item)) return;
  gridAccentLoaded.add(item);
  const release = data[Number(item.dataset.i)];
  if (!release || !release.cover) return;
  coverColour(release.cover).then((rgb) => {
    if (rgb) item.style.setProperty('--release-accent', `rgb(${rgb.join(', ')})`);
  });
}
vG.addEventListener('pointerover', (e) => {
  const item = e.target.closest('.grid li');
  if (item && !item.contains(e.relatedTarget)) loadGridAccent(item);
});
vG.addEventListener('focusin', (e) => loadGridAccent(e.target.closest('.grid li')));

function setAccent(rgb) {
  const [r, g, b] = rgb || [58, 58, 60];
  hl.style.setProperty('--accent', `rgb(${r}, ${g}, ${b})`);
  hl.style.setProperty('--accent-rgb', `${r}, ${g}, ${b}`);
}

const clock = (ms) => { const t = Math.round(ms / 1000); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };

// ----- 30 second previews, streamed straight from Apple Music (nothing is stored on this site) -----
const audio = new Audio();
audio.preload = 'none';
let nowPlaying = null;                      // the track row that is playing or paused
function clearPlaying() {
  if (nowPlaying) { nowPlaying.classList.remove('playing', 'paused'); nowPlaying.style.removeProperty('--p'); }
  nowPlaying = null;
}
function stopAudio() { audio.pause(); audio.removeAttribute('src'); audio.load(); clearPlaying(); }
function playRow(row) {
  const url = row && row.dataset.preview;
  if (!url) return;
  if (row === nowPlaying) {                 // same track: pause / resume
    if (audio.paused) { audio.play().catch(() => {}); row.classList.remove('paused'); row.classList.add('playing'); }
    else { audio.pause(); row.classList.remove('playing'); row.classList.add('paused'); }
      return;
  }
  clearPlaying();
  nowPlaying = row;
  row.classList.add('playing');
  audio.src = url;
  audio.play().catch(() => { clearPlaying(); });
}
audio.addEventListener('timeupdate', () => { if (nowPlaying && audio.duration) nowPlaying.style.setProperty('--p', (audio.currentTime / audio.duration).toFixed(4)); });
audio.addEventListener('ended', () => {     // roll on to the next track that has a preview
  const rows = [...hlTracks.children], i = rows.indexOf(nowPlaying);
  const next = rows.slice(i + 1).find((r) => r.dataset.preview);
  clearPlaying();
  if (next) playRow(next);
});
hlTracks.addEventListener('click', (e) => { const row = e.target.closest('li'); if (row && row.dataset.preview) playRow(row); });

function fillHL(i) {
  stopAudio();
  const d = data[i], r = releases[i];
  hl.style.setProperty('--cover', `url("${d.cover}")`);
  setAccent(coverColours.get(d.cover) || null);
  coverColour(d.cover).then((rgb) => { if (rgb && hlIdx === i) setAccent(rgb); });
  hlCoverSpin.reset();
  hlCoverFrame.dataset.artist = d.artist;
  hlCover.src = d.cover; hlCover.alt = r.alt;
  if (hlCoverFrame.matches(':hover')) hlCoverSpin.start();
  hl.querySelector('.hl-title').textContent = d.title;
  const artist = hl.querySelector('.hl-artist');
  const artistName = d.artist || '';
  const handle = INSTAGRAM_HANDLES[artistName.toLowerCase()];
  artist.replaceChildren();
  if (handle) {
    const link = document.createElement('a');
    link.href = `https://www.instagram.com/${handle}/`;
    link.target = '_blank'; link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label', `${artistName} on Instagram`);
    link.textContent = artistName;
    artist.append(link);
  } else artist.textContent = artistName;
  const meta = [TYPES[d.type] || d.type, d.date ? fmtLong(d.date) : ''].filter(Boolean).join(' \u00b7 ');
  hl.querySelectorAll('.hl-meta').forEach((el) => { el.textContent = meta; });
  const rows = d.tracks.length ? d.tracks : [{ title: d.title, preview: null, ms: 0 }];
  hlTracks.replaceChildren(...rows.map((t, n) => {
    const li = document.createElement('li');
    if (t.preview) {
      li.dataset.preview = t.preview;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'trk-btn'; b.setAttribute('aria-label', 'Play 30 second preview of ' + t.title);
      b.innerHTML = '<span class="trk-n">' + (n + 1) + '</span>' + ICON.play + ICON.pause;
      li.append(b);
    } else {
      const num = document.createElement('span'); num.className = 'trk-n'; num.textContent = String(n + 1); li.append(num);
    }
    const name = document.createElement('span'); name.className = 'trk-t'; name.textContent = t.title; li.append(name);
    const dur = document.createElement('span'); dur.className = 'trk-d'; dur.textContent = t.ms ? clock(t.ms) : ''; li.append(dur);
    const prog = document.createElement('span'); prog.className = 'prog'; li.append(prog);
    return li;
  }));
  hlLinks.replaceChildren(...d.links.map((l) => {
    const li = document.createElement('li'), a = document.createElement('a');
    a.href = l.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = l.name;
    if (l.name === 'All platforms') a.dataset.all = '1';
    li.append(a); return li;
  }));
}
const fmtLong = (d) => { const t = new Date(d + 'T12:00:00'); return isNaN(t) ? d : t.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }); };
function openHL(i) {
  hlIdx = i; hlLastFocus = document.activeElement;
  fillHL(i);
  hlSheet.scrollTop = 0;
  void hl.offsetWidth; // commit the hidden state so the opening opacity transition can run
  hl.classList.add('open');
  deck.classList.add('hl-background-blur');
  deck.inert = true;
  hlSheet.focus({ preventScroll: true });          // focus the sheet itself, so no button shows a focus ring
}
function closeHL() {
  if (!isHLOpen()) return;
  stopAudio();
  hl.classList.remove('open');
  deck.classList.remove('hl-background-blur');
  deck.inert = false;
  if (hlLastFocus && hlLastFocus.focus) hlLastFocus.focus({ preventScroll: true });
}
function stepHL(dir) {            // left / right arrow: browse the other releases without closing
  hlIdx = mod(hlIdx + dir, N);
  hl.classList.add('swap');
  setTimeout(() => { fillHL(hlIdx); hl.classList.remove('swap'); }, 200);
}
hlClose.addEventListener('click', closeHL);
setTimeout(() => { let k = 0; const next = () => { if (k < N) coverColour(data[k++].cover).then(() => setTimeout(next, 60)); }; next(); }, 4000);
hl.addEventListener('click', (e) => { if (e.target === hl || e.target.classList.contains('hl-glow')) closeHL(); });   // a click outside the sheet closes it

// ----- keyboard -----
addEventListener('keydown', (e) => {
  if (isHLOpen()) {
    if (e.key === 'Escape') { e.preventDefault(); closeHL(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); stepHL(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); stepHL(-1); }
    return;
  }
  if (busy) return;
  if (e.repeat && mode === 'g') return;       // holding Up to scroll the grid must not carry on into the switch
  if (mode === 'c') {
    if (e.key === 'ArrowRight') { goTo(frontM() + 1); idleAt = performance.now(); }
    else if (e.key === 'ArrowLeft') { goTo(frontM() - 1); idleAt = performance.now(); }
    else if (e.key === 'Enter') { const f = slots.find((x) => x.rel === 0); if (f) openHL(mod(f.m, N)); }
    else if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); beginPull(); commit(); }
  } else if (e.key === 'Escape' || ((e.key === 'ArrowUp' || e.key === 'PageUp') && vG.scrollTop <= 0)) { e.preventDefault(); commit(); }
});
deck.addEventListener('dragstart', (e) => e.preventDefault());

// ================= frame loop =================
function tick(t) {
  if (mode === 'c' || s > 0) {
    if (!rotating) {
      if (target !== null) {
        angle += (target - angle) * 0.12;
        if (Math.abs(target - angle) < 0.05) { angle = target; target = null; idleAt = t; }
      } else {
        angle += velocity; velocity *= 0.94;
        if (Math.abs(velocity) < 0.02 && !RM && t - idleAt > 2500) angle += AUTO;
      }
    }
    setRing();
    assign();
  }
  requestAnimationFrame(tick);
}
layout();
addEventListener('resize', layout);
setRing();
assign();   // fill the slots right away, don't wait for the first animation frame
requestAnimationFrame(tick);
