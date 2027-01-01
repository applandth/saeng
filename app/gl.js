'use strict';
/* ท่อภาพของรุ่นเว็บ: shader และสูตรมูดมาจาก data.js ซึ่งสร้างจากโค้ดแอปแอนดรอยด์ (CoreTest.webExport) ภาพทุกใบใน GL มีแถวล่างอยู่ที่ v=0 */
const S = window.SAENG, PI = {}; S.P.forEach((n, i) => PI[n] = i);
const MOODS = {}; S.moods.forEach(m => MOODS[m.id] = m);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/* เส้นโค้ง monotone cubic เหมือน Curve.table ในแอป */
function curveTable(f) {
  let p = []; for (let i = 0; i < f.length; i += 2) p.push([f[i], f[i + 1]]); p.sort((a, b) => a[0] - b[0]); p = p.filter((a, i) => !i || a[0] !== p[i - 1][0]);
  const n = p.length, o = new Float32Array(256); if (n < 2) return o.map((_, i) => i / 255);
  const d = [], m = []; for (let i = 0; i < n - 1; i++) d[i] = (p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]);
  m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
  for (let i = 0; i < n - 1; i++) if (d[i] === 0) m[i] = m[i + 1] = 0; else { const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b; if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; } }
  for (let k = 0; k < 256; k++) { const x = k / 255; let y; if (x <= p[0][0]) y = p[0][1]; else if (x >= p[n - 1][0]) y = p[n - 1][1]; else { let i = 0; while (x > p[i + 1][0]) i++; const h = p[i + 1][0] - p[i][0], t = (x - p[i][0]) / h, t2 = t * t, t3 = t2 * t; y = (2 * t3 - 3 * t2 + 1) * p[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * p[i + 1][1] + (t3 - t2) * h * m[i + 1]; } o[k] = clamp(y, 0, 1); }
  return o;
}
function lookAt(m, s, frame) { const o = new Float32Array(S.n.length); for (let i = 0; i < o.length; i++) o[i] = S.disc.includes(i) ? (s > .02 ? m.v[i] : S.n[i]) : S.n[i] + (m.v[i] - S.n[i]) * s; if (!frame) o[PI.FRAME] = 0; return o; }
function frameInset(t, w, h) { const a = x => [x, x, x, x], v = h >= w; return [a(0), a(.03), a(.055), [.055, .2, .055, .065], a(.17), v ? [.12, .02, .12, .02] : [.02, .12, .02, .12], a(.03), a(.09), v ? [0, .09, 0, .09] : [0, .07, 0, .07], a(.055)][t] || a(0); }
function aspectCrop(w, h, r) { if (!(r > 0)) return [0, 0, 1, 1]; const t = w <= h ? r : 1 / r, c = w / h; if (Math.abs(c - t) < .003) return [0, 0, 1, 1]; if (c > t) { const k = t / c; return [(1 - k) / 2, 0, (1 + k) / 2, 1]; } const k = c / t; return [0, (1 - k) / 2, 1, (1 + k) / 2]; }
const newRecipe = () => ({ mood: 'natural', strength: 1, frame: true, adj: S.adj.map(() => 0), optic: 0, amt: .5, ox: .5, oy: .5, osize: .3, sub: false, keyV: 0, keyH: 0, str: 0, crop: [0, 0, 1, 1], aspect: 0, rot: 0, flip: false, seed: Math.random(), date: '', zoom: 1, look: null, mix: null, note: 0, fil: null, pad: [0, 0, 0], cut: null, spots: [], heal: [] });
/* pad = [ซ้ายขวา, บนล่าง, ละลายหลัง, แยกคน, ฉากหลังซ้ายขวา, ฉากหลังบนล่าง] รูปเก่ามีแค่ 3 ค่าแรก
   cut = { mood, pos, ang, soft, motion } สองมูดในภาพเดียว  spots = จุดที่แก้ [เส้น, x, y, ขนาด, มุม, นุ่ม, สว่าง, คอนทราสต์, สด, อุ่น] พิกัดบนภาพที่หมุนแล้วก่อนครอป y ลง */
const wantsPerson = r => { const p = r.pad || []; return (p[2] || 0) > 0 || !!p[3] && (p[0] !== p[4] || p[1] !== p[5]) || r.optic === 2; };
const spotTurn = s => { const o = [...s]; o[1] = 1 - s[2]; o[2] = s[1]; o[4] = s[4] - 90 < -180 ? s[4] + 270 : s[4] - 90; return o; }, spotFlip = (s, rot) => { const o = [...s], w = a => a > 180 ? a - 360 : a < -180 ? a + 360 : a; if (rot % 2) { o[2] = 1 - s[2]; o[4] = w(-s[4]); } else { o[1] = 1 - s[1]; o[4] = w(180 - s[4]); } return o; };
/* จุดจับกลางเส้นแบ่ง บนภาพกว้าง w สูง h (y ลง) และทางกลับตอนลาก */
const cutReach = (c, w, h) => { const a = c.ang * Math.PI / 180, e = Math.abs(Math.cos(a)) * w / h + Math.abs(Math.sin(a)); return e + 2 * Math.max(c.soft * .5 * e, .0008); };
const cutGrip = (c, w, h) => { const a = c.ang * Math.PI / 180, s = (c.pos - .5) * cutReach(c, w, h) * h; return [w / 2 + Math.cos(a) * s, h / 2 - Math.sin(a) * s]; };
const cutDrag = (c, x, y, w, h) => { const a = c.ang * Math.PI / 180; return { ...c, pos: clamp(.5 + ((x - w / 2) * Math.cos(a) - (y - h / 2) * Math.sin(a)) / h / cutReach(c, w, h), .02, .98) }; };
const baseOf = r => { const m = MOODS[r.mood] || MOODS.natural; return r.look ? { ...m, ...r.look } : m; };
/* ผสมมูดทีละชั้น: 0 สี 1 เนื้อภาพ 2 ร่องรอย 3 กรอบ id ว่าง = ของมูดฐาน (คู่กับ Mixer.apply ใน Mix.kt) */
const mixOn = x => !!x && (x.id.some(Boolean) || x.amt.some(a => a !== 1)), mixCopy = x => x ? { id: [...x.id], amt: [...x.amt] } : { id: ['', '', '', ''], amt: [1, 1, 1] };
let mixC = new Map;
function moodOf(r) {
  const m = baseOf(r), x = r.mix; if (!mixOn(x)) return m; const key = 'mix|' + m.id + '|' + x.id + '|' + x.amt, had = mixC.get(key); if (had && had.from === m.v) return had.o;
  const o = { ...m, id: key, v: [...m.v] }; S.mix.forEach((l, k) => { const c = l.ch.find(c => c.id === x.id[k]), a = x.amt[k] ?? 1; if (!c && a === 1) return; for (const p of l.ps) { const s = c ? c.v[p] ?? S.n[p] : m.v[p]; o.v[p] = S.disc.includes(p) ? (a > .02 ? s : S.n[p]) : a === 1 ? s : S.n[p] + (s - S.n[p]) * a; } if (!k) { const q = c || m; o.c = q.c ? q.c.map(z => z.map((y, i) => i % 2 ? z[i - 1] + (y - z[i - 1]) * a : y)) : undefined; o.h = q.h ? q.h.map(y => y * a) : undefined; } });
  if (mixC.size > 80) mixC.clear(); mixC.set(key, { o, from: m.v }); return o;
}

class Engine {
  constructor(canvas) {
    this.cv = canvas; const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!gl) throw Error('webgl2');
    this.half = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    this.maxTex = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), 8192); gl.bindVertexArray(gl.createVertexArray());
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    this.pr = {}; for (const k of ['copy', 'dev', 'mood']) this.pr[k] = this.prog(S.gl[k]);
    this.src = null; this.dev = null; this.out = null; this.small = null; this.lutTex = this.tex2(); this.dateTex = this.tex2(); this.black = this.tex2(); this.put(this.black, 1, 1, new Uint8Array([0, 0, 0, 0])); this.put(this.lutTex, 1, 1, new Uint8Array(4)); this.put(this.dateTex, 1, 1, new Uint8Array(4)); this.maskL = this.tex2(); this.maskS = this.tex2(); this.srcV = 0; this.isLive = false; this.liveOn = false; this.sees = null; this.mk = []; this.dateKey = ''; this.lutKey = '';
  }
  prog(frag) {
    const gl = this.gl, sh = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error('shader: ' + gl.getShaderInfoLog(h)); return h; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, S.gl.vert)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error('link: ' + gl.getProgramInfoLog(p)); return { p, l: {} };
  }
  P(n) { return this.pr[n] || (this.pr[n] = this.prog(n === 'devp' ? S.gl.dev.replace('\n', '\n#define PAD\n') : S.gl[n])); }
  use(n) { const q = this.P(n), gl = this.gl; gl.useProgram(q.p); this.q = q; this.u = 0; return this; }
  loc(n) { const q = this.q; return n in q.l ? q.l[n] : q.l[n] = this.gl.getUniformLocation(q.p, n); }
  f(n, ...a) { this.gl['uniform' + a.length + 'f'](this.loc(n), ...a); return this; }
  i(n, a) { this.gl.uniform1i(this.loc(n), a); return this; }
  arr(n, a) { this.gl.uniform1fv(this.loc(n), a); return this; }
  tex(n, t) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + this.u); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(this.loc(n), this.u++); return this; }
  draw() { this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }
  tex2() { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); this.par(gl.LINEAR); return t; }
  par(min) { const gl = this.gl, T = gl.TEXTURE_2D; gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
  put(t, w, h, a) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, a); }
  fbo(old, w, h, half, mips) {
    if (old && old.w === w && old.h === h && old.half === half) return old; this.free(old); const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, half ? gl.RGBA16F : gl.RGBA8, w, h); this.par(mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { w, h, half, mips, t, fb };
  }
  free(f) { if (f) { this.gl.deleteTexture(f.t); this.gl.deleteFramebuffer(f.fb); } }
  bind(f) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, f ? f.fb : null); gl.viewport(0, 0, f ? f.w : this.cv.width, f ? f.h : this.cv.height); }
  mip(f) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, f.t); gl.generateMipmap(gl.TEXTURE_2D); return f; }
  clear(f) { const gl = this.gl; this.bind(f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
  /* ภาพจากวิดีโอหรือรูป → src (มี mipmap เพราะ DEVELOP อ่านภาพย่อ) */
  load(img, w, h) { const gl = this.gl; this.src = this.fbo(this.src, w, h, false, true); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.src.t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); this.srcV++; return this.mip(this.src); }
  /* ภาพสดใหญ่กว่า max: ย่อก่อน พรีวิวจึงลื่นแม้ขอภาพจากกล้องเต็มความละเอียด */
  live(img, w, h, max) { const k = Math.min(1, max / Math.max(w, h)); if (k > .99) return this.load(img, w, h); const gl = this.gl; this.up = this.fbo(this.up, w, h, false, false); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.up.t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); this.src = this.fbo(this.src, Math.round(w * k), Math.round(h * k), false, true); this.blit(this.up, this.src); this.srcV++; return this.mip(this.src); }
  blit(from, to, rect = [0, 0, 1, 1], view) { const gl = this.gl; gl.disable(gl.BLEND); this.bind(to); if (view) gl.viewport(...view); this.use('copy').tex('uTex', from.t).f('uFlip', 0).f('uRect', ...rect).draw(); }
  clone(f, mips) { const o = this.fbo(null, f.w, f.h, false, mips); this.blit(f, o); return mips ? this.mip(o) : o; }
  /* ภาพเทาเล็ก (แถวล่างก่อน) ใช้จัดแนว วัดความคม และจับแสงวาบ */
  gray(f, side) { const gl = this.gl, k = side / Math.max(f.w, f.h), w = Math.max(8, Math.round(f.w * k)), h = Math.max(8, Math.round(f.h * k)); this.gf = this.fbo(this.gf, w, h, false, false); this.blit(f, this.gf); const a = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); const g = new Float32Array(w * h); for (let i = 0; i < g.length; i++) g[i] = (a[i * 4] * 54 + a[i * 4 + 1] * 183 + a[i * 4 + 2] * 19) / 65280; return { g, w, h }; }
  sharp(f) { const { g, w, h } = this.gray(f, 480); let s = 0; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w]; s += l * l; } return s; }
  /* ---- ตัวหาคน: โหลดเมื่อใช้ครั้งแรก ภาพสดคำนวณใน Worker ภาพนิ่งคำนวณครั้งเดียวต่อภาพ ---- */
  needPerson(r) { if (!wantsPerson(r) || this.person) return Promise.resolve(); return this.personP ||= fetch('person.bin').then(q => q.arrayBuffer()).then(b => { this.person = new Person(b); this.mk = []; }).catch(() => { this.personP = null; }); }
  /* จุดที่แตะบนภาพที่เห็น → ต้นฉบับ แกน y ขึ้น (คู่กับ Subject.at และ toSrc ใน shader) null = ไม่ได้แตะ */
  tapAt(r) {
    if (!r.sub) return null; const c = this.size(r).crop, s = this.src, ar = r.rot % 2 ? s.h / s.w : s.w / s.h, a = (r.str || 0) * Math.PI / 180, kv = r.keyV || 0, kh = r.keyH || 0; let x = c[0] + r.ox * (c[2] - c[0]), y = c[1] + (1 - r.oy) * (c[3] - c[1]);
    if (a) { const n = Math.sin(a), o = Math.cos(a), z = Math.abs(o) + Math.abs(n) * Math.max(ar, 1 / ar), px = (x - .5) * ar / z, py = (y - .5) / z; x = (o * px - n * py) / ar + .5; y = n * px + o * py + .5; }
    if (kv || kh) { const px = x - .5, py = y - .5, k = (1 + kh * px * .9 + kv * py * .9) * (1 + .45 * Math.max(Math.abs(kv), Math.abs(kh))); x = px / k + .5; y = py / k + .5; }
    const q = r.rot === 1 ? [1 - y, x] : r.rot === 2 ? [1 - x, 1 - y] : r.rot === 3 ? [y, 1 - x] : [x, y]; if (r.flip) q[0] = 1 - q[0]; return [...q.map(v => Math.min(.999, Math.max(0, v))), r.osize ?? .3, s.w / s.h];
  }
  /* อ่านภาพเล็กกลับมาโดยไม่ให้ภาพสดหยุดรอการ์ดจอ → Promise<RGBA> หรือ null rect ใช้กับ uFlip แถวแรก = บนสุดเมื่อ flip เป็น 1 */
  async grab(from, rect, w, h, flip = 1) { const gl = this.gl, slot = flip ? 'gq' : 'mf'; this[slot] = this.fbo(this[slot], w, h, false, false); gl.disable(gl.BLEND); this.bind(this[slot]); this.use('copy').tex('uTex', from.t).f('uFlip', flip).f('uRect', ...rect).draw();
    const b = gl.createBuffer(), n = w * h * 4; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, n, gl.STREAM_READ); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); let ok = false;
    for (let i = 0; i < 60 && f && !gl.isContextLost(); i++) { await new Promise(k => setTimeout(k, 5)); const s = gl.clientWaitSync(f, 0, 0); if (s === gl.ALREADY_SIGNALED || s === gl.CONDITION_SATISFIED) { ok = true; break; } if (s === gl.WAIT_FAILED) break; }
    let a = null; if (ok) { a = new Uint8Array(n); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, a); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); } gl.deleteSync(f); gl.deleteBuffer(b); return a; }
  maskPx() { const gl = this.gl; this.mf = this.fbo(this.mf, 256, 256, false, false); this.blit(this.src, this.mf); const a = new Uint8Array(262144); gl.readPixels(0, 0, 256, 256, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; }
  mask(r, off) {
    if (off || !wantsPerson(r)) { if (!off) this.sees = null; return null; }
    if (this.isLive) { const t = performance.now(); if (this.wk === undefined) try { this.wk = new Worker('person.js'); this.wk.onmessage = e => { this.wb = false; const d = e.data; this.liveOn = !!d?.m; if (d?.m) this.put(this.maskL, 256, 256, d.m); if (d) { this.sees = d.who; this.onsee?.(); } }; this.wk.onerror = () => { this.wk = null; }; } catch { this.wk = null; }
      if (this.wk && (!this.wb || t - this.wt > 6000) && !(t - this.wt < 100)) { this.wb = true; this.wt = t; const turn = r.rot, tap = this.tapAt(r); this.grab(this.src, [0, 0, 1, 1], 256, 256, 0).catch(() => null).then(px => { if (px) this.wk?.postMessage({ px, turn, tap }); else this.wb = false; }); } return this.liveOn ? this.maskL : null; }
    const tap = this.tapAt(r), k = [this.src.t, this.srcV, r.rot, String(tap)]; if (!k.every((x, i) => x === this.mk[i])) { if (!this.person) { this.needPerson(r).then(() => this.onsee?.(true)); return null; } const { m, who } = Person.find(this.person, this.maskPx(), r.rot, tap); this.mk = k; this.stillWho = who; this.stillOn = !!m; if (m) this.put(this.maskS, 256, 256, m); } this.sees = this.stillWho; return this.stillOn ? this.maskS : null;
  }
  size(r, src = this.src) {
    /* มูดเป็นแค่โทน สัดส่วนมาจาก r.aspect เท่านั้น (0 หรือ -1 = ไม่ตัด) ผลเป็นพิกัด GL แกน y ขึ้น */
    const turn = r.rot % 2, W = turn ? src.h : src.w, H = turn ? src.w : src.h, z = 1 / Math.max(1, r.zoom || 1), c = r.crop || [0, 0, 1, 1], cw = c[2] - c[0], ch = c[3] - c[1], k = aspectCrop(cw * W, ch * H, r.aspect);
    const sx = v => c[0] + cw * (.5 + (v - .5) * z), sy = v => c[1] + ch * (.5 + (v - .5) * z), x0 = sx(k[0]), x1 = sx(k[2]), y0 = sy(k[1]), y1 = sy(k[3]); return { rect: [x0, y0, x1, y1], crop: [x0, 1 - y1, x1, 1 - y0], w: Math.max(8, Math.round((x1 - x0) * W)), h: Math.max(8, Math.round((y1 - y0) * H)) };
  }
  develop(r, max, half, keep, noMask) {
    const pm = this.mask(r, noMask), pad = [0, 1, 2, 3, 4, 5].map(i => r.pad?.[i] || 0), sp = (r.spots || []).slice(0, 4), s = this.src, z = this.size(r), k = Math.min(1, max / Math.max(z.w, z.h)), w = Math.max(8, Math.round(z.w * k)), h = Math.max(8, Math.round(z.h * k)), turn = r.rot % 2, d = this.fbo(keep, w, h, half && this.half, true);
    this.gl.disable(this.gl.BLEND); this.bind(d); this.use(wantsPerson(r) || sp.length || pad.some(x => x) ? 'devp' : 'dev').tex('uTex', s.t).f('uSize', w, h).f('uCrop', ...z.crop).i('uRot', r.rot).f('uAng', (r.str || 0) * Math.PI / 180).f('uFlipX', r.flip ? 1 : 0).f('uKey', r.keyV || 0, r.keyH || 0).arr('uA', new Float32Array(r.adj)).i('uOptic', r.optic).f('uO', r.amt, r.ox ?? .5, r.oy ?? .5, r.osize ?? .3).tex('uMask', pm || this.black).f('uHasMask', pm ? 1 : 0).f('uPad', pad[0], pad[1], pad[2]).f('uBack', pad[4], pad[5], pad[3]).i('uSpN', sp.length).arr('uSp', Float32Array.from({ length: 40 }, (_, i) => sp[i / 10 | 0]?.[i % 10] || 0)).f('uAR', turn ? s.h / s.w : s.w / s.h).draw(); return this.mip(d);
  }
  outSize(d, fr, max) { const s = Math.min(d.w, d.h), i = frameInset(fr, d.w, d.h), w = d.w + s * (i[0] + i[2]), h = d.h + s * (i[1] + i[3]), k = Math.min(1, max / Math.max(w, h)); return { w: Math.max(8, Math.round(w * k / 2) * 2), h: Math.max(8, Math.round(h * k / 2) * 2), ins: [s * i[0] / w, s * i[1] / h, s * i[2] / w, s * i[3] / h] }; }
  /* target: null = จอ, หรือ fbo */
  mood(d, r, time, target, max) {
    const c = r.cut; if (!c?.mood || c.motion && !this.layer) return this.ins = this.one(d, r, time, target, max), this.ins;
    /* มูดที่สองใช้กรอบและวันที่ของมูดแรก รอยต่อจึงไม่เหลื่อม */
    const like = lookAt(moodOf(r), r.strength, r.frame), o = this.outSize(d, Math.round(like[PI.FRAME]), max), L = c.motion ? this.layD = this.withSrc(this.layer, () => this.develop({ ...r, adj: S.adj.map(() => 0), optic: 0, pad: [0, 0, 0], cut: null, spots: [] }, Math.min(max, 2048), false, this.layD, true)) : null;
    this.mA = this.fbo(this.mA, o.w, o.h, false, false); this.mB = this.fbo(this.mB, o.w, o.h, false, false); this.one(d, r, time, this.mA, max); this.one(d, { ...r, mood: c.mood, look: null, mix: null }, time, this.mB, max, like);
    if (target === null && (this.cv.width !== o.w || this.cv.height !== o.h)) { this.cv.width = o.w; this.cv.height = o.h; }
    this.bind(target); this.use('cut').tex('uA', this.mA.t).tex('uB', this.mB.t).tex('uMask', L ? L.t : this.black).f('uInset', ...o.ins).f('uCut', c.pos, c.ang * Math.PI / 180, c.soft, c.motion ? 1 : 0).f('uSize', d.w, d.h).draw(); return this.ins = o;
  }
  /* ตรงไหนมีสิ่งเคลื่อนไหวตอนถ่าย ของรูปที่เปิดอยู่ */
  setLayer(c) { this.free(this.layer); this.layer = null; if (c) this.layer = this.withSrc(null, () => this.load(c, c.width, c.height)); }
  one(d, r, time, target, max, like) {
    const m = moodOf(r), p = lookAt(m, r.strength, r.frame); if (like) for (const k of ['FRAME', 'FRR', 'FRG', 'FRB', 'DATE']) p[PI[k]] = like[PI[k]]; if (r.fil) { p[PI.MR] = r.fil[0]; p[PI.MG] = r.fil[1]; p[PI.MB] = r.fil[2]; p[PI.MONO] = 1; } const o = this.outSize(d, Math.round(p[PI.FRAME]), max); if (!r.date) p[PI.DATE] = 0; if (r.date && p[PI.DATE] < .5) p[PI.DATE] = 1;
    if (m.c) this.lut(m, r.strength); if (p[PI.DATE] > .5) this.date(r.date, p[PI.DATE] > 1.5);
    if (target === null) { if (this.cv.width !== o.w || this.cv.height !== o.h) { this.cv.width = o.w; this.cv.height = o.h; } }
    this.gl.disable(this.gl.BLEND); this.bind(target); this.use('mood').tex('uTex', d.t).tex('uLut', this.lutTex).tex('uDate', this.dateTex).arr('uP', p).f('uSize', d.w, d.h).f('uInset', ...o.ins).f('uSeed', r.seed).f('uTime', time).f('uUseLut', m.c ? 1 : 0).f('uUseHsl', m.h ? 1 : 0).arr('uHsl', new Float32Array((m.h || Array(24).fill(0)).map(x => x * r.strength))).draw(); return o;
  }
  lut(m, s) { const k = m.id + s; if (k === this.lutKey) return; this.lutKey = k; const f = m.c.map(curveTable), a = new Uint8Array(1024); for (let i = 0; i < 256; i++) { const x = i / 255; [1, 2, 3, 0].forEach((c, j) => a[i * 4 + j] = Math.round(clamp(x + (f[c][i] - x) * s, 0, 1) * 255)); } this.put(this.lutTex, 256, 1, a); }
  date(s, video) {
    const k = s + video; if (k === this.dateKey) return; this.dateKey = k; const c = document.createElement('canvas'); c.width = 512; c.height = 87; const x = c.getContext('2d'); x.strokeStyle = x.fillStyle = '#fff'; x.lineWidth = 7; x.lineCap = 'round';
    if (video) { x.font = 'bold 60px ui-monospace,Menlo,monospace'; x.fillText(s, 4, 64, 500); }
    else { const n = s.length, cw = 512 / n, G = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' }; [...s].forEach((ch, i) => { const X = i * cw + cw * .2, W = cw * .55, T = 14, M = 43, B = 72, L = { a: [X, T, X + W, T], b: [X + W, T, X + W, M], c: [X + W, M, X + W, B], d: [X, B, X + W, B], e: [X, M, X, B], f: [X, T, X, M], g: [X, M, X + W, M] }; for (const q of G[ch] || '') { const l = L[q]; x.beginPath(); x.moveTo(l[0], l[1]); x.lineTo(l[2], l[3]); x.stroke(); } }); }
    const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.dateTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c);
  }
  show(r, time, max) { this.dev = this.develop(r, max, false, this.dev); return this.mood(this.dev, r, time, null, 4096); }
  /* รูปย่อของมูด: ใช้ dev ภาพเล็กร่วมกันทุกมูด */
  thumbBase(r) { this.small = this.develop({ ...r, aspect: .75, pad: [r.pad?.[0] || 0, r.pad?.[1] || 0, 0], cut: null, spots: [] }, 200, false, this.small, true); }
  /* id ขึ้นต้น ~ = ตัวเลือกในถาดผสม "~ชั้น:ตัวเลือก" */
  thumb(r, id, ctx) {
    const own = id[0] === '~', k = +id[1]; if (own) { const x = mixCopy(r.mix); x.id[k] = id.slice(3); if (k < 3) x.amt[k] = 1; r = { ...r, mix: x, frame: k === 3 }; } else r = { ...r, mood: id, look: null, mix: null };
    const gl = this.gl, o = this.outSize(this.small, Math.round(r.frame ? moodOf(r).v[PI.FRAME] : 0), 200); this.tf = this.fbo(this.tf, o.w, o.h, false, false); this.mood(this.small, { ...r, fil: null, strength: 1, date: '', cut: null }, 0, this.tf, 200);
    const a = new Uint8ClampedArray(o.w * o.h * 4); gl.readPixels(0, 0, o.w, o.h, gl.RGBA, gl.UNSIGNED_BYTE, a); const im = new ImageData(o.w, o.h), row = o.w * 4; for (let y = 0; y < o.h; y++) im.data.set(a.subarray(y * row, y * row + row), (o.h - 1 - y) * row); ctx.canvas.width = o.w; ctx.canvas.height = o.h; ctx.putImageData(im, 0, 0);
  }
  /* วาดเต็มความละเอียดลงจอแล้วคัดลอกออกในจังหวะเดียว จอจึงไม่กะพริบ */
  export(r, max) { const W = this.cv.width, H = this.cv.height, lv = this.isLive; this.isLive = false; const d = this.develop(r, max, true, null); this.isLive = lv; const o = this.mood(d, r, 0, null, Math.min(4096, max)); const c = document.createElement('canvas'); c.width = o.w; c.height = o.h; c.getContext('2d').drawImage(this.cv, 0, 0); this.free(d); this.cv.width = W; this.cv.height = H; return c; }
  /* ภาพใน src → canvas 2D (ใช้เก็บต้นฉบับ) */
  dump(f = this.src) { const W = this.cv.width, H = this.cv.height; this.cv.width = f.w; this.cv.height = f.h; this.gl.disable(this.gl.BLEND); this.bind(null); this.use('copy').tex('uTex', f.t).f('uFlip', 0).f('uRect', 0, 0, 1, 1).draw(); const c = document.createElement('canvas'); c.width = f.w; c.height = f.h; c.getContext('2d').drawImage(this.cv, 0, 0); this.cv.width = W; this.cv.height = H; return c; }

  /* ---- รวมเฟรม: วิธีเดียวกับแอป (LIGHTEN DARKEN MEAN MEDIAN RGB ANAGLYPH DIFF PRO) ---- */
  stackBegin(op, o = {}) {
    if ((op === 'MEAN' || op === 'PRO') && !this.half) throw Error('half'); const { w, h } = this.src, gl = this.gl, st = this.st = { op, gain: o.gain || 1, hand: !!o.hand, trim: !!o.trim, empty: !!o.empty, moves: [], n: 0, N: 0, b: 0, w, h, lev: [] };
    st.batch = this.fbo(null, w, h, op === 'MEAN' || op === 'PRO', op === 'DIFF'); if (op === 'MEAN') { st.main = this.fbo(null, w, h, true, false); this.clear(st.main); } this.clear(st.batch); if (op === 'DARKEN') { gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); } st.res = this.fbo(null, w, h, false, true);
  }
  /* หาฉากว่างจากเฟรมย่อ 16 ใบล่าสุด (คู่กับ lookScene ใน Engine.kt) */
  lookScene() {
    const gl = this.gl, st = this.st; if (st.empty || st.w < 32 || st.h < 32) return; const a = st.tiles ||= this.fbo(null, (st.w >> 2) * 4, (st.h >> 2) * 4, false, false), tw = a.w / 4, th = a.h / 4, k = st.n % 16;
    this.blit(this.src, a, undefined, [k % 4 * tw, (k >> 2) * th, tw, th]); if (st.n >= 2) { st.scene ||= this.fbo(null, tw, th, false, false); this.bind(st.scene); this.use('scene').tex('uTex', a.t).i('uN', Math.min(st.n + 1, 16)).draw(); }
  }
  pass(mode, tx = 0, ty = 0, bg = this.black, W = 1) { const st = this.st, H = st.H; this.use('stack').tex('uTex', this.src.t).tex('uBg', bg).tex('uDark', this.black).tex('uMed', st.scene?.t || this.black).f('uHasMed', st.scene ? 1 : 0).f('uSize', st.w, st.h).f('uX', 1, 0, tx, ty).f('uEv', 1).f('uW', W).f('uUseDark', 0).f('uPersp', H ? 1 : 0); if (H) this.f('uH0', H[0], H[1], H[2]).f('uH1', H[3], H[4], H[5]).f('uH2', H[6], H[7], H[8]); this.i('uMode', mode).draw(); }
  stackAdd() {
    const gl = this.gl, st = this.st; if (this.src.w !== st.w || this.src.h !== st.h) return false; let tx = 0, ty = 0;
    if (st.hand) { // หาจุดเด่นที่ตรงกันกับเฟรมแรก แล้วดัดเฟรมนี้ให้ทับพอดี หาไม่ได้ใช้การเลื่อนทั้งภาพแทน
      const q = this.gray(this.src, 640), g = { l: Uint8Array.from(q.g, x => x * 255), w: q.w, h: q.h }, sh = () => { let s = 0; const { l, w, h } = g; for (let y = 1; y < h - 1; y += 2) for (let x = 1; x < w - 1; x++) { const i = y * w + x; s += (4 * l[i] - l[i - 1] - l[i + 1] - l[i - w] - l[i + w]) ** 2; } return s; }, s = st.op === 'PRO' && st.n < 2 ? sh() : 0; st.H = null;
      if (st.ref && st.op === 'PRO' && st.n === 1 && !st.moved && s > st.sharp * 1.25) { st.ref = null; st.moved = true; st.n = 0; st.moves = []; this.free(st.bg); st.bg = null; this.clear(st.batch); }
      if (!st.ref) { st.ref = g; st.sharp = s; }
      else { const f = m => { const k = Match.quarter(m); return k.f ||= { g: Float32Array.from(k.l, x => x / 255), w: k.w, h: k.h }; }, d = shift(f(st.ref), f(g), 14), m = Match.find(st.ref, g, d ? d.x * 4 : 0, d ? d.y * 4 : 0), zx = st.w / g.w, zy = st.h / g.h; st.pts = m?.pts || 0; if (!m && !d) return true; st.H = m ? Match.toFull(m.h, zx, zy) : [1, 0, d.x * 4 * zx, 0, 1, d.y * 4 * zy, 0, 0, 1]; st.moves.push(st.H); }
    }
    if (st.op === 'DIFF' || st.op === 'GHOST') this.lookScene();
    gl.disable(gl.BLEND); this.bind(st.batch); gl.blendEquation(gl.FUNC_ADD);
    if (st.op === 'LIGHTEN' || st.op === 'DARKEN') { gl.enable(gl.BLEND); gl.blendEquation(st.op === 'LIGHTEN' ? gl.MAX : gl.MIN); gl.blendFunc(gl.ONE, gl.ONE); this.pass(1, tx, ty); }
    else if (st.op === 'MEAN') { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); this.pass(0, tx, ty); if (++st.b === 16) { this.bind(st.main); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); this.use('stack').tex('uTex', st.batch.t).tex('uBg', this.black).tex('uDark', this.black).f('uSize', st.w, st.h).f('uX', 1, 0, 0, 0).f('uPersp', 0).f('uW', st.N).i('uMode', 7).draw(); st.N += 16; st.b = 0; gl.disable(gl.BLEND); this.clear(st.batch); } }
    else if (st.op === 'PRO') { if (!st.n) { st.bg = this.clone(this.src, true); this.bind(st.batch); } gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); this.pass(8, 0, 0, st.bg.t, st.n ? 0 : 1); }
    else if (st.op === 'GHOST') { // ดึงทั้งภาพกลับหาฉากแรกทีละนิดก่อนวางเฟรมใหม่ เงาเก่าจึงจางลงตามอายุ
      if (!st.n) { st.bg = this.clone(this.src, true); this.bind(st.batch); this.pass(9, 0, 0, st.bg.t, 0); } else {
        if (st.scene) { // เพิ่งรู้ว่าฉากว่างเป็นอย่างไร: วางคนจากเฟรมแรกเป็นเงาเก่า แล้วค่อยๆ เปลี่ยนฉากหลังเป็นฉากว่าง
          gl.enable(gl.BLEND); if (st.n === 2) { gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); this.withSrc(st.bg, () => this.pass(9, 0, 0, st.bg.t, .85 * .78)); }
          this.bind(st.bg); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE); this.pass(10); this.mip(st.bg); this.bind(st.batch); }
        gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, .22); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); this.withSrc(st.bg, () => this.pass(9, 0, 0, st.bg.t, 0)); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.pass(9, 0, 0, st.bg.t, .85); } }
    else if (st.op === 'MEDIAN') this.median(0, this.clone(this.src));
    else if (st.op === 'RGB' || st.op === 'ANAGLYPH') { const n = st.n; if (st.op === 'RGB') gl.colorMask(n === 0, n === 1, n === 2, true); else gl.colorMask(n === 0, n === 1, n === 1, true); this.pass(1); gl.colorMask(true, true, true, true); }
    else { if (!st.n) { st.bg = this.clone(this.src, true); this.blit(this.src, st.batch); } else { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); this.pass(5, 0, 0, st.bg.t); gl.disable(gl.BLEND); this.mip(st.batch); } }
    st.H = null; st.n++; gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND); return true;
  }
  median(l, f) { const L = this.st.lev; (L[l] ||= []).push(f); if (L[l].length < 3) return; const [a, b, c] = L[l]; L[l] = []; const o = this.fbo(null, f.w, f.h, false, false); this.gl.disable(this.gl.BLEND); this.bind(o); this.use('median').tex('uA', a.t).tex('uB', b.t).tex('uTex', c.t).draw(); [a, b, c].forEach(x => this.free(x)); this.median(l + 1, o); }
  /* ผลรวมตอนนี้ → res */
  stackView(end) {
    const st = this.st, a = st.op === 'MEAN'; let from = st.batch, rc = [0, 0, 1, 1]; this.srcV++;
    if (end && st.trim && st.moves.length) { rc = Match.overlap(st.moves, st.w, st.h); this.free(st.res); st.res = this.fbo(null, Math.round((rc[2] - rc[0]) * st.w), Math.round((rc[3] - rc[1]) * st.h), false, true); } if (st.op === 'MEDIAN') from = [...st.lev].reverse().find(l => l && l.length)?.[0] || this.src; this.gl.disable(this.gl.BLEND); this.bind(st.res);
    this.use('resolve').tex('uTex', a ? st.main.t : from.t).tex('uB', a && st.b ? st.batch.t : st.op === 'DIFF' && st.scene ? st.bg.t : this.black).tex('uG', st.scene?.t || this.black).tex('uGB', this.black).i('uMode', a ? 0 : st.op === 'PRO' ? 8 : st.op === 'DIFF' && st.scene ? 5 : 1).f('uN', a ? st.N : st.n).f('uHor', 0).f('uGainL', st.gain).f('uRect', ...rc).draw(); return this.mip(st.res);
  }
  /* ตรงไหนมีสิ่งเคลื่อนไหว (ขาว = มาก) */
  ghosts() { const st = this.st, k = Math.min(1, 1024 / Math.max(st.w, st.h)), f = this.fbo(null, Math.round(st.w * k), Math.round(st.h * k), false, false); this.gl.disable(this.gl.BLEND); this.bind(f); this.use('resolve').tex('uTex', st.batch.t).i('uMode', 9).f('uRect', 0, 0, 1, 1).draw(); const c = this.dump(f); this.free(f); return c; }
  /* ภาพก่อนหน้าซ้อนจางบนภาพสด ช่วยเล็ง */
  guide(f, a) { const gl = this.gl; gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendColor(0, 0, 0, a); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); this.bind(this.src); this.use('copy').tex('uTex', f.t).f('uFlip', 0).f('uRect', 0, 0, 1, 1).draw(); gl.disable(gl.BLEND); this.mip(this.src); }
  withSrc(f, fn) { const s = this.src; this.src = f; try { return fn(); } finally { this.src = s; } }
  stackEnd() { const st = this.st; if (!st) return; [st.batch, st.main, st.res, st.bg, st.tiles, st.scene, ...st.lev.flat()].forEach(f => this.free(f)); this.st = null; }
  /* สลิตสแกน: เก็บทีละแถบตามเวลา p0→p1 (0..1) */
  slit(p0, p1, centre) { const st = this.st, gl = this.gl, x0 = Math.floor(p0 * st.w), x1 = Math.min(st.w, Math.ceil(p1 * st.w)); if (x1 <= x0) return; const d = (x1 - x0) / st.w; this.blit(this.src, st.batch, centre ? [.5 - d / 2, 0, .5 + d / 2, 1] : [x0 / st.w, 0, x1 / st.w, 1], [x0, 0, x1 - x0, st.h]); st.n++; }
  /* พาโนรามา: หมุนไปทางไหนก่อน ถือเป็นทิศนั้น ต่อครึ่งด้านนั้นของเฟรมใหม่ X = ระยะจากเฟรมแรก */
  panoBegin() { const k = Math.min(1, 1280 / this.src.h), h = Math.round(this.src.h * k), w = Math.round(this.src.w * k), W = Math.min(this.maxTex, w * 6); this.pn = { t: new Turn, deg: 0, w, h, W, X: 0, Y: 0, dir: 0, base: 0, lx: 0, up: 0, dn: 0, f: this.fbo(null, W, h, false, false) }; this.clear(this.pn.f); this.blit(this.src, this.pn.f, undefined, [0, 0, w, h]); this.pn.g = this.gray(this.src, 192); }
  /* rot = มุมที่หมุนตั้งแต่ครั้งก่อนจากไจโร ไม่มีก็ใช้ภาพอย่างเดียว */
  panoAdd(rot) { const p = this.pn, g = this.gray(this.src, 192), d = p.t.step(shift(p.g, g, 26), rot, g.w); p.g = g; if (!d) return 'fast'; p.X -= d.x * p.w / g.w; p.Y -= d.y * p.h / g.h; if (p.t.k) p.deg = Math.abs(p.X * g.w / p.w / p.t.k) * 180 / Math.PI; if (Math.abs(p.Y) > p.h * .25) p.Y = Math.sign(p.Y) * p.h * .25; if (!p.dir) { if (Math.abs(p.X) < 6) return ''; p.dir = Math.sign(p.X); if (p.dir < 0) { const c = this.fbo(null, p.w, p.h, false, false); this.blit(p.f, c, [0, 0, p.w / p.W, 1]); this.clear(p.f); p.base = p.W - p.w; this.blit(c, p.f, undefined, [p.base, 0, p.w, p.h]); this.free(c); } }
    const x = Math.round(p.X * p.dir), y = Math.round(p.Y); if (x + p.w > p.W) return 'full'; if (x - p.lx < 3) return ''; p.lx = x; p.up = Math.max(p.up, y); p.dn = Math.min(p.dn, y); const c = Math.floor(p.w / 2); if (p.dir > 0) this.blit(this.src, p.f, [c / p.w, 0, 1, 1], [x + c, y, p.w - c, p.h]); else this.blit(this.src, p.f, [0, 0, c / p.w, 1], [p.base - x, y, c, p.h]); return ''; }
  panoView() { const p = this.pn, W = p.lx + p.w, y0 = Math.max(0, p.up), y1 = p.h + Math.min(0, p.dn), H = Math.max(16, y1 - y0); const o = this.fbo(null, W, H, false, true); const L = p.dir < 0 ? p.base - p.lx : 0; this.blit(p.f, o, [L / p.W, y0 / p.h, (L + W) / p.W, y1 / p.h]); return this.mip(o); }
  panoEnd() { this.free(this.pn?.f); this.pn = null; }
}
/* หาว่าภาพ b เลื่อนจาก a เท่าไร: b(x+d) = a(x) หยาบก่อนแล้วละเอียดถึงเศษพิกเซล คืน null ถ้าไม่มั่นใจ */
function shift(a, b, R) {
  if (a.w !== b.w || a.h !== b.h) return null; const half = q => { const w = q.w >> 2, h = q.h >> 2, g = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) s += q.g[(y * 4 + j) * q.w + x * 4 + i]; g[y * w + x] = s / 16; } return { g, w, h }; };
  a.q ||= half(a); b.q ||= half(b); const mean = q => q.m ??= q.g.reduce((s, x) => s + x, 0) / q.g.length;
  const cost = (p, q, dx, dy, st) => { const off = mean(q) - mean(p); let s = 0, n = 0; const x0 = Math.max(0, -dx), x1 = Math.min(p.w, p.w - dx), y0 = Math.max(0, -dy), y1 = Math.min(p.h, p.h - dy); for (let y = y0; y < y1; y += st) for (let x = x0; x < x1; x += st) { s += Math.abs(q.g[(y + dy) * p.w + x + dx] - p.g[y * p.w + x] - off); n++; } return s / Math.max(1, n); };
  const r = Math.ceil(R / 4); let B = 9, bx = 0, by = 0; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const c = cost(a.q, b.q, x, y, 1) + 1e-5 * (Math.abs(x) + Math.abs(y)); if (c < B) { B = c; bx = x; by = y; } }
  let cx = bx * 4, cy = by * 4; B = 9; for (let y = cy - 3; y <= cy + 3; y++) for (let x = cx - 3; x <= cx + 3; x++) { const c = cost(a, b, x, y, 2); if (c < B) { B = c; bx = x; by = y; } }
  if (Math.abs(bx) >= R + 3 || Math.abs(by) >= R + 3) return null; const C = (x, y) => cost(a, b, x, y, 1), c0 = C(bx, by), sub = (m, p) => { const d = m + p - 2 * c0; return d > 1e-6 ? clamp((m - p) / (2 * d), -.5, .5) : 0; };
  return { x: bx + sub(C(bx - 1, by), C(bx + 1, by)), y: by + sub(C(bx, by - 1), C(bx, by + 1)), c: c0 };
}
