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
const newRecipe = () => ({ mood: 'natural', strength: 1, frame: true, adj: S.adj.map(() => 0), optic: 0, amt: .5, aspect: 0, rot: 0, flip: false, seed: Math.random(), date: '', zoom: 1 });

class Engine {
  constructor(canvas) {
    this.cv = canvas; const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!gl) throw Error('webgl2');
    this.half = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    this.maxTex = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), 8192); gl.bindVertexArray(gl.createVertexArray());
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    this.pr = {}; for (const k of ['copy', 'dev', 'mood']) this.pr[k] = this.prog(S.gl[k]);
    this.src = null; this.dev = null; this.out = null; this.small = null; this.lutTex = this.tex2(); this.dateTex = this.tex2(); this.black = this.tex2(); this.put(this.black, 1, 1, new Uint8Array([0, 0, 0, 0])); this.put(this.lutTex, 1, 1, new Uint8Array(4)); this.put(this.dateTex, 1, 1, new Uint8Array(4)); this.dateKey = ''; this.lutKey = '';
  }
  prog(frag) {
    const gl = this.gl, sh = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error('shader: ' + gl.getShaderInfoLog(h)); return h; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, S.gl.vert)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error('link: ' + gl.getProgramInfoLog(p)); return { p, l: {} };
  }
  P(n) { return this.pr[n] || (this.pr[n] = this.prog(S.gl[n])); }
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
  load(img, w, h) { const gl = this.gl; this.src = this.fbo(this.src, w, h, false, true); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.src.t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); return this.mip(this.src); }
  size(r, src = this.src) {
    const turn = r.rot % 2, W = turn ? src.h : src.w, H = turn ? src.w : src.h, z = 1 / Math.max(1, r.zoom || 1), a = r.aspect || (r.strength > .02 ? MOODS[r.mood].v[PI.ASPECT] : 0);
    const k = aspectCrop(W, H, a), x0 = .5 + (k[0] - .5) * z, x1 = .5 + (k[2] - .5) * z, y0 = .5 + (k[1] - .5) * z, y1 = .5 + (k[3] - .5) * z; return { crop: [x0, 1 - y1, x1, 1 - y0], w: Math.max(8, Math.round((x1 - x0) * W)), h: Math.max(8, Math.round((y1 - y0) * H)) };
  }
  develop(r, max, half, keep) {
    const s = this.src, z = this.size(r), k = Math.min(1, max / Math.max(z.w, z.h)), w = Math.max(8, Math.round(z.w * k)), h = Math.max(8, Math.round(z.h * k)), turn = r.rot % 2, d = this.fbo(keep, w, h, half && this.half, true);
    this.gl.disable(this.gl.BLEND); this.bind(d); this.use('dev').tex('uTex', s.t).f('uSize', w, h).f('uCrop', ...z.crop).i('uRot', r.rot).f('uAng', 0).f('uFlipX', r.flip ? 1 : 0).f('uKey', 0, 0).arr('uA', new Float32Array(r.adj)).i('uOptic', r.optic).f('uO', r.amt, .5, .5, .3).f('uAR', turn ? s.h / s.w : s.w / s.h).draw(); return this.mip(d);
  }
  outSize(d, fr, max) { const s = Math.min(d.w, d.h), i = frameInset(fr, d.w, d.h), w = d.w + s * (i[0] + i[2]), h = d.h + s * (i[1] + i[3]), k = Math.min(1, max / Math.max(w, h)); return { w: Math.max(8, Math.round(w * k / 2) * 2), h: Math.max(8, Math.round(h * k / 2) * 2), ins: [s * i[0] / w, s * i[1] / h, s * i[2] / w, s * i[3] / h] }; }
  /* target: null = จอ, หรือ fbo */
  mood(d, r, time, target, max) {
    const m = MOODS[r.mood], p = lookAt(m, r.strength, r.frame), o = this.outSize(d, Math.round(p[PI.FRAME]), max); if (!r.date) p[PI.DATE] = 0; if (r.date && p[PI.DATE] < .5) p[PI.DATE] = 1;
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
  thumbBase(r) { this.small = this.develop({ ...r, mood: 'natural', aspect: .75 }, 200, false, this.small); }
  thumb(r, id, ctx) {
    const gl = this.gl, o = this.outSize(this.small, Math.round(r.frame ? MOODS[id].v[PI.FRAME] : 0), 200); this.tf = this.fbo(this.tf, o.w, o.h, false, false); this.mood(this.small, { ...r, mood: id, strength: 1, date: '' }, 0, this.tf, 200);
    const a = new Uint8ClampedArray(o.w * o.h * 4); gl.readPixels(0, 0, o.w, o.h, gl.RGBA, gl.UNSIGNED_BYTE, a); const im = new ImageData(o.w, o.h), row = o.w * 4; for (let y = 0; y < o.h; y++) im.data.set(a.subarray(y * row, y * row + row), (o.h - 1 - y) * row); ctx.canvas.width = o.w; ctx.canvas.height = o.h; ctx.putImageData(im, 0, 0);
  }
  /* วาดเต็มความละเอียดลงจอแล้วคัดลอกออกในจังหวะเดียว จอจึงไม่กะพริบ */
  export(r, max) { const W = this.cv.width, H = this.cv.height; const d = this.develop(r, max, true, null); const o = this.mood(d, r, 0, null, Math.min(4096, max)); const c = document.createElement('canvas'); c.width = o.w; c.height = o.h; c.getContext('2d').drawImage(this.cv, 0, 0); this.free(d); this.cv.width = W; this.cv.height = H; return c; }
  /* ภาพใน src → canvas 2D (ใช้เก็บต้นฉบับ) */
  dump(f = this.src) { const W = this.cv.width, H = this.cv.height; this.cv.width = f.w; this.cv.height = f.h; this.gl.disable(this.gl.BLEND); this.bind(null); this.use('copy').tex('uTex', f.t).f('uFlip', 0).f('uRect', 0, 0, 1, 1).draw(); const c = document.createElement('canvas'); c.width = f.w; c.height = f.h; c.getContext('2d').drawImage(this.cv, 0, 0); this.cv.width = W; this.cv.height = H; return c; }

  /* ---- รวมเฟรม: 'max' เก็บส่วนสว่างสุด (เส้นไฟ), 'avg' เฉลี่ยในแสงเชิงเส้น (น้ำนุ่ม/กลางคืน) ---- */
  stackBegin(kind, gain) { const { w, h } = this.src; if (kind === 'avg' && !this.half) throw Error('half'); const st = this.st = { kind, gain, n: 0, N: 0, b: 0, w, h }; st.batch = this.fbo(null, w, h, kind === 'avg', false); if (kind === 'avg') { st.main = this.fbo(null, w, h, true, false); this.clear(st.main); } this.clear(st.batch); st.res = this.fbo(null, w, h, false, true); }
  stackAdd() {
    const gl = this.gl, st = this.st; if (this.src.w !== st.w || this.src.h !== st.h) return false; gl.enable(gl.BLEND); this.bind(st.batch); if (st.kind === 'max') { gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); } else { gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE); }
    this.use('stack').tex('uTex', this.src.t).tex('uBg', this.black).tex('uDark', this.black).f('uSize', st.w, st.h).f('uX', 1, 0, 0, 0).f('uEv', 1).f('uW', 1).f('uUseDark', 0).i('uMode', st.kind === 'max' ? 1 : 0).draw(); st.n++; st.b++;
    if (st.kind === 'avg' && st.b === 16) { this.bind(st.main); gl.blendEquation(gl.FUNC_ADD); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); this.use('stack').tex('uTex', st.batch.t).tex('uBg', this.black).tex('uDark', this.black).f('uSize', st.w, st.h).f('uX', 1, 0, 0, 0).f('uW', st.N).i('uMode', 7).draw(); st.N += 16; st.b = 0; gl.disable(gl.BLEND); this.clear(st.batch); }
    gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND); return true;
  }
  /* ผลรวมตอนนี้ → res แล้วใช้แทน src ชั่วคราว */
  stackView() {
    const st = this.st; this.gl.disable(this.gl.BLEND); this.bind(st.res); const a = st.kind === 'avg', batch = a && !st.b ? this.black : st.batch.t;
    this.use('resolve').tex('uTex', a ? st.main.t : st.batch.t).tex('uB', a ? batch : this.black).tex('uG', this.black).tex('uGB', this.black).i('uMode', a ? 0 : 1).f('uN', a ? st.N : 0).f('uHor', 0).f('uGainL', st.gain).f('uRect', 0, 0, 1, 1).draw(); return this.mip(st.res);
  }
  withSrc(f, fn) { const s = this.src; this.src = f; try { return fn(); } finally { this.src = s; } }
  stackEnd() { const st = this.st; if (!st) return; this.free(st.batch); this.free(st.main); this.free(st.res); this.st = null; }
}
