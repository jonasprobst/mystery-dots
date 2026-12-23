// Turns a picture into a numbered puzzle with exactly n dots, and finds a clear spot for every number.
const PUZZLE = (() => {
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  // Smooth curve through the points; it bends sharply only at corner points.
  const smooth = (pts, closed, step = 16) => {
    const n = pts.length,
      out = [],
      at = i => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
    const tan = i => {
      const p = at(i);
      if (p[2] || (!closed && (i === 0 || i === n - 1))) return null;
      const a = at(i - 1),
        b = at(i + 1);
      return [b[0] - a[0], b[1] - a[1]];
    };
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = at(i),
        b = at(i + 1),
        L = dist(a, b),
        lim = t => {
          if (!t) return null;
          const m = Math.hypot(...t) || 1,
            s = L / m;
          return [t[0] * s, t[1] * s];
        };
      let u = lim(tan(i)),
        v = lim(tan(closed ? (i + 1) % n : i + 1));
      const c = [b[0] - a[0], b[1] - a[1]];
      if (!u && !v) u = v = c;
      else {
        if (!u) u = [1.5 * c[0] - 0.5 * v[0], 1.5 * c[1] - 0.5 * v[1]];
        if (!v) v = [1.5 * c[0] - 0.5 * u[0], 1.5 * c[1] - 0.5 * u[1]];
      }
      for (let k = 0; k < step; k++) {
        const t = k / step,
          t2 = t * t,
          t3 = t2 * t,
          h = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, -2 * t3 + 3 * t2, t3 - t2];
        out.push([0, 1].map(j => h[0] * a[j] + h[1] * u[j] + h[2] * b[j] + h[3] * v[j]));
      }
    }
    if (!closed) out.push(at(n - 1).slice(0, 2));
    return out;
  };
  const off = (p, a, b) => {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
  };

  // Pick n points over all lines: always split where the drawing is furthest from the curve.
  const choose = (chains, n) => {
    const sets = chains.map(({ line, closed }) => {
      const N = line.length;
      if (!closed) return [0, N - 1];
      let k = 0;
      for (let i = 0; i < N; i++) if (dist(line[i], line[0]) > dist(line[k], line[0])) k = i;
      return [0, k];
    });
    const seg = (c, i, j) => {
      const { line } = chains[c],
        N = line.length,
        a = line[i],
        b = line[j % N],
        m = [];
      let best = 0,
        bi = -1,
        len = 0;
      for (let k = i + 1; k <= j; k++) len += dist(line[(k - 1) % N], line[k % N]);
      let run = 0;
      for (let k = i + 1; k < j; k++) {
        const p = line[k % N],
          d = off(p, a, b);
        if (d > best) {
          best = d;
          bi = k;
        }
        run += dist(line[(k - 1) % N], p);
        if (m[0] === undefined && run >= len / 2) m[0] = k;
      }
      if (best < 2.5 || bi < 0) bi = m[0] ?? -1;
      const gap = bi < 0 ? 0 : Math.min(dist(line[bi % N], a), dist(line[bi % N], b));
      return { c, i, j, k: bi, s: bi < 0 ? -1 : gap < 13 ? best * 0.02 : best + len * 0.055 };
    };
    let q = [];
    sets.forEach((s, c) => {
      const N = chains[c].line.length;
      for (let i = 0; i < s.length - (chains[c].closed ? 0 : 1); i++)
        q.push(seg(c, s[i], i + 1 < s.length ? s[i + 1] : N));
    });
    let count = sets.reduce((a, s) => a + s.length, 0);
    while (count < n) {
      let b = 0;
      for (let i = 1; i < q.length; i++) if (q[i].s > q[b].s) b = i;
      const e = q[b];
      if (e.k < 0) break;
      q.splice(b, 1, seg(e.c, e.i, e.k), seg(e.c, e.k, e.j));
      sets[e.c].push(e.k);
      count++;
    }
    return sets.map((s, c) => s.sort((a, b) => a - b).map(i => chains[c].line[i]));
  };

  const box = (p, q, w, h) =>
    Math.hypot(Math.max(0, Math.abs(p[0] - q[0]) - w / 2), Math.max(0, Math.abs(p[1] - q[1]) - h / 2));
  const place = (dots, segs, marks, fs, r) => {
    const near = dots.map((p, i) => dots.map((_, j) => j).filter(j => j !== i && dist(p, dots[j]) < fs * 5.5));
    const C = dots.map((p, i) => {
      const w = fs * 0.6 * String(i + 1).length,
        h = fs * 0.76,
        sg = segs.filter(([a, b]) => off(p, dots[a], dots[b]) < fs * 3),
        mk = marks.filter(m => dist(m, p) < fs * 4 + m[2]),
        l = [];
      for (let a = 0; a < 360; a += 15)
        for (const g of [0.16, 0.36, 0.66, 1.1]) {
          const c = Math.cos((a * Math.PI) / 180),
            s = Math.sin((a * Math.PI) / 180),
            d =
              Math.min(w / 2 / Math.max(Math.abs(c), 1e-6), h / 2 / Math.max(Math.abs(s), 1e-6)) +
              r +
              g * fs +
              (dots.ring.has(i) ? r * 0.8 : 0),
            q = [p[0] + c * d, p[1] + s * d];
          let k = g * 12;
          const own = box(p, q, w, h);
          for (const j of near[i]) {
            const e = box(dots[j], q, w, h);
            if (e < r + fs * 0.12) k += 90;
            if (e < own + fs * 0.3) k += 25 + ((own + fs * 0.3 - e) * 60) / fs;
          }
          for (const [u, v] of sg) {
            let m = 1e9;
            for (let t = 0; t <= 14; t++)
              m = Math.min(
                m,
                box(
                  [
                    dots[u][0] + ((dots[v][0] - dots[u][0]) * t) / 14,
                    dots[u][1] + ((dots[v][1] - dots[u][1]) * t) / 14,
                  ],
                  q,
                  w,
                  h,
                ),
              );
            if (m < fs * 0.1) k += 9;
          }
          for (const m of mk) if (box(m, q, w, h) < m[2] + fs * 0.1) k += 14;
          if (q[0] - w / 2 < 8 || q[0] + w / 2 > 992 || q[1] - h / 2 < 8 || q[1] + h / 2 > 992) k += 120;
          l.push({ k, x: q[0], y: q[1], w, h });
        }
      return l.sort((a, b) => a.k - b.k).slice(0, 60);
    });
    const pick = C.map(() => 0),
      hit = (a, b) => {
        const x = (a.w + b.w) / 2 + fs * 0.2 - Math.abs(a.x - b.x),
          y = (a.h + b.h) / 2 + fs * 0.16 - Math.abs(a.y - b.y);
        return x > 0 && y > 0 ? 70 + (x * y) / fs : 0;
      };
    const cost = (i, c) => {
      let k = c.k;
      for (const j of near[i]) k += hit(c, C[j][pick[j]]);
      return k;
    };
    for (let it = 0; it < 12; it++) {
      let ch = 0;
      for (let i = 0; i < dots.length; i++) {
        let b = 0,
          bk = 1e9;
        for (let n = 0; n < C[i].length; n++) {
          if (C[i][n].k >= bk) break;
          const k = cost(i, C[i][n]);
          if (k < bk) {
            bk = k;
            b = n;
          }
        }
        if (b !== pick[i]) {
          pick[i] = b;
          ch++;
        }
      }
      if (!ch) break;
    }
    return {
      labels: C.map((c, i) => ({ x: c[pick[i]].x, y: c[pick[i]].y })),
      bad: C.filter((c, i) => cost(i, c[pick[i]]) >= 65).length,
    };
  };

  // Number size and dot size for each level.
  const SIZE = { 10: [46, 12], 20: [37, 10.5], 40: [27, 8] };
  const make = (name, seed, n) => {
    const pic = PICTURES.build(name, seed),
      [fs, r] = SIZE[n];
    let all = pic.chains.map(c => ({ closed: c.closed, line: smooth(c.pts, c.closed) }));
    // Up to 20 dots only the outline is numbered. Above that, inner lines are numbered too, as far as the dots allow.
    const len = c => {
      let L = 0;
      for (let i = 1; i < c.line.length; i++) L += dist(c.line[i], c.line[i - 1]);
      return L;
    };
    let use = [all[0]];
    const rest = [];
    if (n > 20) {
      let budget = n * 0.42;
      for (const c of all.slice(1)) {
        const need = Math.max(c.closed ? 4 : 2, len(c) / 85);
        if (need <= budget && len(c) > fs * 5) {
          use.push(c);
          budget -= need;
        } else rest.push(c);
      }
    } else rest.push(...all.slice(1));
    // An inner line that ends on the outline stops just short of it, so two dots never sit on top of each other.
    const ends = [];
    for (const c of use.slice(1))
      if (!c.closed) {
        const clear = q => use.every(o => o === c || o.line.every(s => dist(s, q) > r * 2.6 + 2)),
          l = c.line.slice(),
          max = l.length * 0.3;
        let a = 0,
          b = 0;
        while (a < max && !clear(l[a])) a++;
        while (b < max && !clear(l[l.length - 1 - b])) b++;
        const cut = l.slice(a, l.length - b);
        ends.push([cut[0], l[0]], [cut.at(-1), l.at(-1)]);
        c.line = cut;
      }
    for (const c of rest) if (!c.closed) ends.push([c.line[0], c.line[0]], [c.line.at(-1), c.line.at(-1)]);
    const got = choose(use, n),
      dots = [],
      lines = [],
      segs = [];
    dots.ring = new Set();
    // Inner lines are numbered first and the outline last, so the picture stays a mystery for longer.
    const order = [...use.keys()].slice(1).concat(0);
    order.forEach(c => {
      const p = got[c];
      const a = dots.length;
      dots.ring.add(a);
      p.forEach((q, i) => {
        dots.push(q);
        if (i) segs.push([a + i - 1, a + i]);
      });
      if (use[c].closed) segs.push([dots.length - 1, a]);
      lines.push({ from: a, to: dots.length - 1, closed: use[c].closed });
    });
    // When the picture is finished, short joins close those gaps again. That keeps the color from leaking.
    const joins = [],
      foot = (q, a, b) => {
        const dx = b[0] - a[0],
          dy = b[1] - a[1],
          t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
        return [a[0] + t * dx, a[1] + t * dy];
      };
    for (const [from, was] of ends) {
      let best = null;
      for (const [i, j] of segs) {
        const f = foot(was, dots[i], dots[j]);
        if (dist(from, f) > 3 && (!best || dist(was, f) < dist(was, best))) best = f;
      }
      if (best && dist(was, best) < (n <= 20 ? 45 : 24)) joins.push([from, best]);
      else if (dist(from, was) > 1) joins.push([from, was]);
    }
    const deco = pic.deco
      .concat(rest.map(c => [c.closed ? 'P' : 'L', c.line]))
      .map(e =>
        typeof e[1] === 'number'
          ? e
          : e[0] === 'P' || e[0] === 'L'
            ? [e[0].toLowerCase(), e[1]]
            : [e[0], smooth(e[1], e[0] === 'p', 8)],
      );
    const marks = [];
    if (n <= 20)
      for (const e of deco)
        if (typeof e[1] === 'number') e[0] === 'd' || e[3] < 40 ? marks.push([e[1], e[2], e[3]]) : circle(e, marks);
        else for (let i = 0; i < e[1].length; i += 2) marks.push([e[1][i][0], e[1][i][1], 2]);
    const L = place(dots, segs, marks, fs, r);
    return {
      name,
      seed,
      n,
      dots: dots.map(p => [p[0], p[1]]),
      labels: L.labels,
      bad: L.bad,
      lines,
      joins,
      deco,
      fs,
      r,
    };
  };
  const circle = (e, m) => {
    for (let i = 0; i < 16; i++) m.push([e[1] + e[3] * Math.cos(i * 0.3927), e[2] + e[3] * Math.sin(i * 0.3927), 2]);
  };
  return { make, LEVELS: Object.keys(SIZE).map(Number) };
})();
if (typeof module !== 'undefined') module.exports = PUZZLE;
