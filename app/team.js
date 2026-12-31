/* แนะนำและค้นหามูด สำรองและนำกลับ: ส่วนที่คำนวณล้วน ไม่ยุ่งกับหน้าจอ (คู่กับ Suggest.kt และ Backup.kt) */
const Suggest = {
  N: 8,
  /* px = RGBA จากภาพเล็ก */
  scene(px) { let n = px.length / 4, s = 0, ss = 0, st = 0, wm = 0, g = 0, b = 0; for (let i = 0; i < px.length; i += 4) { const R = px[i] / 255, G = px[i + 1] / 255, B = px[i + 2] / 255, l = .2126 * R + .7152 * G + .0722 * B, hi = Math.max(R, G, B), lo = Math.min(R, G, B), q = hi > .06 ? (hi - lo) / hi : 0; s += l; ss += l * l; st += q; wm += R - B; if (q > .18 && hi > .12) { if (G >= R && G >= B) g++; else if (B > R && B >= G) b++; } } const m = s / n; return { mean: m, sd: Math.sqrt(Math.max(0, ss / n - m * m)), sat: st / n, warm: wm / n, green: g / n, blue: b / n }; },
  tags(s, tech, group, person) { const o = {}; if (group === 2) return { sky: 4 }; if (tech === 'doc' || tech === 'food') return { [tech]: 4 }; if (person || tech === 'portrait') o.person = 3; if (s.mean < .2) o.night = 3; else { if (s.green > .3) o.green = 2; if (s.blue > .3) o.blue = 2; if (s.warm > .1) o.warm = 2; if (s.sd < .12) o.flat = 2; } if (s.sd > .29) o.hard = 2; if (s.sat < .12 && s.mean >= .2) o.grey = 2; o.any = 1; return o; },
  moods(s, tech, group, person, favs = []) { const c = new Map; for (const [k, w] of Object.entries(this.tags(s, tech, group, person))) SAENG.sug[k].forEach((id, i) => c.set(id, (c.get(id) || 0) + w * (this.N - i))); favs.forEach(id => c.has(id) && c.set(id, c.get(id) + 6)); return [...c].sort((a, b) => b[1] - a[1]).slice(0, this.N).map(x => x[0]); },
  /* จานแสงที่เหมาะกับภาพ (คู่กับ Suggest.pad) */
  pad: s => s.mean < .2 ? [-.15, -.15] : s.sd > .29 ? [0, -.35] : s.sd < .12 ? [.3, .3] : s.mean > .7 ? [.1, .2] : [.1, .05],
  words: id => Object.entries(SAENG.words).filter(([k]) => SAENG.sug[k].includes(id)).map(x => x[1]).join(' '),
  match(m, q) { const k = SAENG.kinds.find(k => k[0] === m.k), g = SAENG.looks.find(g => g[0] === m.g), l = [m.en, m.th, m.y || '', ...(k || []).slice(1), ...(g || []).slice(1), ...(m.d || []), this.words(m.id)].map(x => String(x).toLowerCase()); return q.trim().toLowerCase().split(/\s+/).every(w => l.some(x => x.includes(w))); }
};

/* ดักจังหวะ: ส่วนของภาพที่ต่างจากพื้นหลังหลังหักแสงที่เปลี่ยนทั้งภาพ (คู่กับ Motion ใน Jobs.kt) */
const Motion = { ratio(l, b) { let m = 0, c = 0; for (let i = 0; i < l.length; i++) m += l[i] - b[i]; m /= l.length; for (let i = 0; i < l.length; i++) if (Math.abs(l[i] - b[i] - m) > 22 / 255) c++; return c / l.length; } };

/* พาโนรามา: ไจโรช่วยเมื่อภาพไม่มีลายให้จับหรือหมุนเร็วเกิน เรียนรู้แกนและอัตราส่วนเองจากช่วงที่ภาพจับแนวได้ดี (คู่กับ Turn.kt) */
class Turn {
  constructor() { this.n = this.yy = this.k = this.a = this.bridged = 0; this.xy = [0, 0, 0]; this.xx = [0, 0, 0]; }
  /* d = {x, y} จากภาพ หรือ null r = มุมสามแกน (เรเดียน) k = พิกเซลต่อเรเดียน */
  step(d, r, w) {
    if (!r) return d; if (this.k) { const p = this.k * r[this.a]; if (!d || Math.abs(d.x - p) > Math.max(1.5, Math.abs(p) * .5)) { this.bridged++; return { x: p, y: 0 }; } } if (!d) return d;
    const x = Math.abs(d.x); if (x >= 1 && x <= w * .25) { this.n++; this.yy += x * x; for (let i = 0; i < 3; i++) { this.xy[i] += d.x * r[i]; this.xx[i] += r[i] * r[i]; } if (this.n >= 8) { const f = i => this.xx[i] < 1e-9 ? 0 : this.xy[i] ** 2 / (this.xx[i] * this.yy), b = [0, 1, 2].sort((p, q) => f(q) - f(p))[0]; if (f(b) > .9) { this.a = b; this.k = this.xy[b] / this.xx[b]; } } } return d;
  }
}
const Gyro = { sum: null, t: 0, on: e => { const q = e.rotationRate; if (!q || q.beta === null) return; const d = Gyro.t ? (e.timeStamp - Gyro.t) / 1000 : 0; Gyro.t = e.timeStamp; const s = Gyro.sum || [0, 0, 0]; Gyro.sum = d > 0 && d < .5 ? [s[0] + q.alpha * d, s[1] + q.beta * d, s[2] + q.gamma * d] : s; },
  /* iPhone ต้องขออนุญาตจากการแตะ ไม่อนุญาตก็ถ่ายได้ด้วยภาพอย่างเดียว */
  ask() { try { const f = window.DeviceMotionEvent?.requestPermission; return f ? f.call(DeviceMotionEvent).catch(() => 0) : 0; } catch { return 0; } },
  start() { Gyro.sum = null; Gyro.t = 0; Gyro.last = null; addEventListener('devicemotion', Gyro.on); }, stop() { removeEventListener('devicemotion', Gyro.on); },
  step() { const s = Gyro.sum, l = Gyro.last; Gyro.last = s; return s && l ? s.map((v, i) => (v - l[i]) * Math.PI / 180) : null; } };

const Pack = {
  HEAD: 'saeng-web-backup.json', T: Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? n >>> 1 ^ 0xEDB88320 : n >>> 1; return n; }),
  crc(b) { let c = -1; const T = this.T; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ c >>> 8; return (c ^ -1) >>> 0; },
  /* zip แบบไม่บีบอัด เปิดดูรูปข้างในได้ด้วยโปรแกรมทั่วไป */
  zip() { const parts = [], dir = []; let at = 0, n = 0; const enc = new TextEncoder, head = (sig, name, crc, size, extra) => { const c = extra !== undefined, b = new DataView(new ArrayBuffer(c ? 46 : 30)); let o = 0; const u4 = x => { b.setUint32(o, x, true); o += 4; }, u2 = x => { b.setUint16(o, x, true); o += 2; }; u4(sig); if (c) u2(20); u2(20); u2(0x800); u2(0); u2(0); u2(33); u4(crc); u4(size); u4(size); u2(name.length); u2(0); if (c) { u2(0); u2(0); u2(0); u4(0); u4(extra); } return b.buffer; };
    return { add(name, data) { const d = typeof data === 'string' ? enc.encode(data) : new Uint8Array(data), f = enc.encode(name), k = Pack.crc(d); if (at + d.length > 3.9e9 || n > 65000) throw Error('big'); dir.push(head(0x02014b50, f, k, d.length, at), f); parts.push(head(0x04034b50, f, k, d.length), f, new Blob([d])); at += 30 + f.length + d.length; n++; }, end() { const size = dir.reduce((a, x) => a + (x.byteLength), 0), b = new DataView(new ArrayBuffer(22)); b.setUint32(0, 0x06054b50, true); b.setUint16(8, n, true); b.setUint16(10, n, true); b.setUint32(12, size, true); b.setUint32(16, at, true); return new Blob([...parts, ...dir, b.buffer], { type: 'application/zip' }); } }; },
  /* อ่านทีละไฟล์ ไม่โหลดทั้งก้อนเข้าแรม ข้อมูลเพี้ยน = หยุด */
  async *read(blob) { let at = 0; const get = async (o, n) => new Uint8Array(await blob.slice(o, o + n).arrayBuffer()); while (at + 30 <= blob.size) { const h = new DataView((await get(at, 30)).buffer), sig = h.getUint32(0, true); if (sig === 0x02014b50) return; if (sig !== 0x04034b50 || h.getUint16(8, true)) throw Error('bad'); const crc = h.getUint32(14, true), size = h.getUint32(18, true), nl = h.getUint16(26, true), xl = h.getUint16(28, true), name = new TextDecoder().decode(await get(at + 30, nl)), d = await get(at + 30 + nl + xl, size); if (d.length !== size || this.crc(d) !== crc) throw Error('bad'); yield { name, d, text: () => new TextDecoder().decode(d) }; at += 30 + nl + xl + size; } throw Error('bad'); },
  /* ข้อมูลจากไฟล์ภายนอก: รับเฉพาะตัวเลข ใช่ไม่ใช่ และข้อความสั้นที่ไม่มีอักขระของ HTML */
  safe(x, d = 0) { if (d > 6 || x === undefined) return null; if (typeof x === 'number') return Number.isFinite(x) ? x : 0; if (typeof x === 'boolean' || x === null) return x; if (typeof x === 'string') return x.replace(/[<>"'&`\\]/g, '').slice(0, 80); if (Array.isArray(x)) return x.slice(0, 400).map(y => this.safe(y, d + 1)); return Object.fromEntries(Object.entries(x).filter(([k]) => /^\w{1,20}$/.test(k) && k !== '__proto__').map(([k, v]) => [k, this.safe(v, d + 1)])); }
};
