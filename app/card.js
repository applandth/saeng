/* โปสการ์ด: กระดาษขาว รูปที่ใส่มูดแล้ว ข้อความสองบรรทัด รายละเอียด และโลโก้ สูตรเดียวกับ Postcard.kt โหลดหลัง app.js
   o = ข้อความของรูปนี้ { a, b, place, gps, sky, temp } ผู้ใช้ใส่เองทุกช่อง  s = หน้าตา จำไว้ใช้ใบต่อไป */
const Card = {
  LO: .6, HI: 2, FACE: ['Plex', 'CardBold', 'CardHand', 'CardSerif'], drafts: {}, pic: null, id: 0, n: 0, file: null, t: 0,
  text(id) { return this.drafts[id] ||= { a: '', b: '', place: '', gps: '', sky: -1, temp: '' }; },
  get s() { return this._s ||= { font: 0, size: 1, small: 1, over: false, x: 0, y: 1, logo: set.note !== 0, date: true, mood: true, ...LS.get('card', {}) }; },
  put(o) { Object.assign(this.s, o); LS.set('card', this.s); cardDraw(); },
  coord: (a, b, n) => `${Math.abs(a).toFixed(n)}° ${a < 0 ? 'S' : 'N'}  ${Math.abs(b).toFixed(n)}° ${b < 0 ? 'W' : 'E'}`,
  details(o, s, md, ts) { const d = new Date(ts), k = S.card[1][o.sky], c = /^-?\d+$/.test(o.temp) ? `${+o.temp} °C` : ''; return [o.place.trim(), o.gps.trim(), [k ? tr(...k) : '', c].filter(Boolean).join(' '), s.date ? `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}` : '', s.mood ? md.y ? md.en + ' ' + md.y : md.en : ''].filter(Boolean); },
  /* เรียงรายละเอียดลงบรรทัด ไม่ตัดกลางรายการ */
  pack(l, max, wide) { const o = []; for (const x of l) { const j = o.length ? o.at(-1) + '  ·  ' + x : x; if (o.length && wide(j) <= max) o[o.length - 1] = j; else o.push(x); } return o; },
  async fonts(s) { const l = [`600 40px Plex`, `400 40px Plex`, `600 40px ${this.FACE[s.font]}`]; if (!l.every(f => document.fonts?.check(f, 'แสง saeng'))) await Promise.all(l.map(f => document.fonts?.load(f, 'แสง saeng'))).catch(() => { }); },
  draw(c, p, md, ts, o, s) {
    const L = p.width >= p.height, w = L ? 1800 : 1350, m = w * .05, pw = w - 2 * m, ph = pw * p.height / p.width, z = w * (L ? 1 : 1.15), x = c.getContext('2d'), F = (i, px) => s.font ? `600 ${px}px ${this.FACE[s.font]},Plex,sans-serif` : `${i ? 400 : 600} ${px}px Plex,sans-serif`, W = (t, f) => { x.font = f; return x.measureText(t).width; };
    /* ข้อความหลัก ยาวเกินที่ว่าง = ย่อให้พอดี */
    const inn = s.over ? m * .8 : 0, room = pw - 2 * inn, big = z * .055 * s.size, rows = [[o.a.trim(), 1, 0], [o.b.trim(), .62, 1]].filter(r => r[0]), cap = s.over && rows.length ? Math.min(1, (ph - 2 * inn) / rows.reduce((a, r) => a + r[1] * big * 1.5, 0)) : 1;
    const pens = rows.map(([t, q, i]) => { let px = big * q * cap; const n = W(t, F(i, px)); if (n > room) px *= room / n; return { t, i, px, w: Math.min(n, room) }; }); if (pens[1] && pens[1].px > pens[0].px * .62) { const f = pens[0].px * .62 / pens[1].px; pens[1].px *= f; pens[1].w *= f; } const bw = Math.max(0, ...pens.map(q => q.w)), bh = pens.reduce((a, q) => a + q.px * 1.5, 0);
    /* รายละเอียดกับโลโก้ */
    const u = z * .085, lw = s.logo ? this.wide(x, u) : 0, D = z * .032 * s.small, df = `400 ${D}px Plex,sans-serif`, dmax = pw - (s.logo ? lw + w * .03 : 0), det = this.pack(this.details(o, s, md, ts), dmax, t => W(t, df)), dh = det.length * D * 1.55, low = Math.max(dh, s.logo ? u * .7 : 0);
    const gap = w * .022, body = s.over || !rows.length ? 0 : bh + (low > 0 ? gap * .6 : 0), foot = body + low > 0 ? gap + body + low + gap * 1.2 : m;
    c.width = w; c.height = Math.floor(m + ph + foot); x.fillStyle = '#f7f5f0'; x.fillRect(0, 0, w, c.height); x.drawImage(p, m, m, pw, ph); x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    const al = s.x < .34 ? 0 : s.x < .67 ? .5 : 1, x0 = m + inn + s.x * (room - bw); let y = s.over ? m + inn + s.y * Math.max(0, ph - 2 * inn - bh) : m + ph + gap;
    for (const q of pens) { x.font = F(q.i, q.px); x.fillStyle = s.over ? '#fff' : q.i ? '#4a4741' : '#1b1a18'; if (s.over) { x.shadowColor = '#000000c0'; x.shadowBlur = q.px * .24; x.shadowOffsetY = q.px * .03; } x.fillText(q.t, x0 + (bw - q.w) * al, y + q.px * 1.1); y += q.px * 1.5; }
    x.shadowColor = 'transparent'; x.shadowBlur = x.shadowOffsetY = 0; const ly = m + ph + gap + body; x.fillStyle = '#4a4741';
    det.forEach((t, i) => { const n = W(t, df); if (n > dmax) x.font = `400 ${D * dmax / n}px Plex,sans-serif`; x.fillText(t, m, ly + (low - dh) / 2 + D * (1.55 * i + 1.1)); });
    if (s.logo) { x.save(); x.translate(m + pw - lw - u * .42, 0); Note.glyphs(x, ly + (low - u) / 2, u, '#111111', '#f08a00', '#6b6661'); x.restore(); }
  },
  wide(x, u) { x.font = `600 ${u * .5}px Plex,sans-serif`; const a = x.measureText('แสง').width; x.font = `400 ${u * .31}px Plex,sans-serif`; return u * (.56 + .2 + .13 + .031 * 5) + a + x.measureText('saeng').width; },
};
function cardPage() {
  const o = Card.text(ed.id), s = Card.s, k = st.ctab || 0, inp = (f, t, n, x = '') => `<label class="cf"><span>${t}</span><input data-card="${f}" maxlength="${n}" value="${esc(o[f])}" ${x}></label>`, rl = (f, t, lo, hi, v) => `<div class="cr"><span>${t}</span><output data-o="k:${f}">${fmtS('k:' + f, v)}</output></div>${scrub('k:' + f, lo, hi, v, t, fmtS('k:' + f, v))}`, sw = (f, t) => `<button class="tg" role="switch" aria-checked="${!!s[f]}" data-a="csw" data-v="${f}"><span>${t}</span><i></i></button>`;
  const body = k === 0 ? inp('a', tr('บรรทัดแรก', 'First line'), 40) + inp('b', tr('บรรทัดที่สอง', 'Second line'), 60) + sw('logo', tr('โลโก้แสงบนการ์ด', 'Saeng logo on the card'))
    : k === 1 ? `<div class="cfont">${S.card[0].map((f, i) => `<button data-a="cfont" data-v="${i}" aria-pressed="${i === s.font}" style="font-family:${Card.FACE[i]},Plex">${esc(tr(...f))}</button>`).join('')}</div>${rl('size', tr('ขนาดข้อความ', 'Text size'), Card.LO, Card.HI, s.size)}${rl('small', tr('ขนาดรายละเอียด', 'Details size'), Card.LO, Card.HI, s.small)}${seg('cover', [[0, tr('ใต้ภาพ', 'Below picture'), !s.over], [1, tr('บนภาพ', 'On picture'), s.over]])}<div class="cgap"></div>${seg('calign', [[0, tr('ซ้าย', 'Left'), s.x === 0], [.5, tr('กลาง', 'Centre'), s.x === .5], [1, tr('ขวา', 'Right'), s.x === 1]])}${s.over ? rl('up', tr('สูงต่ำ', 'Height'), 0, 1, 1 - s.y) + `<p>${tr('หรือลากข้อความบนตัวอย่างได้เลย', 'Or drag the text on the preview')}</p>` : ''}`
      : inp('place', tr('สถานที่', 'Place'), 40) + inp('gps', tr('พิกัด', 'Coordinates'), 40) + `<button class="b cw" data-a="chere">${st.cwait ? tr('กำลังหา', 'Looking') : tr('ใช้ตำแหน่งตอนนี้', 'Where I am now')}</button><p>${tr('เป็นที่ที่คุณอยู่ตอนนี้แบบคร่าวๆ ไม่ใช่ที่ถ่ายรูป ใครได้การ์ดไปก็เห็นพิกัดนี้', 'This is roughly where you are now, not where the picture was taken. Anyone with the card can read it.')}</p><div class="cf"><span>${tr('สภาพอากาศ', 'Weather')}</span></div><div class="opts">${S.card[1].map((x, i) => `<button class="chip" data-a="csky" data-v="${i}" aria-pressed="${i === o.sky}">${esc(tr(...x))}</button>`).join('')}</div>${inp('temp', tr('อุณหภูมิ °C', 'Temperature °C'), 3)}${sw('date', tr('วันที่ถ่าย', 'Date taken'))}${sw('mood', tr('ชื่อมูด', 'Mood name'))}`;
  return page(tr('โปสการ์ด', 'Postcard'), body, { sc: 'card' + k, cls: 'cbody', top: `<div class="cwrap"><canvas class="cbx ${s.over ? 'mv' : ''}" width="4" height="3" role="img" aria-label="${tr('ตัวอย่างโปสการ์ด', 'Postcard preview')}"></canvas></div><div class="ctab">${seg('ctab', [tr('ข้อความ', 'Text'), tr('ตัวอักษร', 'Lettering'), tr('รายละเอียด', 'Details')].map((t, i) => [i, t, i === k]))}</div>`, foot: `<div class="det cdet"><button class="b p" data-a="cardsave">${tr('บันทึก / แชร์', 'Save / share')}</button></div>` });
}
async function cardDraw() {
  const n = ++Card.n, id = ed?.id; Card.file = null; clearTimeout(Card.t); if (!$('.cbx') || !id) return; await Card.fonts(Card.s); if (Card.id !== id || !Card.pic) { await eng.needPerson(ed.r); if (ed?.id !== id) return; Card.pic = eng.export(ed.r, 1700); Card.id = id; dirty = true; }
  const c = $('.cbx'); if (n !== Card.n || !c) return; Card.draw(c, Card.pic, MOODS[ed.r.mood], id, Card.text(id), Card.s);
  /* ทำไฟล์เตรียมไว้หลังหยุดแก้ เพราะ iPhone ต้องแชร์ทันทีที่แตะ */
  Card.t = setTimeout(async () => { const b = await toBlob(c, .95); if (n === Card.n) Card.file = new File([b], `Saeng-card-${id}.jpg`, { type: 'image/jpeg' }); }, 200);
}
/* ออกจากหน้าแล้วคืนแรมของภาพ และรูปที่แก้ใหม่ต้องวาดใหม่ */
function cardShut() { if (Card.pic) Card.pic.width = 0; Card.pic = Card.file = null; Card.n++; clearTimeout(Card.t); }
ui.addEventListener('input', e => { const k = e.target.dataset.card; if (!k) return; if (k === 'temp') e.target.value = e.target.value.replace(/[^\d-]/g, '').replace(/(?!^)-/g, '').replace(/^(-?\d{2}).*/, '$1'); Card.text(ed.id)[k] = e.target.value; cardDraw(); });
ui.addEventListener('pointerdown', e => { const c = e.target.closest('.cbx.mv'); if (!c || !Card.pic) return; e.preventDefault(); const ar = Card.pic.height / Card.pic.width, go = q => { const b = c.getBoundingClientRect(), pw = b.width * .9, x = clamp((q.clientX - b.left - b.width * .05) / pw, 0, 1); Card.put({ x: Math.abs(x - .5) < .05 ? .5 : x, y: clamp((q.clientY - b.top - b.width * .05) / (pw * ar), 0, 1) }); }, up = () => { c.removeEventListener('pointermove', go); same(); }; c.setPointerCapture(e.pointerId); go(e); c.addEventListener('pointermove', go); c.addEventListener('pointerup', up, { once: true }); c.addEventListener('pointercancel', up, { once: true }); });
Object.assign(act, {
  ctab(i) { st.ctab = +i; draw(); }, csw(k) { Card.put({ [k]: !Card.s[k] }); same(); }, cfont(i) { Card.put({ font: +i }); same(); }, cover(i) { Card.put({ over: i === '1' }); same(); }, calign(x) { Card.put({ x: +x }); same(); },
  csky(i) { const o = Card.text(ed.id); o.sky = o.sky === +i ? -1 : +i; same(); },
  chere() { if (st.cwait) return; const id = ed.id, end = m => { st.cwait = false; if (st.sheet === 'card') same(); if (m) say(m, 4200); }; if (!navigator.geolocation) return end(tr('เบราว์เซอร์นี้บอกตำแหน่งไม่ได้ พิมพ์เองได้', 'This browser has no location. You can type it')); st.cwait = true; same();
    navigator.geolocation.getCurrentPosition(p => { Card.text(id).gps = Card.coord(p.coords.latitude, p.coords.longitude, 2); end(); }, e => end(e.code === 1 ? tr('ยังไม่ได้อนุญาตตำแหน่ง พิมพ์พิกัดเองได้', 'Location is not allowed. You can type it') : tr('หาตำแหน่งไม่ได้ เปิดตำแหน่งของเครื่องหรือพิมพ์เอง', 'No location. Turn it on in the phone or type it')), { maximumAge: 6e5, timeout: 15000 }); },
  cardsave() { if (Card.file) give(Card.file); else say(tr('กำลังเตรียม ลองอีกครั้ง', 'Preparing; try again')); },
});
