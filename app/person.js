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
/* ภาพสดเรียกผ่าน Worker หน้าจอจึงไม่สะดุด */
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) { let p = null; const go = fetch('person.bin').then(r => r.arrayBuffer()).then(b => p = new Person(b)); self.onmessage = async e => { try { await go; self.postMessage(Person.mask(p, e.data.px, e.data.turn)); } catch { self.postMessage(undefined); } }; }
