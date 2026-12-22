// يخلي النظام يفتح حتى بدون إنترنت (بعد أول فتح). بيانات Firebase تبقى خارج الكاش.
const V = 'alwa-v1';
const CDN = ['www.gstatic.com','cdn.tailwindcss.com','cdnjs.cloudflare.com','cdn.jsdelivr.net','fonts.googleapis.com','fonts.gstatic.com','unpkg.com'];
// النت الضعيف: ننطر النسخة الجديدة هالقد بس، وإذا ما وصلت نفتح من المحفوظ وهي تنزل بالخلفية للمرة الجاية
const WAIT = 2500;
// الصفحة نفسها تنحفظ مرة وحدة، مو نسخة لكل ضغطة 🔄 (?r=...)
const keyOf = (r, u) => r.mode === 'navigate' ? u.origin + u.pathname : r;
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => caches.open(V)).then(c => c.keys().then(rs => Promise.all(rs.filter(r => r.url.indexOf(self.location.origin) === 0 && /[?&]r=/.test(r.url)).map(r => c.delete(r))))).catch(() => {}).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  const same = u.origin === location.origin, cdn = CDN.includes(u.hostname);
  if (!same && !cdn) return;               // Firestore / Auth يروحون مباشرة للإنترنت
  if (same) {                               // ملفات الموقع: الأحدث أولاً، والمحفوظ إذا النت مقطوع أو ضعيف
    const key = keyOf(r, u), fresh = u.searchParams.has('r');   // ضغط 🔄 بنفسه: ننطر الجديد أكثر
    const old = () => caches.match(key).then(m => m || (r.mode === 'navigate' && u.pathname.indexOf('/demo') < 0 ? caches.match('index.html').then(x => x || caches.match('./')) : undefined));
    const net = fetch(u.href, { cache: 'no-cache', credentials: 'same-origin' });
    e.waitUntil(net.then(res => { if (!res || !res.ok) return; const c = res.clone(); return caches.open(V).then(ch => ch.put(key, c)); }).catch(() => {}));
    e.respondWith(new Promise((ok, no) => {
      let done = false; const fin = x => { if (!done && x) { done = true; ok(x); } };
      net.then(fin, () => old().then(m => m ? fin(m) : done || no(new TypeError('offline')), no));
      setTimeout(() => { if (!done) old().then(fin, () => {}); }, fresh ? 12000 : WAIT);
    }));
  } else {                                  // مكتبات خارجية: من الكاش فوراً وتتحدث بالخلفية
    e.respondWith(caches.match(r).then(m => { const f = fetch(r).then(res => { if (res && (res.ok || res.type === 'opaque')) { const c = res.clone(); caches.open(V).then(ch => ch.put(r, c)); } return res; }).catch(() => m); return m || f; }));
  }
});
