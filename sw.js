/* Service worker محاسبه‌گر طلا
 * فقط فایل‌های ثابت برنامه (HTML، CSS، JS، فونت و آیکون) کش می‌شوند تا برنامه
 * روی اندروید نصب‌شدنی باشد و بدون اینترنت هم در حالت «دستی» باز شود.
 * قیمت آنلاین (/api/) هرگز کش نمی‌شود و هیچ ورودی کاربر ذخیره نمی‌شود.
 * با هر تغییر در فایل‌های برنامه، VERSION را یکی بالا ببرید.
 */
const VERSION = 'v12';
const CACHE = 'goldcalc-' + VERSION;

const SHELL = [
  '/',
  '/index.html',
  '/styles.css',
  '/calc.js',
  '/i18n.js',
  '/app.js',
  '/tools.js',
  '/manifest.json',
  '/favicon.png',
  '/apple-touch-icon.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/maskable-192.png',
  '/icons/maskable-512.png',
  '/fonts/Vazirmatn-Regular.woff2',
  '/fonts/Vazirmatn-Medium.woff2',
  '/fonts/Vazirmatn-Bold.woff2'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('goldcalc-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  /* قیمت لحظه‌ای همیشه مستقیم از شبکه؛ برنامه خودش خطا را مدیریت می‌کند */
  if (url.pathname.startsWith('/api/')) return;

  /* صفحه: اول شبکه تا نسخه‌ی تازه بیاید، بدون اینترنت نسخه‌ی کش‌شده */
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put('/index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('/index.html').then((hit) => hit || caches.match('/')))
    );
    return;
  }

  /* فایل‌های ثابت: فوراً از کش، و در پس‌زمینه به‌روزرسانی برای دفعه‌ی بعد */
  event.respondWith(
    caches.open(CACHE).then((cache) =>
      cache.match(req, { ignoreSearch: true }).then((hit) => {
        const network = fetch(req)
          .then((res) => {
            if (res.ok && res.type === 'basic') cache.put(req, res.clone());
            return res;
          })
          .catch(() => hit);
        return hit || network;
      })
    )
  );
});
