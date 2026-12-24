/* Sub Guard service worker: offline app shell, reminder checks, notification clicks. */

const VERSION = "v1";
const SHELL = `subguard-shell-${VERSION}`;
const RUNTIME = `subguard-runtime-${VERSION}`;
const REMINDERS = "subguard-reminders";
const BASE = new URL("./", self.location).pathname;

const SHELL_FILES = [BASE, `${BASE}index.html`, `${BASE}manifest.webmanifest`];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL);
      await Promise.all(
        SHELL_FILES.map((url) =>
          cache.add(new Request(url, { cache: "reload" })).catch(() => undefined),
        ),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter(
            (key) =>
              key.startsWith("subguard-") && key !== SHELL && key !== RUNTIME && key !== REMINDERS,
          )
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request);
          const cache = await caches.open(SHELL);
          cache.put(`${BASE}index.html`, fresh.clone()).catch(() => undefined);
          return fresh;
        } catch {
          const cache = await caches.open(SHELL);
          return (
            (await cache.match(`${BASE}index.html`)) ||
            (await cache.match(BASE)) ||
            Response.error()
          );
        }
      })(),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(RUNTIME);
      const hit = await cache.match(request);
      if (hit) return hit;
      try {
        const response = await fetch(request);
        if (response && response.ok) cache.put(request, response.clone()).catch(() => undefined);
        return response;
      } catch {
        return hit || Response.error();
      }
    })(),
  );
});

async function storedReminders() {
  try {
    const cache = await caches.open(REMINDERS);
    const keys = await cache.keys();
    if (!keys.length) return [];
    const response = await cache.match(keys[0]);
    if (!response) return [];
    const list = await response.json();
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

async function showReminders() {
  const list = await storedReminders();
  for (const item of list) {
    try {
      await self.registration.showNotification(item.title, {
        body: item.body,
        tag: item.key,
        icon: `${BASE}icon-192.png`,
        badge: `${BASE}icon-192.png`,
        data: { url: BASE },
      });
    } catch {
      // Notifications are not allowed on this device.
      return;
    }
  }
}

self.addEventListener("periodicsync", (event) => {
  if (event.tag === "subguard-reminders") event.waitUntil(showReminders());
});

self.addEventListener("sync", (event) => {
  if (event.tag === "subguard-reminders") event.waitUntil(showReminders());
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "check-reminders") event.waitUntil(showReminders());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || BASE;
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of all) {
        if (client.url.startsWith(self.registration.scope)) {
          await client.focus();
          return;
        }
      }
      await self.clients.openWindow(target);
    })(),
  );
});
