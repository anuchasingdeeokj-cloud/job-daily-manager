/* Job Daily Manager — Service Worker
 * - หน้าแอป: ดึงจากเน็ตก่อน (ได้เวอร์ชันล่าสุดเสมอ) ถ้าเน็ตหลุด/ช้าเกิน 4 วินาที ใช้ฉบับที่เก็บไว้
 * - ไอคอน / manifest: ใช้ฉบับที่เก็บไว้ แล้วอัปเดตเบื้องหลัง
 * - ไม่ยุ่งกับการเรียก Firebase (คนละโดเมน) — ข้อมูลรายงานซิงก์ผ่านแอปตามปกติ
 * เปลี่ยน CACHE ทุกครั้งที่เพิ่ม/ลบไฟล์ใน PRECACHE
 */
const CACHE = 'jdm-shell-v1';
const PRECACHE = ['./', './index.html', './manifest.webmanifest', './icons/favicon.svg', './icons/favicon-32.png',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-192.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('jdm-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

function timeout(ms) { return new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms)); }

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (req.mode === 'navigate' || url.pathname.endsWith('/index.html')) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await Promise.race([fetch(req, { cache: 'no-store' }), timeout(4000)]);
        if (res && res.ok) cache.put('./index.html', res.clone());
        return res;
      } catch (err) {
        return (await cache.match('./index.html')) || (await cache.match('./')) || Response.error();
      }
    })());
    return;
  }
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), hit = await cache.match(req, { ignoreSearch: true });
    const net = fetch(req).then(res => { if (res && res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
    return hit || (await net) || Response.error();
  })());
});
