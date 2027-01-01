// เน็ตมาก่อนเพื่อให้ได้รุ่นใหม่เสมอ ไม่มีเน็ตหรือช้าเกิน 4 วินาทีใช้ของที่เก็บไว้
const C = 'saeng-0.4.5', F = ['./', 'app.css', 'data.js', 'gl.js', 'heal.js', 'match.js', 'person.js', 'team.js', 'coach.js', 'coachui.js', 'person.bin', 'pose.bin', 'person-LICENSE.txt', 'pose-LICENSE.txt', 'app.js', 'card.js', 'manifest.webmanifest', 'icon180.png', '../img/icon.png', '../fonts/plex_regular.ttf', '../fonts/plex_semibold.ttf', '../fonts/card_bold.ttf', '../fonts/card_hand.ttf', '../fonts/card_serif.ttf', ...[1, 2, 3, 4, 5].flatMap(n => [`img/${n}.jpg`, `img/t${n}.jpg`])];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F)).then(() => skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('saeng-') && x !== C).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(C), hit = () => c.match(e.request, { ignoreSearch: true }); const net = fetch(e.request).then(r => { if (r.ok && r.status === 200) c.put(e.request.url.split('?')[0], r.clone()); return r; });
    try { return await Promise.race([net, new Promise((_, no) => setTimeout(no, 4000))]); } catch { return await hit() || net; }
  })());
});
