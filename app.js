{
  const $ = id => document.getElementById(id), INK = '#1d1b26', GREY = '#8d8d95', PEN = '#1f6fd6';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }, del(k) { try { localStorage.removeItem(k); } catch {} } };
  const COLORS = ['#e8392f', '#ff8a1f', '#ffd21f', '#8fd14f', '#1f9d55', '#5cc8f5', '#2364d2', '#8a4fd3', '#ff8fbf', '#9a5b2c', '#a9adb5', '#2b2933'];

  // The game: pz = puzzle, st = everything that is saved.
  let pz = null, st = null, view = {z: 1, x: 0, y: 0}, hint = false, wobble = null, finger = null, misses = 0, color = COLORS[0], tool = 'fill', undoPaint = [], mask = null, W = 0, H = 0, S = 1, dpr = 1, raf = 0;
  const c = $('c'), k = c.getContext('2d');
  const paint = document.createElement('canvas'); paint.width = paint.height = 1000; const pk = paint.getContext('2d', {willReadFrequently: true});

  // ---------- Drawing
  const path = (q, l, z) => { q.beginPath(); l.forEach((p, i) => i ? q.lineTo(p[0], p[1]) : q.moveTo(p[0], p[1])); if (z) q.closePath(); };
  const details = (q, col, w) => { q.strokeStyle = q.fillStyle = col; q.lineWidth = w; for (const e of pz.deco) { if (typeof e[1] === 'number') { q.beginPath(); q.arc(e[1], e[2], e[3], 0, 7); e[0] === 'd' ? q.fill() : q.stroke(); } else { path(q, e[1], e[0] === 'p'); q.stroke(); } } };
  const allLines = (q, col, w) => { q.strokeStyle = col; q.lineWidth = w; for (const l of pz.lines) { path(q, pz.dots.slice(l.from, l.to + 1), l.closed); q.stroke(); } for (const j of pz.joins) { path(q, j); q.stroke(); } };
  const lineOf = i => pz.lines.find(l => i >= l.from && i <= l.to);
  const dots = q => {
    const r = pz.r; q.fillStyle = INK; q.strokeStyle = INK; q.lineWidth = Math.max(1.4, r * .3);
    pz.dots.forEach(([x, y], i) => {
      const l = lineOf(i);
      if (i === l.from) { q.beginPath(); q.arc(x, y, r * 1.8, 0, 7); if (i === 0) { q.fillStyle = '#ffd94f'; q.fill(); q.fillStyle = INK; } q.stroke(); }
      q.beginPath();
      if (pz.n > 20 && i === l.to) { if (l.closed) q.rect(x - r * 1.15, y - r * 1.15, r * 2.3, r * 2.3); else { q.moveTo(x, y - r * 1.6); q.lineTo(x + r * 1.5, y + r * 1.1); q.lineTo(x - r * 1.5, y + r * 1.1); } }
      else q.arc(x, y, r, 0, 7);
      q.fill();
    });
    q.font = `700 ${pz.fs}px Andika, "Trebuchet MS", sans-serif`; q.textAlign = 'center'; q.textBaseline = 'alphabetic';
    pz.labels.forEach((p, i) => q.fillText(i + 1, p.x, p.y + pz.fs * .36));
  };
  const strokes = q => { q.strokeStyle = PEN; q.lineWidth = Math.max(5, pz.r * .9); for (const h of st.log) if (h.t === 'f') { path(q, h.p.length > 1 ? h.p : [h.p[0], [h.p[0][0] + .1, h.p[0][1]]]); q.stroke(); } };
  const snapped = q => {
    q.strokeStyle = PEN; q.lineWidth = Math.max(5, pz.r * .9);
    const got = new Set(st.log.filter(h => h.t === 's').map(h => h.i));
    for (const i of got) { const l = lineOf(i), d = pz.dots; if (i > l.from) { path(q, [d[i - 1], d[i]]); q.stroke(); } if (l.closed && i === l.to) { path(q, [d[i], d[l.from]]); q.stroke(); } }
  };
  // Everything on the paper, in puzzle units. blank = nothing the player added.
  const picture = (q, blank) => {
    q.lineJoin = q.lineCap = 'round';
    if (st.phase === 'color' && !blank) { q.drawImage(paint, 0, 0); strokesLight(q); details(q, INK, 5); allLines(q, INK, 7); return; }
    if (pz.n <= 20) details(q, GREY, 4.5);
    if (!blank) { strokes(q); snapped(q); }
    dots(q);
  };
  const strokesLight = q => { q.save(); q.globalAlpha = .55; strokes(q); q.restore(); };
  const px = () => S * view.z;
  const clamp = () => { const s = px() * 1000; view.x = s <= W ? (W - s) / 2 : Math.min(0, Math.max(W - s, view.x)); view.y = s <= H ? (H - s) / 2 : Math.min(0, Math.max(H - s, view.y)); };
  const draw = () => {
    raf = 0; if (!pz || $('play').hidden) return; const now = performance.now(), s = px(); let again = false;
    k.setTransform(dpr, 0, 0, dpr, 0, 0); k.clearRect(0, 0, W, H); k.translate(view.x, view.y); k.scale(s, s);
    k.fillStyle = '#fff'; k.fillRect(0, 0, 1000, 1000); k.save(); k.beginPath(); k.rect(0, 0, 1000, 1000); k.clip();
    if (hint && st.phase === 'join' && st.step < pz.n) { const [x, y] = pz.dots[st.step], a = calm.matches ? .5 : .5 + .5 * Math.sin(now / 220); k.fillStyle = '#ff8fb2'; k.beginPath(); k.arc(x, y, Math.max(pz.r * 3, 17 / s) * (1 + a * .35), 0, 7); k.fill(); again = !calm.matches; }
    if (wobble) { const t = (now - wobble.t) / 420; if (t < 1) { const [x, y] = pz.dots[wobble.i]; k.strokeStyle = '#e8392f'; k.lineWidth = 3 / s; k.beginPath(); k.arc(x + (calm.matches ? 0 : Math.sin(t * 22) * 5 / s), y, Math.max(pz.r * 2.6, 15 / s), 0, 7); k.stroke(); again = true; } else wobble = null; }
    picture(k, false);
    if (finger && finger.band && st.mode === 'snap' && st.step > 0 && st.step < pz.n && st.step !== lineOf(st.step).from) { k.strokeStyle = PEN; k.globalAlpha = .5; k.lineWidth = Math.max(5, pz.r * .9); path(k, [pz.dots[st.step - 1], finger.at]); k.stroke(); k.globalAlpha = 1; }
    k.restore(); if (again) ask();
  };
  const ask = () => { if (!raf) raf = requestAnimationFrame(draw); };
  const size = () => { const b = $('stage').getBoundingClientRect(); if (!b.width) return; const mid = [(W / 2 - view.x) / px(), (H / 2 - view.y) / px()]; W = b.width; H = b.height; dpr = Math.min(3, devicePixelRatio || 1); c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); S = Math.min(W - 16, H - 8) / 1000; if (view.z > 1) { view.x = W / 2 - mid[0] * px(); view.y = H / 2 - mid[1] * px(); } clamp(); ask(); };
  const sizer = new ResizeObserver(size); sizer.observe($('stage'));

  // ---------- Zoom: small numbers start close up, and the view follows the next dot
  const closeUp = () => Math.min(4, Math.max(1.8, 13 / (pz.fs * S)));
  const lookAt = (p, z = view.z) => { view.z = z; view.x = W / 2 - p[0] * px(); view.y = H / 2 - p[1] * px(); clamp(); ask(); };
  const follow = () => {
    if (view.z <= 1 || st.step >= pz.n) return; const p = pz.dots[st.step], X = view.x + p[0] * px(), Y = view.y + p[1] * px(), m = Math.min(W, H) * .2;
    if (X > m && X < W - m && Y > m && Y < H - m) return;
    const a = {...view}; lookAt(p); const b = {...view}; if (calm.matches) return; const t0 = performance.now();
    const go = t => { if (pointers.size) { return; } const u = Math.min(1, (t - t0) / 320), e = u * (2 - u); view.x = a.x + (b.x - a.x) * e; view.y = a.y + (b.y - a.y) * e; ask(); if (u < 1) requestAnimationFrame(go); }; Object.assign(view, a); requestAnimationFrame(go);
  };

  // ---------- Words and buttons
  const say = t => { $('say').textContent = t; };
  const tell = () => {
    if (st.phase === 'color') return say('You did it! Color it in.');
    const i = st.step; if (i >= pz.n) return say(st.mode === 'free' ? 'All joined? Tap Done.' : 'You did it!');
    const l = lineOf(i), prev = i ? lineOf(i - 1) : null;
    if (i === 0) return say(st.mode === 'free' ? 'Start at 1' : 'Tap 1 to start');
    if (i === l.from) return say(st.mode === 'free' && prev.closed ? `Back to ${prev.from + 1}, then start at ${i + 1}` : `New line! Find ${i + 1}`);
    say(`Find ${i + 1}`);
  };
  const press = (id, on) => $(id).setAttribute('aria-pressed', on);
  const ui = () => {
    const col = st.phase === 'color';
    for (const i of ['t-fill', 't-brush', 't-rub', 'pal']) $(i).hidden = !col;
    $('mode').hidden = col; $('hint').hidden = col || st.mode === 'free'; $('done').hidden = col || st.mode !== 'free';
    press('m-snap', st.mode === 'snap'); press('m-free', st.mode === 'free'); press('t-fill', tool === 'fill'); press('t-brush', tool === 'brush'); press('t-rub', tool === 'rub');
    for (const b of $('pal').children) b.setAttribute('aria-pressed', b.dataset.k === color);
    tell();
  };
  $('pal').innerHTML = COLORS.map((h, i) => `<button data-k="${h}" style="--k:${h}" aria-label="${['Red', 'Orange', 'Yellow', 'Light green', 'Green', 'Light blue', 'Blue', 'Purple', 'Pink', 'Brown', 'Gray', 'Black'][i]}"></button>`).join('');
  let paintTimer = 0;
  const keep = () => { store.set('dots.game', st); };
  const keepPaint = () => { clearTimeout(paintTimer); paintTimer = setTimeout(() => store.set('dots.paint', paint.toDataURL('image/png')), 500); };

  // ---------- Starting and finishing
  const fresh = n => {
    const pool = PICTURES.list.filter(p => p.min <= n && p.max >= n).map(p => p.name), seen = store.get('dots.seen') || {}; let left = pool.filter(p => !(seen[n] || []).includes(p));
    if (!left.length) { left = pool.filter(p => p !== seen[n].at(-1)); seen[n] = []; }
    const name = left[Math.floor(Math.random() * left.length)]; (seen[n] = seen[n] || []).push(name); store.set('dots.seen', seen);
    let best = null; for (let i = 0; i < 6; i++) { const p = PUZZLE.make(name, Math.floor(Math.random() * 1e9), n); if (!best || p.bad < best.bad) best = p; if (!best.bad) break; } return best;
  };
  const show = play => { $('home').hidden = play; $('play').hidden = !play; if (!play) { $('go').hidden = !store.get('dots.game'); demo(); } };
  const open = () => {
    hint = false; wobble = null; finger = null; misses = 0; undoPaint = []; mask = null; show(true); ui(); view = {z: 1, x: 0, y: 0}; size();
    if (st.phase === 'join' && pz.fs * S < 10) lookAt(pz.dots[Math.min(st.step, pz.n - 1)], closeUp()); ask();
  };
  const start = n => { pz = fresh(n); st = {v: 1, name: pz.name, seed: pz.seed, n, step: 0, phase: 'join', mode: store.get('dots.mode') || 'snap', log: []}; pk.clearRect(0, 0, 1000, 1000); store.del('dots.paint'); keep(); open(); };
  const resume = () => {
    const g = store.get('dots.game'); if (!g || !PICTURES.list.some(p => p.name === g.name)) return; st = g; pz = PUZZLE.make(g.name, g.seed, g.n); pk.clearRect(0, 0, 1000, 1000);
    const d = store.get('dots.paint'); if (d && g.phase === 'color') { const im = new Image(); im.onload = () => { pk.drawImage(im, 0, 0); ask(); }; im.src = d; } open();
  };
  const finish = () => { st.phase = 'color'; hint = false; view.z = 1; clamp(); keep(); ui(); size(); };

  // ---------- Joining the dots
  const at = e => { const b = c.getBoundingClientRect(); return [(e.clientX - b.left - view.x) / px(), (e.clientY - b.top - view.y) / px()]; };
  const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const reach = (p, tap) => { const n = pz.dots[st.step], s = px(); let gap = 1e9; pz.dots.forEach((q, i) => { if (i !== st.step) gap = Math.min(gap, D(q, n)); }); return D(p, n) < Math.max(Math.min((tap ? 34 : 24) / s, gap * (tap ? .6 : .48)), 9 / s); };
  const nearest = p => { let b = 0; pz.dots.forEach((q, i) => { if (D(q, p) < D(pz.dots[b], p)) b = i; }); return b; };
  const advance = () => { if (st.mode === 'snap') st.log.push({t: 's', i: st.step, from: st.step}); st.step++; hint = false; misses = 0; tell(); };
  const join = (p, tap) => { let any = false; while (st.step < pz.n && reach(p, tap)) { advance(); any = true; } if (any) { keep(); ask(); if (st.step >= pz.n && st.mode === 'snap') setTimeout(() => { if (st.phase === 'join' && st.step >= pz.n) finish(); }, 700); } return any; };

  // ---------- Coloring in
  const makeMask = () => { const m = document.createElement('canvas'); m.width = m.height = 1000; const q = m.getContext('2d', {willReadFrequently: true}); q.lineJoin = q.lineCap = 'round'; details(q, '#000', 5); allLines(q, '#000', 7); const d = q.getImageData(0, 0, 1000, 1000).data; mask = new Uint8Array(1e6); for (let i = 0; i < 1e6; i++) mask[i] = d[i * 4 + 3] > 110 ? 1 : 0; };
  const fill = p => {
    if (!mask) makeMask(); let x = Math.round(p[0]), y = Math.round(p[1]), s = -1; if (x < 0 || y < 0 || x > 999 || y > 999) return false;
    for (let r = 0; r < 16 && s < 0; r++) for (let a = 0; a < 16; a++) { const X = Math.round(x + r * Math.cos(a * .3927)), Y = Math.round(y + r * Math.sin(a * .3927)); if (X >= 0 && Y >= 0 && X < 1000 && Y < 1000 && !mask[Y * 1000 + X]) { s = Y * 1000 + X; break; } }
    if (s < 0) return false;
    const on = new Uint8Array(1e6), q = new Int32Array(1e6); let h = 0, t = 0; q[t++] = s; on[s] = 1;
    while (h < t) { const i = q[h++], X = i % 1000; if (X > 0 && !on[i - 1] && !mask[i - 1]) { on[i - 1] = 1; q[t++] = i - 1; } if (X < 999 && !on[i + 1] && !mask[i + 1]) { on[i + 1] = 1; q[t++] = i + 1; } if (i >= 1000 && !on[i - 1000] && !mask[i - 1000]) { on[i - 1000] = 1; q[t++] = i - 1000; } if (i < 999000 && !on[i + 1000] && !mask[i + 1000]) { on[i + 1000] = 1; q[t++] = i + 1000; } }
    const im = pk.getImageData(0, 0, 1000, 1000), d = im.data, v = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)), put = i => { d[i * 4] = v[0]; d[i * 4 + 1] = v[1]; d[i * 4 + 2] = v[2]; d[i * 4 + 3] = 255; };
    // Color a little way under the lines so that no white edge shows.
    for (let n = 0; n < t; n++) { const i = q[n], X = i % 1000, Y = (i - X) / 1000; put(i); if ((X > 0 && !on[i - 1]) || (X < 999 && !on[i + 1]) || (Y > 0 && !on[i - 1000]) || (Y < 999 && !on[i + 1000])) for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (X + a >= 0 && X + a < 1000 && Y + b >= 0 && Y + b < 1000 && mask[i + b * 1000 + a]) put(i + b * 1000 + a); }
    pk.putImageData(im, 0, 0); return true;
  };
  const snap = () => { const m = document.createElement('canvas'); m.width = m.height = 1000; m.getContext('2d').drawImage(paint, 0, 0); undoPaint.push(m); if (undoPaint.length > 8) undoPaint.shift(); };
  const dab = (a, b) => { pk.save(); pk.lineCap = 'round'; pk.globalCompositeOperation = tool === 'rub' ? 'destination-out' : 'source-over'; pk.strokeStyle = color; pk.lineWidth = (tool === 'rub' ? 52 : 30) / Math.sqrt(view.z); pk.beginPath(); pk.moveTo(a[0], a[1]); pk.lineTo(b[0] + .01, b[1]); pk.stroke(); pk.restore(); };

  // ---------- Fingers, pens and mice. Two fingers move and zoom the paper.
  const pointers = new Map(); let pinch = null;
  const cancelStroke = () => { if (!finger) return; if (finger.free) { st.log = st.log.filter(h => h !== finger.free); st.step = finger.free.from; tell(); } if (finger.brush) { const m = undoPaint.pop(); pk.clearRect(0, 0, 1000, 1000); pk.drawImage(m, 0, 0); } finger = null; };
  c.addEventListener('pointerdown', e => {
    e.preventDefault(); try { c.setPointerCapture(e.pointerId); } catch {} pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 2) { cancelStroke(); const [a, b] = [...pointers.values()]; pinch = {d: D(a, b) || 1, z: view.z, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], x: view.x, y: view.y}; ask(); return; }
    if (pointers.size > 2 || e.button > 0) return; const p = at(e);
    if (st.phase === 'color') { if (tool === 'fill') { finger = {tap: p, sx: e.clientX, sy: e.clientY}; return; } snap(); finger = {brush: true, last: p, at: p}; dab(p, p); ask(); return; }
    if (st.mode === 'free') { const f = {t: 'f', p: [p.map(v => Math.round(v * 10) / 10)], from: st.step}; st.log.push(f); finger = {free: f, at: p}; join(p, false); ask(); return; }
    finger = {at: p, down: p, hit: false, band: st.step > 0 && D(p, pz.dots[st.step - 1]) < 60 / px()}; if (st.step < pz.n && D(p, pz.dots[st.step]) < D(p, pz.dots[nearest(p)]) + 6 / px() && join(p, true)) { finger.hit = finger.band = true; } ask();
  });
  c.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return; pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && pointers.size >= 2) { const [a, b] = [...pointers.values()], r = c.getBoundingClientRect(), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], z = Math.min(6, Math.max(1, pinch.z * D(a, b) / pinch.d)), f = z / pinch.z; view.z = z; view.x = m[0] - r.left - (pinch.m[0] - r.left - pinch.x) * f; view.y = m[1] - r.top - (pinch.m[1] - r.top - pinch.y) * f; clamp(); ask(); return; }
    if (!finger) return; const all = e.getCoalescedEvents ? e.getCoalescedEvents() : []; 
    for (const v of all.length ? all : [e]) { const p = at(v); if (finger.brush) { dab(finger.last, p); finger.last = p; } else if (finger.free) { const l = finger.free.p.at(-1); if (D(l, p) * px() > 2.5) { finger.free.p.push(p.map(v => Math.round(v * 10) / 10)); join(p, false); } } else if (!finger.tap && st.phase === 'join') { finger.at = p; if (join(p, false)) finger.hit = finger.band = true; } }
    ask();
  });
  const up = e => {
    if (!pointers.delete(e.pointerId)) return; if (pinch) { if (pointers.size < 2) pinch = null; finger = null; return; } const f = finger; finger = null; if (!f) return;
    if (e.type === 'pointercancel') { if (f.brush) keepPaint(); ask(); return; }
    if (f.tap) { if (Math.hypot(e.clientX - f.sx, e.clientY - f.sy) < 24) { snap(); if (fill(f.tap)) keepPaint(); else undoPaint.pop(); } }
    else if (f.brush) keepPaint();
    else if (f.free) { keep(); follow(); }
    else { const i = nearest(f.at); if (!f.hit && st.step < pz.n && i !== st.step && i !== st.step - 1 && D(pz.dots[i], f.at) < 34 / px()) { wobble = {i, t: performance.now()}; say(`That's ${i + 1}. Find ${st.step + 1}.`); if (++misses >= 2) hint = true; } if (f.hit) follow(); }
    ask();
  };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  c.addEventListener('wheel', e => { e.preventDefault(); const p = at(e), b = c.getBoundingClientRect(); view.z = Math.min(6, Math.max(1, view.z * Math.exp(-e.deltaY * .002))); view.x = e.clientX - b.left - p[0] * px(); view.y = e.clientY - b.top - p[1] * px(); clamp(); ask(); }, {passive: false});

  // ---------- Saving. A PDF is one page holding the picture; paper size follows the reader's region.
  let saver = null;
  const canUse = window.claude && typeof window.claude.use === 'function';
  if (canUse) window.claude.use('downloads').then(d => { saver = d && (f => d.save(f)); $('save').hidden = !saver; }).catch(() => {});
  else { saver = async ({filename, data}) => { const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3); }; $('save').hidden = false; }
  const wrap = (q, text, x, y, w, lh) => { let l = ''; for (const s of text.split(' ')) { if (l && q.measureText(l + ' ' + s).width > w) { q.fillText(l, x, y); y += lh; l = s; } else l = l ? l + ' ' + s : s; } q.fillText(l, x, y); return y + lh; };
  const page = blank => {
    const us = /-(US|CA|MX|PH|CO|CL|VE)\b/i.test(navigator.language || '') || navigator.language === 'en', w = us ? 1700 : 1654, h = us ? 2200 : 2339, m = document.createElement('canvas'); m.width = w; m.height = h; const q = m.getContext('2d'); q.fillStyle = '#fff'; q.fillRect(0, 0, w, h);
    const s = (w - 160) / 1000; q.save(); q.translate(80, blank ? 330 : (h - 1000 * s) / 2); q.scale(s, s); picture(q, blank); q.restore();
    if (blank) {
      q.fillStyle = INK; q.textBaseline = 'alphabetic'; q.textAlign = 'left'; q.font = '600 88px Fredoka, "Trebuchet MS", sans-serif'; q.fillText(`1 to ${pz.n}`, 110, 170); q.font = '400 36px Andika, "Trebuchet MS", sans-serif'; q.fillText('Name', w - 720, 168); q.fillRect(w - 610, 170, 500, 4);
      wrap(q, pz.n <= 20 ? `Start at the yellow dot. After ${pz.n}, go back to 1.` : 'Ringed dot: start a new line. Square: go back to the last ringed dot, then lift your pencil. Triangle: stop and lift your pencil.', 110, 240, w - 220, 48);
      q.textAlign = 'center'; q.fillText(pz.n <= 20 ? 'All joined? Color it in!' : 'All joined? Add your own details and color it in!', w / 2, h - 90);
    }
    return {m, pt: us ? [612, 792] : [595.28, 841.89]};
  };
  const blob = (m, t, q) => new Promise(r => m.toBlob(r, t, q));
  const pdf = async ({m, pt}) => {
    const jpg = new Uint8Array(await (await blob(m, 'image/jpeg', .93)).arrayBuffer()), parts = [], off = []; let n = 0; const enc = new TextEncoder(), add = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); n += b.length; }, obj = x => { off.push(n); add(`${off.length} 0 obj\n${x}`); };
    const cs = `q ${pt[0]} 0 0 ${pt[1]} 0 0 cm /I Do Q`; add('%PDF-1.4\n'); obj('<</Type/Catalog/Pages 2 0 R>>\nendobj\n'); obj('<</Type/Pages/Kids[3 0 R]/Count 1>>\nendobj\n'); obj(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${pt[0]} ${pt[1]}]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>\nendobj\n`);
    obj(`<</Type/XObject/Subtype/Image/Width ${m.width}/Height ${m.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>\nstream\n`); add(jpg); add('\nendstream\nendobj\n'); obj(`<</Length ${cs.length}>>\nstream\n${cs}\nendstream\nendobj\n`);
    const x = n; add(`xref\n0 6\n0000000000 65535 f \n${off.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`); return new Blob(parts, {type: 'application/pdf'});
  };
  const image = () => { const m = document.createElement('canvas'); m.width = m.height = 1600; const q = m.getContext('2d'); q.fillStyle = '#fff'; q.fillRect(0, 0, 1600, 1600); q.scale(1.6, 1.6); picture(q, false); return blob(m, 'image/png'); };
  const NOTE = 'To print, save a PDF, then open it and choose print.';
  const save = async (filename, make) => { try { $('s-note').textContent = 'Getting it ready…'; await saver({filename, data: await make()}); $('d-save').close(); } catch (e) { $('s-note').textContent = e && e.code === 'declined' ? NOTE : e && e.code === 'rate_limited' ? 'Please wait a moment, then try again.' : 'Saving does not work here. Try opening this page in a web browser.'; } };
  $('save').onclick = () => { $('s-note').textContent = NOTE; $('d-save').showModal(); };
  $('s-blank').onclick = () => save(`mystery-dots-1-to-${pz.n}.pdf`, () => pdf(page(true)));
  $('s-pdf').onclick = () => save('my-dot-picture.pdf', () => pdf(page(false)));
  $('s-png').onclick = () => save('my-dot-picture.png', image);

  // ---------- Buttons
  document.querySelectorAll('.crayon').forEach(b => b.onclick = () => start(+b.dataset.n));
  document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
  $('go').onclick = resume; $('back').onclick = () => { keep(); show(false); };
  const mode = m => { st.mode = m; store.set('dots.mode', m); hint = false; keep(); ui(); ask(); if (m === 'snap' && st.step >= pz.n) finish(); };
  $('m-snap').onclick = () => mode('snap'); $('m-free').onclick = () => mode('free');
  $('hint').onclick = () => { hint = true; follow(); ask(); }; $('done').onclick = finish;
  $('zoom').onclick = () => { if (view.z > 1.05) { view.z = 1; clamp(); } else lookAt(st.phase === 'join' ? pz.dots[Math.min(st.step, pz.n - 1)] : [500, 500], st.phase === 'join' ? closeUp() : 2); ask(); };
  $('undo').onclick = () => {
    if (st.phase === 'color') { const m = undoPaint.pop(); if (m) { pk.clearRect(0, 0, 1000, 1000); pk.drawImage(m, 0, 0); keepPaint(); } }
    else { const h = st.log.pop(); if (h) { st.step = h.from; hint = false; keep(); tell(); follow(); } } ask();
  };
  $('new').onclick = () => st.log.length && st.phase === 'join' || st.phase === 'color' ? $('d-new').showModal() : start(pz.n);
  $('n-yes').onclick = () => { $('d-new').close(); start(pz.n); };
  for (const [id, t] of [['t-fill', 'fill'], ['t-brush', 'brush'], ['t-rub', 'rub']]) $(id).onclick = () => { tool = t; ui(); };
  $('pal').onclick = e => { const b = e.target.closest('button'); if (!b) return; color = b.dataset.k; if (tool === 'rub') tool = 'fill'; ui(); };

  // ---------- The half-finished star on the first screen
  const demo = () => {
    const m = $('sheet'), b = m.clientWidth; if (!b) return; const r = Math.min(3, devicePixelRatio || 1), q = m.getContext('2d'); m.width = m.height = b * r; q.scale(b * r / 1000, b * r / 1000);
    const a = pz, s = st; pz = PUZZLE.make('star', 11, 10); st = {phase: 'join', step: 6, log: [0, 1, 2, 3, 4, 5].map(i => ({t: 's', i}))}; picture(q, false); pz = a; st = s;
  };
  const demoSizer = new ResizeObserver(demo); demoSizer.observe($('sheet'));
  if (document.fonts) Promise.all(['700 20px Andika', '400 20px Andika', '600 20px Fredoka'].map(f => document.fonts.load(f))).then(() => { demo(); ask(); }).catch(() => {});
  show(false);
}
