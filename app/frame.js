'use strict';
// ให้คะแนนการจัดเฟรมด้วยโมเดลเล็ก frame.bin (คู่กับ Frame.kt แก้ที่หนึ่งต้องแก้อีกที่) ใช้ Net จาก coach.js
// เป็นงานทดลอง: ไม่มีไฟล์ ไฟล์เสีย หรือไฟล์ไม่มีค่า t = ไม่แนะนำอะไร
class Frame {
  /** ไฟล์ที่ไม่ตรงข้อตกลงจะ throw ตั้งแต่ตรงนี้ ไม่ไปล้มกลางภาพสด */
  constructor(buf) {
    const n = new DataView(buf).getUint32(0, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), N = Frame.N, len = (buf.byteLength - 4 - n) / 2, size = s => s.reduce((a, b) => a * b, 1), fits = a => a && a[0] >= 0 && a[0] + size(a[1]) <= len;
    if (j.size !== N || j.out2 !== j.out) throw Error('frame header');
    for (const o of j.ops) if (!['CONV_2D', 'DEPTHWISE_CONV_2D', 'ADD', 'RESHAPE'].includes(o.o) || o.s.length !== 4 || o.o.includes('CONV') && !(fits(o.w) && fits(o.b))) throw Error('frame op ' + o.o);
    const end = j.ops.find(o => o.r === j.out); if (!end || size(end.s) !== 1) throw Error('frame out');
    this.net = new (typeof Net !== 'undefined' ? Net : require('./coach.js').Net)(buf); this.t = Number.isFinite(j.t) && j.t >= 0 ? j.t : null; this.x = new Float32Array(N * N * 3);
    if (!Number.isFinite(this.net.run(this.x)[1])) throw Error('frame run'); /* ลองหนึ่งครั้ง */
  }
  /** get(ชื่อไฟล์) → ArrayBuffer แบบเดียวกับที่ Worker โหลด pose.bin คืน Frame หรือ null = ใช้ไม่ได้ ไม่ throw ตัวช่วยอื่นจึงทำงานต่อได้ */
  static async load(get = n => fetch(n).then(r => { if (!r.ok) throw Error(n); return r.arrayBuffer(); })) { try { return new Frame(await get('frame.bin')); } catch { return null; } }

  /** ย่อหน้าต่าง [x0, y0, x1, y1] (0..1) ของภาพตั้งตรง { w, h, px RGBA } เป็น 96×96×3 จุดละ 3×3 ตัวอย่าง ลงใน out */
  static sample(im, [x0, y0, x1, y1], out = new Float32Array(Frame.N * Frame.N * 3)) {
    const { w, h, px } = im, N = Frame.N, M = N * 3, [X, Y] = Frame.axes, axis = (A, a, b, n, k) => { for (let i = 0; i < M; i++) { const f = (a + (b - a) * (i + .5) / M) * n - .5, e = Math.floor(f); A.a[i] = Math.min(n - 1, Math.max(0, e)) * k; A.b[i] = Math.min(n - 1, Math.max(0, e + 1)) * k; A.f[i] = f - e; } };
    axis(X, x0, x1, w, 4); axis(Y, y0, y1, h, w * 4);
    for (let j = 0, t = 0; j < N; j++) for (let i = 0; i < N; i++, t += 3) { let r = 0, g = 0, b = 0;
      for (let q = j * 3; q < j * 3 + 3; q++) { const A = Y.a[q], B = Y.b[q], v = Y.f[q]; for (let p = i * 3; p < i * 3 + 3; p++) { const a = X.a[p], c = X.b[p], u = X.f[p], k0 = (1 - u) * (1 - v), k1 = u * (1 - v), k2 = (1 - u) * v, k3 = u * v, o = A + a, e = A + c, l = B + a, m = B + c; r += px[o] * k0 + px[e] * k1 + px[l] * k2 + px[m] * k3; g += px[o + 1] * k0 + px[e + 1] * k1 + px[l + 1] * k2 + px[m + 1] * k3; b += px[o + 2] * k0 + px[e + 2] * k1 + px[l + 2] * k2 + px[m + 2] * k3; } }
      out[t] = r / 2295; out[t + 1] = g / 2295; out[t + 2] = b / 2295; /* 9 จุด × 255 */ }
    return out; }
  /** คะแนนของหน้าต่างทั้งเก้า เรียงตาม Frame.WIN มาก = จัดภาพดีกว่า */
  score(im) { return Frame.WIN.map(w => this.net.run(Frame.sample(im, w, this.x))[1]); }

  /** หน้าต่างไหนตัดผ่านตัวคน: m = หน้ากาก n×n ค่า 0..1 แถวบนก่อนของภาพเดียวกัน (ผลของ Person.run) null = ไม่มีคน
      นับจุดที่เป็นคนทั้งสองฝั่งของขอบหน้าต่าง แตะนิดเดียวไม่นับ ด้านที่คนล้นขอบภาพอยู่แล้ว เช่นขอบล่างของภาพครึ่งตัว ก็ไม่นับ */
  static cut(m, n = 256) {
    if (!m) return Array(9).fill(false);
    const few = Math.floor(n / 50), on = (tall, e, q) => m[tall ? q * n + e : e * n + q] > .5, count = (a, b, f) => { let c = 0; for (let q = a; q < b; q++) if (f(q)) c++; return c; };
    const whole = [0, 0, n - 1, n - 1].map((e, i) => count(0, n, q => on(i % 2 === 0, e, q)) <= few);
    return Frame.WIN.map(w => { const p = w.map(v => Math.round(v * n)); return p.some((e, i) => { const z = i % 2, tall = z === 0; return whole[i] && e > 0 && e < n && count(p[1 - z], p[3 - z], q => on(tall, e - 1, q) && on(tall, e, q)) > few; }); }); }

  /** เลือกทิศที่ควรขยับ → { k: 0..8 หรือ null = เงียบ, m: คะแนนที่ดีกว่าตรงกลางของตัวเลือกที่ดีที่สุด (ไม่มีตัวเลือก = 0) }
      up = กล้องเงยกี่องศา (null = ไม่รู้) cut = ผลจาก Frame.cut  T = เกณฑ์ในไฟล์โมเดล (frame.t) ไม่มี = เงียบเสมอ */
  static pick(s, up, cut, T) { return this.win(s, T, k => k < 6 && !(k < 3 && Math.abs(up) > 32) && !cut?.[k]); }
  /** กติกาเดียวกันแต่ไม่ห้ามก้มเงยและไม่ดูคน ใช้วัดผลเท่านั้น */
  static raw(s, T) { return this.win(s, T, () => true); }
  /** คะแนนเท่ากัน ตัวแรกชนะ ถ้าที่หนึ่งไม่ผ่านเกณฑ์ก็เงียบ ไม่เลื่อนไปใช้ที่สอง */
  static win(s, T, ok) { let k = null, m = -Infinity; for (let i = 0; i < 9; i++) if (i !== 4 && ok(i) && s[i] - s[4] > m) { k = i; m = s[i] - s[4]; } if (k === null) return { k, m: 0 }; return { k: Number.isFinite(T) && m > T && s[k] - s[8 - k] > T / 2 ? k : null, m }; }
}
Frame.N = 96;
/** เก้าหน้าต่างขนาด 0.8: แถวบน กลาง ล่าง แถวละซ้าย กลาง ขวา ตัวที่ 4 = ตรงกลาง */
Frame.WIN = [0, .1, .2].flatMap(y => [0, .1, .2].map(x => [x, y, x + .8, y + .8]));
Frame.axes = [0, 1].map(() => ({ a: new Int32Array(Frame.N * 3), b: new Int32Array(Frame.N * 3), f: new Float64Array(Frame.N * 3) }));
if (typeof module !== 'undefined') module.exports = Frame;
