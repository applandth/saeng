'use strict';
/* จัดแนวภาพถือมือด้วยจุดเด่นที่ตรงกัน วิธีเดียวกับ Match.kt ในแอป แก้ที่หนึ่งต้องแก้อีกที่
   ภาพ = { l: Uint8Array แสง 0–255, w, h } ผล H (3×3 แถวก่อน): จุดในเฟรมแรก → จุดในเฟรมนี้ */
const Match = (() => {
  const R = 5, N = (2 * R + 1) ** 2;
  const quarter = m => m.q ||= (() => { const W = m.w >> 2, H = m.h >> 2, l = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) s += m.l[(y * 4 + j) * m.w + x * 4 + i]; l[y * W + x] = s / 16; } return { l, w: W, h: H }; })();
  function corners(m) {
    if (m.p) return m.p; const { l, w, h } = m, cell = Math.max(8, Math.floor(Math.max(w, h) / 24)), best = new Map, e = R + 3;
    for (let y = e; y < h - e; y += 2) for (let x = e; x < w - e; x += 2) {
      let a = 0, b = 0, c = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const o = (y + j) * w + x + i, gx = l[o + 1] - l[o - 1], gy = l[o + w] - l[o - w]; a += gx * gx; b += gx * gy; c += gy * gy; }
      const k = (a + c) / 2 - Math.sqrt((a - c) ** 2 / 4 + b * b); if (k > 900) { const q = Math.floor(y / cell) * 1000 + Math.floor(x / cell); if (k > (best.get(q)?.[0] || 0)) best.set(q, [k, x, y]); }
    }
    return m.p = [...best.values()].sort((a, b) => b[0] - a[0]).slice(0, 320).map(v => [v[1], v[2]]);
  }
  function zncc(a, ax, ay, b, bx, by) {
    if (bx < R || by < R || bx >= b.w - R || by >= b.h - R) return -1; let sa = 0, sb = 0, aa = 0, bb = 0, ab = 0;
    for (let j = -R; j <= R; j++) { const p = (ay + j) * a.w + ax, q = (by + j) * b.w + bx; for (let i = -R; i <= R; i++) { const u = a.l[p + i], v = b.l[q + i]; sa += u; sb += v; aa += u * u; bb += v * v; ab += u * v; } }
    const va = aa - sa * sa / N, vb = bb - sb * sb / N; return va < 60 || vb < 60 ? -1 : (ab - sa * sb / N) / Math.sqrt(va * vb);
  }
  const at = (h, x, y) => { const z = h[6] * x + h[7] * y + h[8]; return [(h[0] * x + h[1] * y + h[2]) / z, (h[3] * x + h[4] * y + h[5]) / z]; };
  const err = (h, p) => { const z = h[6] * p[0] + h[7] * p[1] + h[8]; return Math.hypot((h[0] * p[0] + h[1] * p[1] + h[2]) / z - p[2], (h[3] * p[0] + h[4] * p[1] + h[5]) / z - p[3]); };
  function track(a, b, h, rad) {
    const o = []; for (const [px, py] of corners(a)) {
      const g = at(h, px, py), cx = Math.round(g[0]), cy = Math.round(g[1]); let s = -1, bx = 0, by = 0; for (let y = cy - rad; y <= cy + rad; y++) for (let x = cx - rad; x <= cx + rad; x++) { const c = zncc(a, px, py, b, x, y); if (c > s) { s = c; bx = x; by = y; } }
      if (s < .8 || Math.abs(bx - cx) === rad || Math.abs(by - cy) === rad) continue; const sub = (m, n) => { const d = m + n - 2 * s; return d < -1e-9 ? Math.min(.5, Math.max(-.5, (m - n) / (2 * d))) : 0; }, z = (x, y) => zncc(a, px, py, b, x, y);
      o.push([px, py, bx + sub(z(bx - 1, by), z(bx + 1, by)), by + sub(z(bx, by - 1), z(bx, by + 1))]);
    } return o;
  }
  function similar(p) {
    const n = p.length, m = [0, 1, 2, 3].map(k => p.reduce((s, v) => s + v[k], 0) / n); let c = 0, s = 0, q = 0; for (const v of p) { const ax = v[0] - m[0], ay = v[1] - m[1], bx = v[2] - m[2], by = v[3] - m[3]; c += ax * bx + ay * by; s += ax * by - ay * bx; q += ax * ax + ay * ay; }
    if (q < 25) return null; const a = c / q, b = s / q; return [a, -b, m[2] - a * m[0] + b * m[1], b, a, m[3] - b * m[0] - a * m[1], 0, 0, 1];
  }
  const mul = (a, b) => Array.from({ length: 9 }, (_, k) => { const i = k / 3 | 0, j = k % 3; return a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; });
  const inv = ([a, b, c, d, e, f, g, h, i]) => { const q = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g); return [e * i - f * h, c * h - b * i, b * f - c * e, f * g - d * i, a * i - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d].map(x => x / q); };
  function persp(p, w, h) {
    const k = 2 / Math.max(w, h), cx = w / 2, cy = h / 2, m = Array.from({ length: 8 }, () => new Float64Array(9)), row = r => { for (let i = 0; i < 8; i++) for (let j = 0; j < 9; j++) m[i][j] += r[i] * r[j]; };
    for (const v of p) { const x = (v[0] - cx) * k, y = (v[1] - cy) * k, u = (v[2] - cx) * k, z = (v[3] - cy) * k; row([x, y, 1, 0, 0, 0, -u * x, -u * y, u]); row([0, 0, 0, x, y, 1, -z * x, -z * y, z]); }
    for (let i = 0; i < 8; i++) { let b = i; for (let j = i + 1; j < 8; j++) if (Math.abs(m[j][i]) > Math.abs(m[b][i])) b = j; if (Math.abs(m[b][i]) < 1e-9) return null; [m[i], m[b]] = [m[b], m[i]]; for (let j = 0; j < 8; j++) if (j !== i) { const f = m[j][i] / m[i][i]; for (let c = i; c < 9; c++) m[j][c] -= f * m[i][c]; } }
    const n = m.map((r, i) => r[8] / r[i]); n.push(1); const o = mul(mul([1 / k, 0, cx, 0, 1 / k, cy, 0, 0, 1], n), [k, 0, -cx * k, 0, k, -cy * k, 0, 0, 1]); return o.map(x => x / o[8]);
  }
  function robust(p, tol, w, h, full) {
    if (p.length < 8) return null; let seed = 12345; const rnd = n => { seed = Math.imul(seed, 1103515245) + 12345 | 0; return (seed >>> 16) % n; }, M = Math.max(w, h); let t = null, n = 0;
    for (let i = 0; i < 240; i++) { const a = p[rnd(p.length)], b = p[rnd(p.length)]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) > M * .15) { const s = similar([a, b]); if (s && Math.abs(Math.hypot(s[0], s[3]) - 1) < .12) { const k = p.reduce((c, q) => c + (err(s, q) < tol), 0); if (k > n) { n = k; t = s; } } } }
    if (!t || n < Math.max(8, Math.floor(p.length * 3 / 10))) return null; let use = p.filter(q => err(t, q) < tol); for (let k = 0; k < 4; k++) { t = similar(use) || t; use = p.filter(q => err(t, q) < tol); if (use.length < 8) return null; }
    if (full && use.length >= 24) { let q = use, g = null; for (let k = 0; k < 4; k++) { g = persp(q, w, h); if (!g) break; q = p.filter(v => err(g, v) < 1); if (q.length < 24) { g = null; break; } } if (g && [[0, 0], [w, 0], [0, h], [w, h]].every(([x, y]) => { const a = at(g, x, y), b = at(t, x, y); return Math.hypot(a[0] - b[0], a[1] - b[1]) < M * .03; })) return { h: g, pts: q.length }; }
    return { h: t, pts: use.length };
  }
  const scaled = (h, z) => { const o = (z - 1) / 2; return mul(mul([z, 0, o, 0, z, o, 0, 0, 1], h), [1 / z, 0, -o / z, 0, 1 / z, -o / z, 0, 0, 1]); };
  function find(a, b, dx = 0, dy = 0) {
    const qa = quarter(a), qb = quarter(b), c = robust(track(qa, qb, [1, 0, dx / 4, 0, 1, dy / 4, 0, 0, 1], 6), 1.2, qa.w, qa.h, false), h = c ? scaled(c.h, 4) : [1, 0, dx, 0, 1, dy, 0, 0, 1];
    const f = robust(track(a, b, h, c ? 4 : 7), 3, a.w, a.h, true); return f && (robust(track(a, b, f.h, 2), 1.5, a.w, a.h, true) || f);
  }
  const toFull = (h, zx, zy) => mul(mul([zx, 0, zx / 2, 0, zy, zy / 2, 0, 0, 1], h), [1 / zx, 0, -.5, 0, 1 / zy, -.5, 0, 0, 1]);
  function overlap(hs, w, h) { let [x0, y0, x1, y1] = [0, 0, 1, 1]; for (const m of hs) { const i = inv(m), a = at(i, 0, 0), b = at(i, w, 0), c = at(i, 0, h), d = at(i, w, h); x0 = Math.max(x0, a[0] / w, c[0] / w); y0 = Math.max(y0, a[1] / h, b[1] / h); x1 = Math.min(x1, b[0] / w, d[0] / w); y1 = Math.min(y1, c[1] / h, d[1] / h); } return [Math.min(x0, .2), Math.min(y0, .2), Math.max(x1, .8), Math.max(y1, .8)]; }
  return { quarter, find, toFull, overlap, at };
})();
