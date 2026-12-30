// 앱 파일을 저장해 인터넷 없이도 열리게 한다. 같은 주소의 다른 앱 저장본은 건드리지 않는다.
const VERSION = 'goalact-v1';
const CORE = ['./', 'index.html', 'style.css', 'app.js', 'store.js', 'render.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
const FONT = 'https://cdn.jsdelivr.net/gh/projectnoonnu/noonfonts_2001@1.1/GmarketSans';

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(VERSION);
  await c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })));
  // 글꼴은 못 받아도 설치는 끝낸다
  await Promise.allSettled(['Light', 'Medium', 'Bold'].map(f => c.add(`${FONT}${f}.woff`)));
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('goalact-v') && k !== VERSION) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.href.startsWith(FONT)) {
    e.respondWith(caches.open(VERSION).then(async c => {
      const hit = await c.match(url.href);
      if (hit) return hit;
      const r = await fetch(req);
      if (r.ok) c.put(url.href, r.clone());
      return r;
    }));
    return;
  }
  if (url.origin !== location.origin) return;
  // 네트워크 먼저(업데이트 바로 반영), 안 되거나 오류면 저장본
  e.respondWith(caches.open(VERSION).then(async c => {
    const key = req.mode === 'navigate' ? 'index.html' : req;
    try {
      const r = await fetch(req);
      if (r.ok) { c.put(key, r.clone()); return r; }
      return (await c.match(key)) || r;
    } catch (err) {
      const hit = await c.match(key);
      if (hit) return hit;
      throw err;
    }
  }));
});
