// AJI field app: keeps the app itself on the phone so it opens without a network
const V = 'aji-field-v174', LIB = 'aji-lib-1';
const FILES = ['./', './app.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './maskable-512.png', './apple-touch-icon.png'];
// المالك 30-11: سفاري (الآيفون) يرفض فتح صفحة سلّمها هذا الملف إن كانت وصلته عبر تحويل عنوان
// («Response served by service worker has redirections»)، والاستضافة تحوّل index.html و app.html إلى عنوان بلا امتداد.
// clean: يعيد بناء الرد المحوَّل رداً عادياً قبل تسليمه وقبل حفظه. والحفظ عند التثبيت ملفاً ملفاً، فلا يُفشل ملفٌ واحد التثبيت كله.
const clean = r => (r && r.redirected) ? r.blob().then(b => new Response(b, { status: r.status, statusText: r.statusText, headers: r.headers })) : Promise.resolve(r);
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => Promise.all(FILES.map(f => fetch(f, { cache: 'reload' }).then(clean).then(r => { if (r && r.ok) return c.put(f, r); }).catch(() => {})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== LIB).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // the program's server and Drive photos go to the network
  // the app page: network first (to get updates), the saved copy when offline
  if (e.request.mode === 'navigate') { const page = /app(\.html)?$/.test(u.pathname) ? './app.html' : './';
    e.respondWith(fetch(e.request).then(clean).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(page, c)); } return r; }).catch(() => caches.match(page).then(clean).then(r => r || caches.match('./').then(clean)))); return; }
  // محوّل PDF (pdf.js) كبير ولا يتغير: يُحفظ عند أول طلب في خزانة مستقلة لا تُمسح مع تحديث التطبيق، فيعمل بلا شبكة
  if (/\/(pdf(\.worker)?\.min\.js|leaflet\.(js|css))$/.test(u.pathname)) { e.respondWith(caches.open(LIB).then(c => c.match(e.request).then(r => r || fetch(e.request).then(x => { if (x.ok) c.put(e.request, x.clone()); return x; })))); return; }
  e.respondWith(caches.match(e.request).then(clean).then(r => r || fetch(e.request)));
});
// إشعارات الجوال (المالك 05-12): مهلة ملف جودة الصيانة — يصل الإشعار والتطبيق مغلق، والضغط عليه يفتح التنبيهات
self.addEventListener('push', e => { let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { t: 'AJI', b: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.t || 'تنبيه من AJI', { body: d.b || '', dir: 'rtl', lang: 'ar', tag: d.r || undefined, renotify: !!d.r, icon: './icon-192.png', badge: './icon-192.png', data: { r: d.r || '' } })); });
self.addEventListener('notificationclick', e => { e.notification.close(); const url = new URL('./?nt=1', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(L => { const c = L.find(x => x.url.indexOf(self.registration.scope) === 0); if (c) { c.postMessage({ nt: 1 }); return c.focus(); } return self.clients.openWindow(url); })); });
