'use strict';
// หาตัวคนในภาพแบบออฟไลน์: ตัวรันเล็กๆ สำหรับโมเดล person.bin (แปลงจาก MediaPipe Selfie Segmentation ของ Google, Apache-2.0)
// ชั้นคำนวณเหมือน Person.kt ทุกอย่าง แก้ที่หนึ่งต้องแก้อีกที่
class Person {
  constructor(buf) {
    const dv = new DataView(buf), n = dv.getUint32(0, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), h = new Uint16Array(buf, 4 + n); this.in = j.in; this.out = j.out;
    const f = x => { const s = x & 0x8000 ? -1 : 1, e = x >> 10 & 31, m = x & 1023; return e ? s * 2 ** (e - 15) * (1 + m / 1024) : s * 2 ** -14 * m / 1024; };
    const get = a => { const o = new Float32Array(a[1].reduce((x, y) => x * y, 1)); for (let i = 0; i < o.length; i++) o[i] = f(h[a[0] + i]); return o; };
    this.ops = j.ops.map(o => ({ ...o, W: o.w && get(o.w), B: o.b && get(o.b), ws: o.w?.[1] })); const last = new Map(); this.ops.forEach((o, i) => o.i.forEach(x => last.set(x, i))); this.last = last;
  }
  /** rgb = Float32Array 256×256×3 ค่า 0..1 แถวบนก่อน → ความน่าจะเป็นว่าเป็นคน 256×256 */
  run(rgb) {
    const T = new Map([[this.in, { d: rgb, h: 256, w: 256, c: 3 }]]);
    this.ops.forEach((o, k) => { const a = T.get(o.i[0]), [, H, W, C] = o.s, d = new Float32Array(H * W * C), x = a.d, N = d.length;
      switch (o.o) {
        case 'RELU': for (let i = 0; i < N; i++) d[i] = x[i] > 0 ? x[i] : 0; break;
        case 'HARD_SWISH': for (let i = 0; i < N; i++) { const v = x[i]; d[i] = v <= -3 ? 0 : v >= 3 ? v : v * (v + 3) / 6; } break;
        case 'LOGISTIC': for (let i = 0; i < N; i++) d[i] = 1 / (1 + Math.exp(-x[i])); break;
        case 'ADD': case 'MUL': { let p = a, q = T.get(o.i[1]); if (p.d.length < q.d.length) [p, q] = [q, p]; const P = p.d, Q = q.d, one = q.d.length === C, mul = o.o === 'MUL'; for (let i = 0; i < N; i++) { const v = one ? Q[i % C] : Q[i]; d[i] = mul ? P[i] * v : P[i] + v; } break; }
        case 'AVERAGE_POOL_2D': { const [kh, kw] = o.k, [sh, sw] = o.st; for (let y = 0; y < H; y++) for (let z = 0; z < W; z++) { const o0 = (y * W + z) * C; let n = 0; for (let j = y * sh; j < Math.min(a.h, y * sh + kh); j++) for (let i = z * sw; i < Math.min(a.w, z * sw + kw); i++) { const s = (j * a.w + i) * C; for (let c = 0; c < C; c++) d[o0 + c] += x[s + c]; n++; } for (let c = 0; c < C; c++) d[o0 + c] /= n; } break; }
        case 'RESIZE_BILINEAR': { const ky = a.h / H, kx = a.w / W; for (let y = 0; y < H; y++) { const fy = Math.max(0, (y + .5) * ky - .5), y0 = Math.floor(fy), y1 = Math.min(a.h - 1, y0 + 1), v = fy - y0; for (let z = 0; z < W; z++) { const fx = Math.max(0, (z + .5) * kx - .5), x0 = Math.floor(fx), x1 = Math.min(a.w - 1, x0 + 1), u = fx - x0, p = (y0 * a.w + x0) * C, q = (y0 * a.w + x1) * C, r = (y1 * a.w + x0) * C, s = (y1 * a.w + x1) * C, t = (y * W + z) * C; for (let c = 0; c < C; c++) d[t + c] = (x[p + c] * (1 - u) + x[q + c] * u) * (1 - v) + (x[r + c] * (1 - u) + x[s + c] * u) * v; } } break; }
        case 'CONV_2D': { const [, kh, kw, ic] = o.ws, [sh, sw] = o.st, w = o.W, b = o.B, py = o.same ? Math.max(0, (H - 1) * sh + kh - a.h) >> 1 : 0, px = o.same ? Math.max(0, (W - 1) * sw + kw - a.w) >> 1 : 0;
          for (let y = 0; y < H; y++) for (let z = 0; z < W; z++) { const t = (y * W + z) * C; for (let c = 0; c < C; c++) { let s = b[c]; for (let j = 0; j < kh; j++) { const Y = y * sh - py + j; if (Y < 0 || Y >= a.h) continue; for (let i = 0; i < kw; i++) { const X = z * sw - px + i; if (X < 0 || X >= a.w) continue; const p = (Y * a.w + X) * ic, q = ((c * kh + j) * kw + i) * ic; for (let m = 0; m < ic; m++) s += x[p + m] * w[q + m]; } } d[t + c] = s; } } break; }
        case 'DEPTHWISE_CONV_2D': { const [, kh, kw] = o.ws, [sh, sw] = o.st, w = o.W, b = o.B, py = o.same ? Math.max(0, (H - 1) * sh + kh - a.h) >> 1 : 0, px = o.same ? Math.max(0, (W - 1) * sw + kw - a.w) >> 1 : 0;
          for (let y = 0; y < H; y++) for (let z = 0; z < W; z++) { const t = (y * W + z) * C; for (let c = 0; c < C; c++) d[t + c] = b[c]; for (let j = 0; j < kh; j++) { const Y = y * sh - py + j; if (Y < 0 || Y >= a.h) continue; for (let i = 0; i < kw; i++) { const X = z * sw - px + i; if (X < 0 || X >= a.w) continue; const p = (Y * a.w + X) * C, q = (j * kw + i) * C; for (let c = 0; c < C; c++) d[t + c] += x[p + c] * w[q + c]; } } } break; }
        case 'TCONV': { const [oc, kh, kw, ic] = o.ws, w = o.W, sh = H / a.h, sw = W / a.w; for (let i = 0; i < N; i++) d[i] = o.B[i % C]; for (let y = 0; y < a.h; y++) for (let z = 0; z < a.w; z++) { const p = (y * a.w + z) * ic; for (let c = 0; c < oc; c++) for (let j = 0; j < kh; j++) for (let i = 0; i < kw; i++) { const Y = y * sh + j, X = z * sw + i; if (Y >= H || X >= W) continue; const q = ((c * kh + j) * kw + i) * ic; let s = 0; for (let m = 0; m < ic; m++) s += x[p + m] * w[q + m]; d[(Y * W + X) * C + c] += s; } } break; }
        default: throw Error('op ' + o.o);
      }
      T.set(o.r, { d, h: H, w: W, c: C }); o.i.forEach(i => this.last.get(i) === k && T.delete(i)); });
    return T.get(this.out).d;
  }
}
if (typeof module !== 'undefined') module.exports = Person;
/* px = RGBA 256×256 จาก GL (แถวล่างก่อน) → หน้ากาก RGBA แถวล่างก่อน, null = ไม่มีคน */
Person.mask = (p, px, turn) => {
  const n = 256, f = new Float32Array(n * n * 3), at = new Int32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const [sx, sy] = turn === 1 ? [y, n - 1 - x] : turn === 2 ? [n - 1 - x, n - 1 - y] : turn === 3 ? [n - 1 - y, x] : [x, y], i = y * n + x, s = (n - 1 - sy) * n + sx; at[i] = s; for (let c = 0; c < 3; c++) f[i * 3 + c] = px[s * 4 + c] / 255; }
  const r = p.run(f), o = new Uint8Array(n * n * 4); let on = 0; for (let i = 0; i < r.length; i++) { if (r[i] > .5) on++; o.fill(r[i] * 255, at[i] * 4, at[i] * 4 + 4); } return on < n * n / 70 ? null : o;
};
/* ตัดสิ่งที่ผู้ใช้แตะออกจากฉาก (คู่กับ Subject.kt แก้ที่หนึ่งต้องแก้อีกที่)
   px = RGBA 256×256 แถวล่างก่อน, man = หน้ากากคนหรือ null, tap = [x, y, ขนาด, กว้าง/สูง] พิกัดแถวล่างก่อน
   แตะโดนคน = คนคนนั้น (ไม่รวมคนอื่นที่ไม่ติดกัน) แตะอย่างอื่น = ไล่จากจุดที่แตะไปจนเจอขอบสี คนที่ไม่ได้แตะเป็นฉากหลัง */
const Subject = { mask(px, man, tap) {
  const n = 256, N = 128, o = new Uint8Array(n * n * 4), tx = Math.min(.999, Math.max(0, tap[0])), ty = Math.min(.999, Math.max(0, tap[1]));
  if (man) { let s = 0, c = 0, at = -1, hi = 0; const X = tx * n | 0, Y = ty * n | 0; for (let y = Math.max(0, Y - 4); y <= Math.min(n - 1, Y + 4); y++) for (let x = Math.max(0, X - 4); x <= Math.min(n - 1, X + 4); x++) { const v = man[(y * n + x) * 4]; s += v; c++; if (v > hi) { hi = v; at = y * n + x; } }
    if (s / c > 110) { const q = [at], seen = new Uint8Array(n * n); let area = 0, sure = 0; seen[at] = 1; while (q.length) { const i = q.pop(), x = i % n; area++; if (man[i * 4] > 225) sure++; o.fill(man[i * 4], i * 4, i * 4 + 4); if (x > 0 && !seen[i - 1] && man[i * 4 - 4] > 70) seen[i - 1] = 1, q.push(i - 1); if (x < n - 1 && !seen[i + 1] && man[i * 4 + 4] > 70) seen[i + 1] = 1, q.push(i + 1); if (i >= n && !seen[i - n] && man[(i - n) * 4] > 70) seen[i - n] = 1, q.push(i - n); if (i < n * n - n && !seen[i + n] && man[(i + n) * 4] > 70) seen[i + n] = 1, q.push(i + n); }
      /* ก้อนใหญ่เกินครึ่งภาพแต่ไม่มั่นใจ = ตัวหาคนเดาผิด เช่นทะเลหรือหิน */ if (area > n * n / 2 && sure < area * .8) { man = null; o.fill(0); } else return o; } }
  const M = N * N, c = new Float32Array(M * 3), D = new Float32Array(M), ax = Math.min(1, tap[3]), ay = Math.min(1, 1 / tap[3]), r0 = Math.max(.02, tap[2] * .11), R = tap[2] * 1.7;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; for (let k = 0; k < 3; k++) { const a = (y * 2 * n + x * 2) * 4 + k; c[i * 3 + k] = Math.sqrt((px[a] + px[a + 4] + px[a + n * 4] + px[a + n * 4 + 4]) / 1020); } D[i] = Math.hypot(((x + .5) / N - tx) * ax, ((y + .5) / N - ty) * ay); }
  const d2 = (i, j) => { const a = c[i * 3] - c[j * 3], b = c[i * 3 + 1] - c[j * 3 + 1], e = c[i * 3 + 2] - c[j * 3 + 2]; return a * a + b * b + e * e; }, fg = [], bg = [], seed = new Int8Array(M);
  for (let i = 0; i < M; i++) { const x = i % N, y = i / N | 0; if (D[i] < r0) { seed[i] = 1; fg.push(i); } else if (D[i] > R || man && man[(y * 2 * n + x * 2) * 4] > 150) { seed[i] = -1; bg.push(i); } }
  const some = (l, k) => l.length <= k ? l : Array.from({ length: k }, (_, i) => l[Math.floor(i * l.length / k)]), F = some(fg, 24), B = some(bg, 64);
  /* สีคล้ายจุดที่แตะหรือคล้ายฉากรอบนอกมากกว่ากัน */
  const pr = new Float32Array(M).fill(.5); if (B.length) for (let i = 0; i < M; i++) if (!seed[i]) { let f = 9, b = 9; for (const j of F) f = Math.min(f, d2(i, j)); for (const j of B) b = Math.min(b, d2(i, j)); pr[i] = (b + .002) / (f + b + .004); }
  let m = 0; for (let i = 0; i < M - N; i++) m += d2(i, i + N) + (i % N < N - 1 ? d2(i, i + 1) : 0); const k = 1 / Math.max(2 * m / (2 * M), 1e-4), wx = new Float32Array(M), wy = new Float32Array(M); for (let i = 0; i < M; i++) { if (i % N < N - 1) wx[i] = Math.exp(-d2(i, i + 1) * k * 3) + .003; if (i < M - N) wy[i] = Math.exp(-d2(i, i + N) * k * 3) + .003; }
  const v = new Float32Array(M), g = .02; for (let i = 0; i < M; i++) v[i] = seed[i] > 0 ? 1 : seed[i] < 0 ? 0 : pr[i] * Math.max(0, 1 - D[i] / R);
  for (let t = 0; t < 160; t++) for (let i = 0; i < M; i++) if (!seed[i]) { const x = i % N; let s = g * pr[i], w = g; if (x > 0) { s += wx[i - 1] * v[i - 1]; w += wx[i - 1]; } if (x < N - 1) { s += wx[i] * v[i + 1]; w += wx[i]; } if (i >= N) { s += wy[i - N] * v[i - N]; w += wy[i - N]; } if (i < M - N) { s += wy[i] * v[i + N]; w += wy[i]; } v[i] += 1.75 * (s / w - v[i]); }
  /* เก็บเฉพาะก้อนที่ต่อกับจุดที่แตะ */
  const keep = new Uint8Array(M), q = [...fg]; for (const i of q) keep[i] = 1; while (q.length) { const i = q.pop(), x = i % N; for (const j of [x > 0 ? i - 1 : -1, x < N - 1 ? i + 1 : -1, i - N, i + N]) if (j >= 0 && j < M && !keep[j] && v[j] > .2) { keep[j] = 1; q.push(j); } }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = Math.min(N - 1, Math.max(0, x / 2 - .25)), Y = Math.min(N - 1, Math.max(0, y / 2 - .25)), a = X | 0, b = Y | 0, a1 = Math.min(N - 1, a + 1), b1 = Math.min(N - 1, b + 1), e = X - a, f = Y - b, h = (i) => keep[i] ? Math.min(1, Math.max(0, v[i])) : 0, z = (h(b * N + a) * (1 - e) + h(b * N + a1) * e) * (1 - f) + (h(b1 * N + a) * (1 - e) + h(b1 * N + a1) * e) * f, i = (y * n + x) * 4; o.fill(Math.round(Math.min(1, Math.max(0, (z - .2) / .35)) * 255), i, i + 4); }
  return o; } };
if (typeof module !== 'undefined') module.exports.Subject = Subject;
/* คนและสิ่งที่แตะรวมกัน: m = หน้ากาก who = เจอคนไหม */
Person.find = (p, px, turn, tap) => { const m = Person.mask(p, px, turn); return { m: tap ? Subject.mask(px, m, tap) : m, who: !!m }; };
/* ภาพสดเรียกผ่าน Worker หน้าจอจึงไม่สะดุด */
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope && self.name !== 'coach') { let p = null; const go = fetch('person.bin').then(r => r.arrayBuffer()).then(b => p = new Person(b)); self.onmessage = async e => { try { await go; self.postMessage(Person.find(p, e.data.px, e.data.turn, e.data.tap)); } catch { self.postMessage(undefined); } }; }
