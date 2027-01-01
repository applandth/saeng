'use strict';
// ช่วยจัดภาพ: หาท่าทางคน คิดว่าควรเล็งไปทางไหน และเทียบท่ากับหุ่น ทุกอย่างทำในเครื่อง (คู่กับ Pose.kt และ Coach.kt แก้ที่หนึ่งต้องแก้อีกที่)
/** ตัวรันโมเดลขนาดเล็ก (pose.bin แปลงจาก MediaPipe Pose Landmark Lite ของ Google, Apache-2.0) */
class Net {
  constructor(buf) {
    const n = new DataView(buf).getUint32(0, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), h = new Uint16Array(buf, 4 + n); this.in = j.in; this.outs = [j.out, j.out2]; this.size = j.size || 256;
    const f = x => { const s = x & 0x8000 ? -1 : 1, e = x >> 10 & 31, m = x & 1023; return e ? s * 2 ** (e - 15) * (1 + m / 1024) : s * 2 ** -14 * m / 1024; }, get = a => { const o = new Float32Array(a[1].reduce((x, y) => x * y, 1)); for (let i = 0; i < o.length; i++) o[i] = f(h[a[0] + i]); return o; };
    this.ops = j.ops.map(o => ({ ...o, W: o.w && get(o.w), B: o.b && get(o.b), ws: o.w?.[1] })); this.last = new Map(); this.ops.forEach((o, i) => o.i.forEach(x => this.last.set(x, i)));
  }
  /** rgb size×size×3 (ปกติ 256) ค่า 0..1 แถวบนก่อน → [จุดข้อต่อ 195 ค่า, ความมั่นใจว่าเป็นคน] */
  run(rgb) {
    const T = new Map([[this.in, { d: rgb, h: this.size, w: this.size, c: 3 }]]);
    this.ops.forEach((o, k) => {
      const a = T.get(o.i[0]), [, H, W, C] = o.s, d = new Float32Array(H * W * C), x = a.d, N = d.length, [sh, sw] = o.st || [1, 1];
      switch (o.o) {
        case 'CONV_2D': { const [, kh, kw, ic] = o.ws, w = o.W, b = o.B, py = o.same ? Math.max(0, (H - 1) * sh + kh - a.h) >> 1 : 0, px = o.same ? Math.max(0, (W - 1) * sw + kw - a.w) >> 1 : 0;
          for (let y = 0, t = 0; y < H; y++) for (let z = 0; z < W; z++) for (let c = 0; c < C; c++, t++) { let s = b[c]; for (let j = 0; j < kh; j++) { const Y = y * sh - py + j; if (Y < 0 || Y >= a.h) continue; for (let i = 0; i < kw; i++) { const X = z * sw - px + i; if (X < 0 || X >= a.w) continue; let p = (Y * a.w + X) * ic, q = ((c * kh + j) * kw + i) * ic, s0 = 0, s1 = 0, s2 = 0, s3 = 0, m = 0; for (; m < ic - 3; m += 4, p += 4, q += 4) { s0 += x[p] * w[q]; s1 += x[p + 1] * w[q + 1]; s2 += x[p + 2] * w[q + 2]; s3 += x[p + 3] * w[q + 3]; } for (; m < ic; m++) s += x[p++] * w[q++]; s += s0 + s1 + s2 + s3; } } d[t] = s; } break; }
        case 'DEPTHWISE_CONV_2D': { const [, kh, kw] = o.ws, w = o.W, b = o.B, py = o.same ? Math.max(0, (H - 1) * sh + kh - a.h) >> 1 : 0, px = o.same ? Math.max(0, (W - 1) * sw + kw - a.w) >> 1 : 0;
          for (let y = 0; y < H; y++) for (let z = 0; z < W; z++) { const t = (y * W + z) * C; for (let c = 0; c < C; c++) d[t + c] = b[c]; for (let j = 0; j < kh; j++) { const Y = y * sh - py + j; if (Y < 0 || Y >= a.h) continue; for (let i = 0; i < kw; i++) { const X = z * sw - px + i; if (X < 0 || X >= a.w) continue; const p = (Y * a.w + X) * C, q = (j * kw + i) * C; for (let c = 0; c < C; c++) d[t + c] += x[p + c] * w[q + c]; } } } break; }
        case 'ADD': { const q = T.get(o.i[1]).d; for (let i = 0; i < N; i++) d[i] = x[i] + q[i]; break; }
        case 'PAD': for (let y = 0; y < a.h; y++) d.set(x.subarray(y * a.w * C, (y + 1) * a.w * C), ((y + o.p[0]) * W + o.p[1]) * C); break;
        case 'MAX_POOL_2D': for (let y = 0; y < H; y++) for (let z = 0; z < W; z++) for (let c = 0; c < C; c++) { let m = -1e9; for (let j = 0; j < o.k[0]; j++) for (let i = 0; i < o.k[1]; i++) { const Y = y * sh + j, X = z * sw + i; if (Y < a.h && X < a.w) m = Math.max(m, x[(Y * a.w + X) * C + c]); } d[(y * W + z) * C + c] = m; } break;
        case 'RESHAPE': d.set(x); break;
        case 'LOGISTIC': for (let i = 0; i < N; i++) d[i] = 1 / (1 + Math.exp(-x[i])); break;
        default: throw Error('op ' + o.o);
      }
      if (o.a === 3) for (let i = 0; i < N; i++) d[i] = d[i] < 0 ? 0 : d[i] > 6 ? 6 : d[i];
      T.set(o.r, { d, h: H, w: W, c: C }); o.i.forEach(i => this.last.get(i) === k && !this.outs.includes(i) && T.delete(i));
    });
    return [T.get(this.outs[0]).d, T.get(this.outs[1]).d[0]];
  }
}

/* ---------- ท่าทาง ----------
   ภาพ = { w, h, px } px เป็น RGBA แถวบนก่อน ตั้งตรงแล้ว พิกัดผลลัพธ์ 0..1 บนภาพนั้น (เกินขอบได้ โมเดลเดาส่วนที่พ้นภาพ) */
const BONES = { nose: 0, earL: 7, earR: 8, shL: 11, shR: 12, elL: 13, elR: 14, wrL: 15, wrR: 16, hipL: 23, hipR: 24, knL: 25, knR: 26, anL: 27, anR: 28 };
const Pose = {
  /** ตัดสี่เหลี่ยมจัตุรัสรอบตัวคนมาให้โมเดล พ้นภาพเป็นสีดำ */
  crop(im, r) { const n = 256, f = new Float32Array(n * n * 3), k = r.s / n; for (let y = 0, t = 0; y < n; y++) for (let x = 0; x < n; x++, t += 3) { const fx = r.x - r.s / 2 + (x + .5) * k - .5, fy = r.y - r.s / 2 + (y + .5) * k - .5; if (fx < -.5 || fy < -.5 || fx > im.w - .5 || fy > im.h - .5) continue; const x0 = clamp01(Math.floor(fx), im.w - 1), y0 = clamp01(Math.floor(fy), im.h - 1), x1 = Math.min(im.w - 1, x0 + 1), y1 = Math.min(im.h - 1, y0 + 1), u = clamp01(fx - x0, 1), v = clamp01(fy - y0, 1), a = (y0 * im.w + x0) * 4, b = (y0 * im.w + x1) * 4, c = (y1 * im.w + x0) * 4, d = (y1 * im.w + x1) * 4; for (let q = 0; q < 3; q++) f[t + q] = ((im.px[a + q] * (1 - u) + im.px[b + q] * u) * (1 - v) + (im.px[c + q] * (1 - u) + im.px[d + q] * u) * v) / 255; } return f; },
  /** กรอบจากหน้ากากคน (256×256 ค่า 0..1 แถวบนก่อน): ก้อนที่ใหญ่สุด → { x0 y0 x1 y1 area } 0..1 */
  box(m) { const n = 256, seen = new Uint8Array(n * n), q = new Int32Array(n * n); let best = null; for (let s = 0; s < n * n; s++) { if (seen[s] || m[s] <= .5) continue; let e = 1, k = 0, x0 = n, y0 = n, x1 = 0, y1 = 0; q[0] = s; seen[s] = 1; while (k < e) { const i = q[k++], x = i % n, y = i / n | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); for (const j of [x > 0 ? i - 1 : -1, x < n - 1 ? i + 1 : -1, i - n, i + n]) if (j >= 0 && j < n * n && !seen[j] && m[j] > .5) { seen[j] = 1; q[e++] = j; } } if (!best || e > best.area) best = { x0: x0 / n, y0: y0 / n, x1: (x1 + 1) / n, y1: (y1 + 1) / n, area: e }; } if (!best || best.area < n * n * .006) return null; best.area /= n * n; return best; },
  region(b, w, h) { const bw = (b.x1 - b.x0) * w, bh = (b.y1 - b.y0) * h, t = b.y1 > .97 ? Math.max(bh, bw * 2) : bh; /* ตัวล้นขอบล่าง = เผื่อกรอบลงไปถึงสะโพกที่พ้นภาพ */ return { x: (b.x0 + b.x1) / 2 * w, y: b.y0 * h + t / 2, s: Math.max(bw, t) * 1.25 }; },
  /** → { j: {ชื่อ: [x, y, เห็นชัดแค่ไหน]}, next: กรอบสำหรับเฟรมถัดไป } หรือ null */
  read(net, im, r) { const [l, s] = net.run(this.crop(im, r)); if (s < .4) return null; const at = i => [(r.x + (l[i * 5] / 256 - .5) * r.s) / im.w, (r.y + (l[i * 5 + 1] / 256 - .5) * r.s) / im.h, 1 / (1 + Math.exp(-l[i * 5 + 3]))], j = {}; for (const k in BONES) j[k] = at(BONES[k]); const c = at(33), e = at(34); return { j, s, next: { x: c[0] * im.w, y: c[1] * im.h, s: Math.hypot((e[0] - c[0]) * im.w, (e[1] - c[1]) * im.h) * 2.5 } }; },
  /** จากหน้ากาก: อ่านสองรอบให้กรอบเข้าที่ */
  find(net, im, b) { const a = this.read(net, im, this.region(b, im.w, im.h)); if (!a) return null; const r = this.read(net, im, a.next) || a; return r.s > .6 && this.sane(r.j, b) ? r : null; },
  /** ล้อรถหรือป้ายที่ดูคล้ายคน: หัวต้องอยู่เหนือไหล่ และตัวต้องสูงพอ */
  /** ข้อต่อหลักต้องอยู่บนตัวคนในหน้ากาก ไม่ใช่โขดหินหรือเสาที่โมเดลเดาเป็นคน */
  onBody(j, m, s) { let n = 0, ok = 0, on = 0, sure = 0; for (const v of m) { if (v > .5) on++; if (v > .9) sure++; } if (s < .9 && (s < .8 || sure < on * .9)) return false; for (const k of ['nose', 'shL', 'shR', 'hipL', 'hipR']) { const [x, y] = j[k]; if (x < 0 || y < 0 || x >= 1 || y >= 1) continue; n++; if (m[(y * 256 | 0) * 256 + (x * 256 | 0)] > .5) ok++; } return n > 1 && ok >= n * .6; },
  sane(j, b) { const y = k => (j[k + 'L'][1] + j[k + 'R'][1]) / 2, sh = y('sh'), hp = y('hip'); return y('ear') < sh && sh < hp + .01 && hp - sh > .015 && (!b || b.y1 - b.y0 > .1); }
};
const clamp01 = (x, hi) => x < 0 ? 0 : x > hi ? hi : x;

/* ---------- จัดภาพ ---------- */
const Coach = {
  G: 32,
  /** จุดเด่นของภาพ 32×32 (สีต่างจากรอบข้าง) และเส้นขอบฟ้า: { m: Float32Array รวมเป็น 1, hz: 0..1 หรือ null, mean } */
  scene(im) { const G = this.G, c = new Float32Array(G * G * 3); let mean = 0;
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { const x0 = Math.floor(x * im.w / G), x1 = Math.max(x0 + 1, Math.floor((x + 1) * im.w / G)), y0 = Math.floor(y * im.h / G), y1 = Math.max(y0 + 1, Math.floor((y + 1) * im.h / G)); let r = 0, g = 0, b = 0, n = 0; for (let j = y0; j < y1; j += 2) for (let i = x0; i < x1; i += 2) { const p = (j * im.w + i) * 4; r += im.px[p]; g += im.px[p + 1]; b += im.px[p + 2]; n++; } r /= n * 255; g /= n * 255; b /= n * 255; const k = (y * G + x) * 3; c[k] = .299 * r + .587 * g + .114 * b; c[k + 1] = (r - g) * 1.4; c[k + 2] = ((r + g) / 2 - b) * 1.2; mean += c[k]; }
    mean /= G * G; const S = new Float64Array((G + 1) * (G + 1) * 3); for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) for (let q = 0; q < 3; q++) S[((y + 1) * (G + 1) + x + 1) * 3 + q] = c[(y * G + x) * 3 + q] + S[(y * (G + 1) + x + 1) * 3 + q] + S[((y + 1) * (G + 1) + x) * 3 + q] - S[(y * (G + 1) + x) * 3 + q];
    const avg = (x, y, r, q) => { const a = Math.max(0, x - r), b = Math.min(G, x + r + 1), t = Math.max(0, y - r), u = Math.min(G, y + r + 1); return (S[(u * (G + 1) + b) * 3 + q] - S[(t * (G + 1) + b) * 3 + q] - S[(u * (G + 1) + a) * 3 + q] + S[(t * (G + 1) + a) * 3 + q]) / ((b - a) * (u - t)); };
    const m = new Float32Array(G * G); let top = 0; for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { let s = 0; for (const r of [5, 9, 31]) { let d = 0; for (let q = 0; q < 3; q++) { const v = avg(x, y, 1, q) - avg(x, y, r, q); d += v * v; } s += Math.sqrt(d); } m[y * G + x] = s; if (s > top) top = s; }
    let sum = 0; for (let i = 0; i < m.length; i++) { const v = Math.max(0, m[i] / (top || 1) - .35); m[i] = v * v; sum += m[i]; } if (sum) for (let i = 0; i < m.length; i++) m[i] /= sum;
    // ขอบฟ้า: แถวที่แบ่งบนล่างต่างกันที่สุด และต้องต่างเกือบทุกคอลัมน์
    let hz = null, hb = 0; for (let y = 5; y < G - 5; y++) { let ok = 0, e = 0; for (let x = 0; x < G; x++) { let d = 0, up = 0; for (let q = 0; q < 3; q++) { const a = (c[((y - 1) * G + x) * 3 + q] + c[((y - 2) * G + x) * 3 + q]) / 2, b = (c[((y + 1) * G + x) * 3 + q] + c[(y * G + x) * 3 + q]) / 2; d += (a - b) ** 2; if (!q) up = a - b; } d = Math.sqrt(d); if (d > .07) ok += up > 0 ? 1 : up < 0 ? -1 : 0; e += Math.min(d, .3); } const s = Math.abs(ok) / G * (e / G); if (Math.abs(ok) > G * .62 && s > hb) { hb = s; hz = y / G; } }
    return { m, hz, mean }; },
  /** รายละเอียดของภาพ 32×32: ผิวเรียบอย่างพื้นถนน ผนัง ท้องฟ้า ใกล้ 0 */
  detail(im) { const G = this.G, e = new Float64Array(G * G), L = (x, y) => { const p = (y * im.w + x) * 4; return .299 * im.px[p] + .587 * im.px[p + 1] + .114 * im.px[p + 2]; }; for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { const x0 = Math.floor(x * im.w / G), x1 = Math.max(x0 + 1, Math.floor((x + 1) * im.w / G)), y0 = Math.floor(y * im.h / G), y1 = Math.max(y0 + 1, Math.floor((y + 1) * im.h / G)); let s = 0, n = 0; for (let j = y0; j < y1; j += 2) for (let i = x0; i < x1; i += 2) { const a = L(i, j); s += Math.abs(L(Math.min(im.w - 1, i + 3), j) - a) + Math.abs(L(i, Math.min(im.h - 1, j + 3)) - a); n++; } e[y * G + x] = s / n; } return e; },
  /** วิว ถนน ตึก: แนะนำเฉพาะเมื่อภาพมีหลักฐาน และไม่ชวนไปหาที่ว่าง → จุดที่ควรเล็งแบบเดียวกับ best
      พื้นว่างกินภาพล่าง = เงยขึ้น ฟ้าว่างกินภาพจนเรื่องตกขอบล่าง = ก้มลง นอกนั้นดีอยู่แล้วหรือไม่แน่ใจ = เงียบ
      up = กล้องเงยกี่องศา (ลบ = ก้ม) null = ไม่รู้ */
  view(e, up) { const G = this.G, row = new Float64Array(G), quiet = { x: .5, y: .5, s: 1, near: 0, now: 0, best: 0 }, by = [...e].sort((a, b) => a - b), hi = by[Math.floor(G * G * .9)]; if (hi < 9) return quiet; /* ทั้งภาพเรียบ ไม่มีเรื่องให้จัด */
    for (let y = 0; y < G; y++) { let n = 0; for (let x = 0; x < G; x++) n += e[y * G + x] > hi * .36 ? 1 : 0; row[y] = n / G; }
    /* ที่ว่างต่อเนื่องจากขอบ ยอมให้มีแถวรกคั่นได้แถวเดียว */
    const run = f => { let n = 0, bad = 0; for (let i = 0; i < G; i++) { if (row[f(i)] < .3) { n = i + 1; } else if (++bad > 1) break; } return n / G; }, sky = run(i => i), low = run(i => G - 1 - i); let d = 0;
    if (low > .3 && low >= sky) d = -Math.min(.2, low - .17); else if (sky > .57 && low < .07 && !(up < -8)) d = Math.min(.18, sky - .42); if (up > 32 && d < 0) d = 0; /* เงยมากแล้ว */
    return Math.abs(d) < .08 ? quiet : { x: .5, y: .5 + d, s: 1, near: 0, now: 0, best: 1 }; },
  g: (x, c, w) => Math.exp(-(((x - c) / w) ** 2)),
  /** ตัวคนจากท่าทาง: หัว กรอบ เห็นถึงไหน หันหน้าไปทางไหน */
  body(p, box, im) { const j = p.j, mid = (a, b) => [(j[a][0] + j[b][0]) / 2, (j[a][1] + j[b][1]) / 2], sh = mid('shL', 'shR'), hip = mid('hipL', 'hipR'), kn = mid('knL', 'knR'), an = mid('anL', 'anR'), ear = mid('earL', 'earR'), ar = im.w / im.h, torso = Math.hypot((sh[0] - hip[0]) * ar, sh[1] - hip[1]), headH = Math.max(torso * .46, (sh[1] - ear[1]) * 1.15), top = box ? Math.max(Math.min(ear[1] - headH * .3, sh[1]), box.y0) : ear[1] - headH * .55, seen = k => Math.max(j[k + 'L'][2], j[k + 'R'][2]) > .5 && Math.min(j[k + 'L'][1], j[k + 'R'][1]) < .985;
    const ew = Math.abs(j.earL[0] - j.earR[0]) * ar, side = Math.abs(j.nose[0] - ear[0]) * ar > headH * .22 ? Math.sign(j.nose[0] - ear[0]) : 0;
    const full = seen('an') && an[1] < .985, knee = seen('kn'), hips = seen('hip') && hip[1] < .97, seat = knee && Math.abs(kn[1] - hip[1]) < torso * .55, foot = Math.max(j.anL[1], j.anR[1]) + torso * .12;
    return { x: full || hips ? (sh[0] + hip[0] + ear[0]) / 3 : (sh[0] + ear[0]) / 2, eye: ear[1] - headH * .04, top, sh, hip, kn, an, torso, headH, foot, side, full, seat, frame: full ? 2 : hips ? 1 : 0, ew, x0: box ? box.x0 : Math.min(j.shL[0], j.shR[0]), x1: box ? box.x1 : Math.max(j.shL[0], j.shR[0]) }; },
  /** ให้คะแนนมุมหนึ่ง: cx cy กลางมุมใหม่ s ขนาดเทียบกับภาพตอนนี้ (น้อย = เข้าใกล้) */
  score(f, cx, cy, s) { const g = this.g, X = x => (x - cx) / s + .5, Y = y => (y - cy) / s + .5; let v = 0;
    if (f.b) { const b = f.b, x = X(b.x), wide = f.ar > 1, frame = [0, 1, 2][b.frame], C = wide ? .88 : 1, L = wide ? 1 : .86;
      let h = Math.max(C * g(x, .5, .09), L * g(x, 1 / 3, .08), L * g(x, 2 / 3, .08)); if (b.side) h = Math.max(.9 * g(x, .5, .09), (b.side > 0 ? 1.1 : .55) * g(x, 1 / 3, .09), (b.side < 0 ? 1.1 : .55) * g(x, 2 / 3, .09)); v += h;
      const top = Y(b.top), eye = Y(b.eye), foot = Y(b.foot);
      if (top < .03) v -= Math.min(1, (.03 - top) * 8); // หัวชนขอบบน
      if (frame === 2) { const H = foot - top; v += g(H, wide ? .7 : .72, .22) * .8 + g(1 - foot, .09, .06) * .5 + g(top, wide ? .18 : .2, .12) * .3; if (foot > .985) v -= .8; }
      else { v += g(eye, frame ? .34 : .4, .09) + g(top, frame ? .12 : .1, .08) * .35;
        // ขอบล่างไม่ควรตัดตรงข้อ: เข่า ข้อเท้า ข้อสะโพก คอ
        const e = cy + .5 * s, u = b.torso; for (const [q, w] of [[b.an[1], .8], [b.kn[1], .7], [b.hip[1], .3], [b.sh[1] - b.headH * .35, .6]]) v -= w * g(e, q, u * .14); const hh = b.headH * 1.35 / s; v += g(hh, frame ? .17 : .36, frame ? .09 : .16) * .5; }
      if (f.hz != null) { const z = Y(f.hz); if (Math.abs(z - Y(b.sh[1] - b.headH * .3)) < b.headH / s * .35) v -= .25; }
      const l = X(b.x0), r = X(b.x1); if (l < 0 && b.x0 > .01) v -= .5; if (r > 1 && b.x1 < .99) v -= .5;
    } else { let mx = 0, my = 0, sum = 0, edge = 0; const G = this.G; for (const [x, y, w] of f.pts) { const a = X(x), b = Y(y); if (a < 0 || b < 0 || a > 1 || b > 1) { edge += w; continue; } sum += w; mx += a * w; my += b * w; if (a < .05 || a > .95 || b < .04 || b > .96) edge += w * .7; } if (!sum) return -1; mx /= sum; my /= sum;
      const power = Math.max(...[[1 / 3, 1 / 3], [2 / 3, 1 / 3], [1 / 3, 2 / 3], [2 / 3, 2 / 3]].map(([a, b]) => g(mx, a, .11) * g(my, b, .13))), mid = g(mx, .5, .08) * g(my, .5, .1), one = f.tight;
      if (f.kind === 'table') v += g(mx, .5, .1) * g(my, .5, .1) * 1.2 + g(f.spread / s, .27, .1) * .7; else if (f.kind === 'arch') v += g(mx, .5, .09) * .9 + g(my, .5, .2) * .2;
      else v += (one ? 1.1 : .5) * Math.max(power, mid * (one ? .8 : .5)) + (one ? g(f.spread / s, .2, .11) * .35 : 0);
      v -= edge * .9; if (f.hz != null && f.kind !== 'table') { const z = Y(f.hz); v += .9 * Math.max(g(z, 1 / 3, .06), g(z, 2 / 3, .06)) - .35 * g(z, .5, .05); } }
    // พ้นภาพเดิม = ไม่รู้ว่ามีอะไร และขยับน้อยดีกว่า
    const out = Math.max(0, .5 * s + Math.abs(cx - .5) - .5) + Math.max(0, .5 * s + Math.abs(cy - .5) - .5); return v - out * .35 - Math.hypot(cx - .5, cy - .5) * .9 - Math.abs(Math.log(s)) * .45; },
  SC: [1, .72, .85, 1.18, 1.4],
  /** ลองทุกมุมรอบๆ แล้วเลือกมุมที่คะแนนดีที่สุด → { x y จุดที่ควรเล็ง, near -1 ถอย 0 1 เข้าใกล้, s, now, best } */
  best(f) { let w = { v: -9 }; const now = this.score(f, .5, .5, 1); for (const s of this.SC) for (let a = -7; a <= 7; a++) for (let b = -7; b <= 7; b++) { const cx = .5 + a * .04, cy = .5 + b * .04, v = this.score(f, cx, cy, s); if (v > w.v + 1e-9) w = { v, x: cx, y: cy, s }; } const b = f.b; /* ใกล้ไกลบอกเฉพาะเมื่อคนเล็กไปหรือหัวขาดจริง */ return { x: w.x, y: w.y, s: w.s, near: w.s < .95 && !(b && b.torso > .2) ? 1 : w.s > 1.05 && (!b || b.top < .03) ? -1 : 0, now, best: w.v }; },
  /** จุดเด่นเป็นรายการจุด และกระจุกแค่ไหน */
  points(sc) { const G = this.G, l = []; let mx = 0, my = 0, v = 0; for (let i = 0; i < G * G; i++) if (sc.m[i] > .0008) { const x = (i % G + .5) / G, y = ((i / G | 0) + .5) / G; l.push([x, y, sc.m[i]]); mx += x * sc.m[i]; my += y * sc.m[i]; } for (const [x, y, w] of l) v += w * ((x - mx) ** 2 + (y - my) ** 2); const spread = Math.sqrt(v); return { pts: l, spread, tight: spread < .2 }; },
  /** ย้อนแสง = 1 หน้ามืดเกินไป = 2 */
  light(im, b) { const lum = (x0, y0, x1, y1, inv) => { let s = 0, n = 0; for (let j = 0; j < 40; j++) for (let i = 0; i < 40; i++) { const x = (i + .5) / 40, y = (j + .5) / 40, q = x > x0 && x < x1 && y > y0 && y < y1; if (q === !inv) { const p = (Math.floor(y * im.h) * im.w + Math.floor(x * im.w)) * 4; s += (im.px[p] * .299 + im.px[p + 1] * .587 + im.px[p + 2] * .114) / 255; n++; } } return n ? s / n : -1; }, hw = b.headH * .45 * im.h / im.w, r = lum(b.x - hw, b.eye - b.headH * .25, b.x + hw, b.eye + b.headH * .45, false), o = lum(b.x0, b.top, b.x1, 1, true); if (r < 0) return 0; return r < .3 && o > .5 && o > r * 2.2 ? 1 : r < .13 ? 2 : 0; },

  /* ---------- หุ่นท่าโพส ---------- */
  /** มุมแขนขา 8 ชิ้น + ลำตัว จากจุดข้อต่อ: 0 = ชี้ลง 90 = ชี้ขวาของภาพ null = มองไม่เห็น */
  LIMB: [['shR', 'elR'], ['elR', 'wrR'], ['shL', 'elL'], ['elL', 'wrL'], ['hipR', 'knR'], ['knR', 'anR'], ['hipL', 'knL'], ['knL', 'anL']],
  angles(j, ar) { const A = (a, b) => j[a][2] < .5 || j[b][2] < .5 || j[b][1] > 1.02 ? null : Math.atan2((j[b][0] - j[a][0]) * ar, j[b][1] - j[a][1]) * 180 / Math.PI; return this.LIMB.map(([a, b]) => A(a, b)); },
  /** เทียบท่า: คืน { s คะแนนรวม 0..1, ok: แต่ละชิ้น 1 ตรง 0 ไม่ตรง -1 ไม่นับ, flip กลับซ้ายขวา } */
  match(an, pose) { /* ชิ้นที่ชี้เข้าหากล้อง (k น้อย) มุมบอกอะไรไม่ได้ ไม่นับ */ const one = p => { let s = 0, n = 0; const ok = p.a.map((t, i) => { const a = an[i]; if (t == null || a == null || i > 3 && pose.f < 2 || p.k[i] < .6) return -1; let d = Math.abs(a - t) % 360; if (d > 180) d = 360 - d; const w = i < 4 ? 1.2 : 1; s += w * Math.max(0, 1 - d / 75); n += w; return d < 26 ? 1 : 0; }); return { s: n ? s / n : 0, ok, n }; }, a = one(pose), b = one({ a: this.flip(pose.a), k: this.swap(pose.k) }); return b.s > a.s + .04 ? { ...b, flip: true } : { ...a, flip: false }; },
  swap: p => [2, 3, 0, 1, 6, 7, 4, 5].map(i => p[i]), flip(p) { return this.swap(p).map(x => -x); },
  /** ท่าที่เหมาะกับตอนนี้: เห็นส่วนเดียวกัน นั่งหรือยืนเหมือนกัน และห่างจากท่าตอนนี้พอให้ต่าง แต่ทำตามได้ง่าย */
  pick(an, b, list, last) { const f = b.frame === 2 ? 2 : 0; let w = null, wv = -1; list.forEach((p, i) => { if (p.f !== f || f === 2 && !!p.seat !== b.seat || last.includes(p.id)) return; const v = 1 - Math.abs(this.match(an, p).s - .7) - i * .004; if (v > wv) { wv = v; w = p; } }); return w; },
};
/** หันหน้าหรือหันข้างให้กล้อง (ไหล่ซ้ายของคนอยู่ขวาของภาพ) คนเดินผ่านที่หันหลังไม่ต้องเสนอท่า */
Coach.faces = (j, torso) => j.shL[0] > j.shR[0] - torso * .12;
Coach.big = b => b.torso > .11 || b.headH > .05;
/** จุดของหุ่น 14 จุด (คู่กับ Poses.points ใน Poses.kt) จุดกำเนิด = กลางสะโพก ขึ้นเป็นลบ หน่วยเป็นสัดส่วนของความสูงคน */
Coach.figure = (p, flip) => { const o = [], R = Math.PI / 180, go = (i, f, d, l) => o[i] = [o[f][0] + Math.sin(d * R) * l, o[f][1] + Math.cos(d * R) * l], l = p.lean * R, nx = Math.sin(l) * .3, ny = -Math.cos(l) * .3, h = (p.lean + p.head) * R; o[1] = [nx, ny]; o[0] = [nx + Math.sin(h) * .105, ny - Math.cos(h) * .105];
  for (const [s, i, q] of [[-1, 2, 0], [1, 5, 2]]) { o[i] = [nx + s * .1 * p.turn * Math.cos(l), ny + .025 + s * .1 * p.turn * Math.sin(l)]; go(i + 1, i, p.a[q], .165 * p.k[q]); go(i + 2, i + 1, p.a[q + 1], .155 * p.k[q + 1]); }
  for (const [s, i, q] of [[-1, 8, 4], [1, 11, 6]]) { o[i] = [s * .058 * p.turn, 0]; go(i + 1, i, p.a[q], .245 * p.k[q]); go(i + 2, i + 1, p.a[q + 1], .24 * p.k[q + 1]); }
  return flip ? [0, 1, 5, 6, 7, 2, 3, 4, 11, 12, 13, 8, 9, 10].map(i => [-o[i][0], o[i][1]]) : o; };
/** คิดจากภาพหนึ่งเฟรม mem จำกรอบคนไว้ใช้เฟรมถัดไป (คู่กับ CoachLive.think) */
Coach.think = (im, person, net, kind, mem) => { const size = im.w * 1e4 + im.h; if (mem.size !== size) { mem.size = size; mem.next = null; }
  const n = 256, f = new Float32Array(n * n * 3); for (let y = 0, t = 0; y < n; y++) for (let x = 0; x < n; x++, t += 3) { const p = (Math.floor((y + .5) * im.h / n) * im.w + Math.floor((x + .5) * im.w / n)) * 4; for (let c = 0; c < 3; c++) f[t + c] = im.px[p + c] / 255; }
  const m = person.run(f), box = Pose.box(m); let p = null; if (box) { const a = mem.next && Pose.read(net, im, mem.next); p = a && a.s > .6 && Pose.sane(a.j, box) ? a : Pose.find(net, im, box); } if (p && !Pose.onBody(p.j, m, p.s)) p = null; mem.next = p ? p.next : null;
  const all = p && Coach.body(p, box, im), ar = im.w / im.h, who = all && Coach.big(all) ? all : null; /* คนตัวเล็กในฉาก = ส่วนหนึ่งของวิว */
  const sc = Coach.scene(im), best = !who && kind !== 'table' ? Coach.view(Coach.detail(im), im.up ?? null) : Coach.best({ ar, b: who, hz: sc.hz, ...Coach.points(sc), kind }); if (!who) p = null; return { best, who, faces: !!who && Coach.faces(p.j, who.torso), an: p ? Coach.angles(p.j, ar) : [], light: who ? Coach.light(im, who) : 0 }; };
/** หมุนภาพให้ตั้งตรง (คู่กับ Pic.upright) */
Coach.upright = (im, t) => { if (!t) return im; const { w, h } = im, a = new Uint32Array(im.px.buffer, im.px.byteOffset, w * h), W = t % 2 ? h : w, H = t % 2 ? w : h, o = new Uint32Array(w * h); for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) o[i] = a[t === 1 ? (h - 1 - x) * w + y : t === 2 ? w * h - 1 - i : x * w + w - 1 - y]; return { w: W, h: H, px: new Uint8Array(o.buffer) }; };
if (typeof module !== 'undefined') module.exports = { Net, Pose, Coach };
/* ภาพสดคิดใน Worker นี้ หน้าจอจึงไม่สะดุด */
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) { importScripts('person.js'); const mem = {}, get = n => fetch(n).then(r => { if (!r.ok) throw Error(n); return r.arrayBuffer(); }); let p = null;
  self.onmessage = async e => { const d = e.data, t = performance.now(); try { p ||= Promise.all([get('person.bin'), get('pose.bin')]).then(([a, b]) => [new Person(a), new Net(b)]); const [man, net] = await p; self.postMessage({ n: d.n, turn: d.turn, ...Coach.think(Object.assign(Coach.upright({ w: d.w, h: d.h, px: d.px }, d.turn), { up: d.up }), man, net, d.kind, mem), ms: performance.now() - t }); } catch (x) { p = null; self.postMessage({ n: d.n, err: String(x) }); } }; }
