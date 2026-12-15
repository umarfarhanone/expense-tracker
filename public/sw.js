/* Expense Tracker service worker: offline support + payment reminders. Plain JS, no build step. */
const APP_CACHE = 'et-app-v4';
const DATA_CACHE = 'et-reminders';
const scope = self.registration.scope; // e.g. https://user.github.io/expense-tracker/
const INDEX = scope; // the app shell
const remindersUrl = new URL('__reminders.json', scope).href;
const notifiedUrl = new URL('__notified.json', scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(APP_CACHE).then((c) => c.add(INDEX)).catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k.startsWith('et-app-') && k !== APP_CACHE) await caches.delete(k);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || !req.url.startsWith(scope)) return; // Supabase etc. go straight to the network

  // Pages: newest version when online, cached copy when offline.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) caches.open(APP_CACHE).then((c) => c.put(INDEX, res.clone()));
          return res;
        })
        .catch(() => caches.match(INDEX).then((r) => r || Response.error())),
    );
    return;
  }

  // Built files have content hashes in their names: cache forever.
  if (url.pathname.includes('/assets/')) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) caches.open(APP_CACHE).then((c) => c.put(req, res.clone()));
            return res;
          }),
      ),
    );
    return;
  }

  // Icons, manifest: serve cached, refresh in the background.
  event.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req)
        .then((res) => {
          if (res.ok) caches.open(APP_CACHE).then((c) => c.put(req, res.clone()));
          return res;
        })
        .catch(() => hit || Response.error());
      return hit || net;
    }),
  );
});

/* ---------- reminders ---------- */

const pad = (n) => String(n).padStart(2, '0');
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

async function readJSON(url, fallback) {
  try {
    const res = await (await caches.open(DATA_CACHE)).match(url);
    return res ? await res.json() : fallback;
  } catch {
    return fallback;
  }
}

/** Shows one notification for anything due that hasn't been announced today. Used when the app is closed. */
async function checkReminders() {
  const snap = await readJSON(remindersUrl, { items: [] });
  const today = todayISO();
  const due = (snap.items || []).filter((i) => i.remindFrom <= today);
  if (!due.length) return;
  const notified = await readJSON(notifiedUrl, { date: '', keys: [] });
  const already = new Set(notified.date === today ? notified.keys : []);
  const fresh = due.filter((i) => !already.has(i.key));
  if (!fresh.length) return;
  const title = due.length === 1 ? due[0].title : `${due.length} payments need attention`;
  const body = due.length === 1 ? due[0].body : due.slice(0, 5).map((i) => `${i.title} · ${i.body}`).join('\n');
  await self.registration.showNotification(title, {
    body,
    tag: 'et-due',
    renotify: true,
    icon: new URL('icons/icon-192.png', scope).href,
    badge: new URL('icons/badge-96.png', scope).href,
    data: { url: `${scope}#/payments` },
  });
  const cache = await caches.open(DATA_CACHE);
  await cache.put(notifiedUrl, new Response(JSON.stringify({ date: today, keys: [...already, ...fresh.map((i) => i.key)] }), { headers: { 'Content-Type': 'application/json' } }));
}

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'due-check') event.waitUntil(checkReminders());
});

self.addEventListener('message', (event) => {
  if (event.data === 'check-reminders') event.waitUntil(checkReminders());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || scope;
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const c of all) {
        if (c.url.startsWith(scope)) {
          await c.focus();
          c.navigate(target).catch(() => {});
          return;
        }
      }
      await self.clients.openWindow(target);
    })(),
  );
});
