/* โปสการ์ด: กระดาษขาว รูปที่ใส่มูดแล้ว ข้อความสองบรรทัด รายละเอียด และโลโก้ สูตรเดียวกับ Postcard.kt โหลดหลัง app.js
   o = ข้อความของรูปนี้ { a, b, place, gps, sky, temp } ผู้ใช้ใส่เองทุกช่อง  s = หน้าตา จำไว้ใช้ใบต่อไป */
const Card = {
  LO: .6, HI: 2, FACE: ['Plex', 'CardBold', 'CardHand', 'CardSerif'], drafts: {}, pic: null, id: 0, n: 0, file: null, t: 0,
  text(id) { return this.drafts[id] ||= { a: '', b: '', place: '', gps: '', sky: -1, temp: '' }; },
  get s() { if (this._s) return this._s; const q = LS.get('card', {}), old = 'form' in q ? {} : { over: false, x: 0, y: 1 }; /* ค่าจาก 0.4.2 กลับไปวางข้อความแบบเดิม */ return this._s = { font: 0, size: 1, small: 1, over: false, x: 0, y: 1, logo: set.note !== 0, date: true, mood: true, form: 0, fill: false, ...q, ...old }; },
  put(o) { Object.assign(this.s, o); LS.set('card', this.s); cardDraw(); },
  coord: (a, b, n) => `${Math.abs(a).toFixed(n)}° ${a < 0 ? 'S' : 'N'}  ${Math.abs(b).toFixed(n)}° ${b < 0 ? 'W' : 'E'}`,
  /* ที่ไหน อากาศอย่างไร / มูดและวันที่ */
  where(o) { const k = S.card[1][o.sky], c = /^-?\d+$/.test(o.temp) ? `${+o.temp} °C` : ''; return [o.place.trim(), o.gps.trim(), [k ? tr(...k) : '', c].filter(Boolean).join(' ')].filter(Boolean); },
  stamp(s, md, ts) { const d = new Date(ts); return [s.mood ? md.y ? md.en + ' ' + md.y : md.en : '', s.date ? `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}` : ''].filter(Boolean); },
  /* เรียงรายละเอียดลงบรรทัด ไม่ตัดกลางรายการ */
  pack(l, max, wide) { const o = []; for (const x of l) { const j = o.length ? o.at(-1) + '  ·  ' + x : x; if (o.length && wide(j) <= max) o[o.length - 1] = j; else o.push(x); } return o; },
  async fonts(s) { const l = [`600 40px Plex`, `400 40px Plex`, `600 40px ${this.FACE[s.font]}`]; if (!l.every(f => document.fonts?.check(f, 'แสง saeng'))) await Promise.all(l.map(f => document.fonts?.load(f, 'แสง saeng'))).catch(() => { }); },
  /* คืนค่า [x, y, กว้าง, สูง] ของรูปบนการ์ด เป็นสัดส่วน 0..1 ใช้ตอนลากข้อความ */
  draw(c, p, md, ts, o, s) {
    const [, , fw, fh, clear] = S.card[2][s.form], fix = fw > 0, L = p.width >= p.height, ar = p.height / p.width, w = fix ? fw : L ? 1800 : 1350, edge = fix ? Math.min(fw, fh) : w, m = edge * .05, z = edge * (!fix && L ? 1 : 1.15), gap = edge * .022, x = c.getContext('2d');
    const F = (i, px) => s.font ? `600 ${px}px ${this.FACE[s.font]},Plex,sans-serif` : `${i ? 400 : 600} ${px}px Plex,sans-serif`, P = px => `400 ${px}px Plex,sans-serif`, W = (t, f) => { x.font = f; return x.measureText(t).width; }, fit = (t, f, px, max) => { let n = W(t, f(px)); for (let i = 0; i < 3 && n > max; i++) { px *= max / n * .999; n = W(t, f(px)); } return { t, px, w: n, f: f(px) }; };
    const words = [[o.a.trim(), 1, 0], [o.b.trim(), .62, 1]].filter(r => r[0]);
    /* ข้อความหลัก ยาวเกินที่ว่าง = ย่อให้พอดี บรรทัดสองไม่ใหญ่กว่าบรรทัดแรก */
    const rows = (big, room) => { let y = 0, top = 1e9; return words.map(([t, q, i]) => { const f = v => F(i, v), r = fit(t, f, Math.min(big * q, fit(t, f, big * q, room).px, top), room); r.i = i; top = r.px * .62; r.y = y + r.px * 1.1; y += r.px * 1.5; return r; }); };
    /* แถบใต้ภาพ q = ย่อทั้งแถบเมื่อกินที่ของรูปมากเกินไป  มูดและวันที่ชิดขวาแนวเดียวกับข้อความ */
    const foot = (band, q) => {
      const d = z * .032 * s.small * q, u = z * .085 * q, lw = s.logo ? this.wide(x, u) : 0, st = this.stamp(s, md, ts), big = z * .055 * s.size * q, rw = Math.min(Math.max(0, ...st.map(t => W(t, P(d)))), band * .45), wide = s.over ? [] : rows(big, band), near = s.over || s.x >= .34 || !st.length ? [] : rows(big, band - rw - edge * .03);
      /* ข้อความยาวต้องไม่เล็กลงเพราะแบ่งที่ให้มูดกับวันที่: ย้ายสองอย่างนั้นลงแถวรายละเอียดแทน */
      const old = near.length && near[0].px >= wide[0].px * .8, main = old ? near : wide, y0 = Math.max(main[0]?.y || 0, d * 1.1);
      const side = old ? st.map((t, i) => ({ ...fit(t, P, d, rw), y: i ? Math.max(main[1]?.y || 0, y0 + d * 1.45) : y0 })) : [], dmax = band - (s.logo ? lw + edge * .03 : 0), det = this.pack([...this.where(o), ...(old ? [] : st.reverse())], dmax, t => W(t, P(d))).map((t, i) => ({ ...fit(t, P, d, dmax), y: d * (1.55 * i + 1.1) }));
      const dh = det.length * d * 1.55, low = Math.max(dh, s.logo ? u * .7 : 0), a = main.at(-1), b = side.at(-1), text = Math.max(a ? a.y + a.px * .4 : 0, b ? b.y + d * .4 : 0), body = text ? text + (low > 0 ? gap * .6 : 0) : 0; return { main, side, det, dh, u, lw, body, low, h: body + low > 0 ? gap + body + low : 0 };
    };
    const full = w - 2 * m; let f = foot(full, 1), band = full, pw = full, ph = pw * ar, top = m, H = Math.floor(m + ph + (f.h ? f.h + gap * 1.2 : m));
    if (fix) {
      H = fh; const room = H - m - Math.max(m, H * clear / 100); let q = f.h > room * .42 ? room * .42 / f.h : 1; f = foot(full, q);
      if (s.fill) ph = room - f.h; else { band = Math.max(full * .7, Math.min(full, (room - f.h) / ar)); f = foot(band, q); for (let i = 0; i < 3 && f.h > room * .42; i++) { q *= room * .42 / f.h; f = foot(band, q); } pw = Math.min(band, (room - f.h) / ar); ph = pw * ar; }
      top = Math.max(m, Math.min((H - ph - f.h) / 2, m + room - ph - f.h));
    }
    c.width = w; c.height = H; x.fillStyle = '#f7f5f0'; x.fillRect(0, 0, w, H); const px = (w - pw) / 2, bx = (w - band) / 2, fy = top + ph + gap; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    if (fix && s.fill) { const sw = Math.min(p.width, p.height * pw / ph), sh = Math.min(p.height, p.width * ph / pw); x.drawImage(p, (p.width - sw) / 2, (p.height - sh) / 2, sw, sh, px, top, pw, ph); } else x.drawImage(p, px, top, pw, ph);
    const put = (l, x0, room, at, yy) => { if (!l.length) return; const bw = Math.max(...l.map(q => q.w)), al = at < .34 ? 0 : at < .67 ? .5 : 1, z1 = l.at(-1), y0 = yy(z1.y + z1.px * .4); for (const q of l) { x.font = q.f; x.fillStyle = s.over ? '#fff' : q.i ? '#4a4741' : '#1b1a18'; if (s.over) { x.shadowColor = '#000000c0'; x.shadowBlur = q.px * .24; x.shadowOffsetY = q.px * .03; } x.fillText(q.t, x0 + at * (room - bw) + (bw - q.w) * al, y0 + q.y); } x.shadowColor = 'transparent'; x.shadowBlur = x.shadowOffsetY = 0; };
    if (s.over) { const inn = m * .8, big = z * .055 * s.size, cap = words.length ? Math.min(1, (ph - 2 * inn) / words.reduce((a, r) => a + r[1] * big * 1.5, 0)) : 1; put(rows(big * cap, pw - 2 * inn), px + inn, pw - 2 * inn, s.x, h => top + inn + s.y * Math.max(0, ph - 2 * inn - h)); } else put(f.main, bx, band, f.side.length ? 0 : s.x, () => fy);
    x.fillStyle = '#4a4741'; for (const q of f.side) { x.font = q.f; x.fillText(q.t, bx + band - q.w, fy + q.y); } const ly = fy + f.body; for (const q of f.det) { x.font = q.f; x.fillText(q.t, bx, ly + (f.low - f.dh) / 2 + q.y); }
    if (s.logo) { x.save(); x.translate(bx + band - f.lw - f.u * .42, 0); Note.glyphs(x, ly + (f.low - f.u) / 2, f.u, '#111111', '#f08a00', '#6b6661'); x.restore(); }
    return [px / w, top / H, pw / w, ph / H];
  },
  wide(x, u) { x.font = `600 ${u * .5}px Plex,sans-serif`; const a = x.measureText('แสง').width; x.font = `400 ${u * .31}px Plex,sans-serif`; return u * (.56 + .2 + .13 + .031 * 5) + a + x.measureText('saeng').width; },
};
function cardPage() {
  const o = Card.text(ed.id), s = Card.s, k = st.ctab || 0, inp = (f, t, n, x = '') => `<label class="cf"><span>${t}</span><input data-card="${f}" maxlength="${n}" value="${esc(o[f])}" ${x}></label>`, rl = (f, t, lo, hi, v) => `<div class="cr"><span>${t}</span><output data-o="k:${f}">${fmtS('k:' + f, v)}</output></div>${scrub('k:' + f, lo, hi, v, t, fmtS('k:' + f, v))}`, sw = (f, t) => `<button class="tg" role="switch" aria-checked="${!!s[f]}" data-a="csw" data-v="${f}"><span>${t}</span><i></i></button>`;
  const body = k === 0 ? inp('a', tr('บรรทัดแรก', 'First line'), 40) + inp('b', tr('บรรทัดที่สอง', 'Second line'), 60) + sw('logo', tr('โลโก้แสงบนการ์ด', 'Saeng logo on the card'))
    : k === 3 ? S.card[2].map(([th, en, w, h, , a, b], i) => { const on = i === s.form, q = w ? w / h : .8; return `<button class="cform" data-a="cform" data-v="${i}" aria-pressed="${on}"><i><b style="width:${q < 1 ? 32 * q : 32}px;height:${q < 1 ? 32 : 32 / q}px"></b></i><span><b>${esc(tr(th, en))}${w ? `<em>${w} × ${h}</em>` : ''}</b><small>${esc(tr(a, b))}</small></span></button>${on && w ? seg('cfill', [[0, tr('เห็นทั้งรูป', 'Whole picture'), !s.fill], [1, tr('ตัดขอบให้เต็ม', 'Cut to fill'), s.fill]]) : ''}`; }).join('')
    : k === 1 ? `<div class="cfont">${S.card[0].map((f, i) => `<button data-a="cfont" data-v="${i}" aria-pressed="${i === s.font}" style="font-family:${Card.FACE[i]},Plex">${esc(tr(...f))}</button>`).join('')}</div>${rl('size', tr('ขนาดข้อความ', 'Text size'), Card.LO, Card.HI, s.size)}${rl('small', tr('ขนาดรายละเอียด', 'Details size'), Card.LO, Card.HI, s.small)}${seg('cover', [[0, tr('ใต้ภาพ', 'Below picture'), !s.over], [1, tr('บนภาพ', 'On picture'), s.over]])}<div class="cgap"></div>${seg('calign', [[0, tr('ซ้าย', 'Left'), s.x === 0], [.5, tr('กลาง', 'Centre'), s.x === .5], [1, tr('ขวา', 'Right'), s.x === 1]])}${s.over ? rl('up', tr('สูงต่ำ', 'Height'), 0, 1, 1 - s.y) + `<p>${tr('หรือลากข้อความบนตัวอย่างได้เลย', 'Or drag the text on the preview')}</p>` : ''}`
      : inp('place', tr('สถานที่', 'Place'), 40) + inp('gps', tr('พิกัด', 'Coordinates'), 40) + `<button class="b cw" data-a="chere">${st.cwait ? tr('กำลังหา', 'Looking') : tr('ใช้ตำแหน่งตอนนี้', 'Where I am now')}</button><p>${tr('เป็นที่ที่คุณอยู่ตอนนี้แบบคร่าวๆ ไม่ใช่ที่ถ่ายรูป ใครได้การ์ดไปก็เห็นพิกัดนี้', 'This is roughly where you are now, not where the picture was taken. Anyone with the card can read it.')}</p><div class="cf"><span>${tr('สภาพอากาศ', 'Weather')}</span></div><div class="opts">${S.card[1].map((x, i) => `<button class="chip" data-a="csky" data-v="${i}" aria-pressed="${i === o.sky}">${esc(tr(...x))}</button>`).join('')}</div>${inp('temp', tr('อุณหภูมิ °C', 'Temperature °C'), 3)}${sw('date', tr('วันที่ถ่าย', 'Date taken'))}${sw('mood', tr('ชื่อมูด', 'Mood name'))}`;
  return page(tr('โปสการ์ด', 'Postcard'), body, { sc: 'card' + k, cls: 'cbody', top: `<div class="cwrap"><canvas class="cbx ${s.over ? 'mv' : ''}" width="4" height="3" role="img" aria-label="${tr('ตัวอย่างโปสการ์ด', 'Postcard preview')}"></canvas></div><div class="ctab">${seg('ctab', [tr('ข้อความ', 'Text'), tr('ตัวอักษร', 'Lettering'), tr('รายละเอียด', 'Details'), tr('ขนาด', 'Size')].map((t, i) => [i, t, i === k]))}</div>`, foot: `<div class="det cdet"><button class="b p" data-a="cardsave">${tr('บันทึก / แชร์', 'Save / share')}</button></div>` });
}
async function cardDraw() {
  const n = ++Card.n, id = ed?.id; Card.file = null; clearTimeout(Card.t); if (!$('.cbx') || !id) return; await Card.fonts(Card.s); if (Card.id !== id || !Card.pic) { await eng.needPerson(ed.r); if (ed?.id !== id) return; Card.pic = eng.export(ed.r, 1700); Card.id = id; dirty = true; }
  const c = $('.cbx'); if (n !== Card.n || !c) return; Card.box = Card.draw(c, Card.pic, MOODS[ed.r.mood], id, Card.text(id), Card.s);
  /* ทำไฟล์เตรียมไว้หลังหยุดแก้ เพราะ iPhone ต้องแชร์ทันทีที่แตะ */
  Card.t = setTimeout(async () => { const b = await toBlob(c, .95); if (n === Card.n) Card.file = new File([b], `Saeng-card-${id}.jpg`, { type: 'image/jpeg' }); }, 200);
}
/* ออกจากหน้าแล้วคืนแรมของภาพ และรูปที่แก้ใหม่ต้องวาดใหม่ */
function cardShut() { if (Card.pic) Card.pic.width = 0; Card.pic = Card.file = null; Card.n++; clearTimeout(Card.t); }
ui.addEventListener('input', e => { const k = e.target.dataset.card; if (!k) return; if (k === 'temp') e.target.value = e.target.value.replace(/[^\d-]/g, '').replace(/(?!^)-/g, '').replace(/^(-?\d{2}).*/, '$1'); Card.text(ed.id)[k] = e.target.value; cardDraw(); });
ui.addEventListener('pointerdown', e => { const c = e.target.closest('.cbx.mv'); if (!c || !Card.pic || !Card.box) return; e.preventDefault(); const go = q => { const b = c.getBoundingClientRect(), [bx, by, bw, bh] = Card.box, x = clamp(((q.clientX - b.left) / b.width - bx) / bw, 0, 1); Card.put({ x: Math.abs(x - .5) < .05 ? .5 : x, y: clamp(((q.clientY - b.top) / b.height - by) / bh, 0, 1) }); }, up = () => { c.removeEventListener('pointermove', go); same(); }; c.setPointerCapture(e.pointerId); go(e); c.addEventListener('pointermove', go); c.addEventListener('pointerup', up, { once: true }); c.addEventListener('pointercancel', up, { once: true }); });
Object.assign(act, {
  ctab(i) { st.ctab = +i; draw(); }, csw(k) { Card.put({ [k]: !Card.s[k] }); same(); }, cfont(i) { Card.put({ font: +i }); same(); }, cform(i) { Card.put({ form: +i }); same(); }, cfill(i) { Card.put({ fill: i === '1' }); same(); }, cover(i) { Card.put({ over: i === '1' }); same(); }, calign(x) { Card.put({ x: +x }); same(); },
  csky(i) { const o = Card.text(ed.id); o.sky = o.sky === +i ? -1 : +i; same(); },
  chere() { if (st.cwait) return; const id = ed.id, end = m => { st.cwait = false; if (st.sheet === 'card') same(); if (m) say(m, 4200); }; if (!navigator.geolocation) return end(tr('เบราว์เซอร์นี้บอกตำแหน่งไม่ได้ พิมพ์เองได้', 'This browser has no location. You can type it')); st.cwait = true; same();
    navigator.geolocation.getCurrentPosition(p => { Card.text(id).gps = Card.coord(p.coords.latitude, p.coords.longitude, 2); end(); }, e => end(e.code === 1 ? tr('ยังไม่ได้อนุญาตตำแหน่ง พิมพ์พิกัดเองได้', 'Location is not allowed. You can type it') : tr('หาตำแหน่งไม่ได้ เปิดตำแหน่งของเครื่องหรือพิมพ์เอง', 'No location. Turn it on in the phone or type it')), { maximumAge: 6e5, timeout: 15000 }); },
  cardsave() { if (Card.file) give(Card.file); else say(tr('กำลังเตรียม ลองอีกครั้ง', 'Preparing; try again')); },
});
