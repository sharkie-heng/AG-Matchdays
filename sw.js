const CACHE = "ag-matchday-jbgxskec";
self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) =>
        Promise.allSettled(
          ["./", "./manifest.webmanifest", "./icons/icon-192-v7.png", "./icons/icon-512-v7.png", "./icons/favicon-v7.ico", "./icons/apple-touch-icon-v7.png", "./favicon.ico", "./apple-touch-icon.png", "./apple-touch-icon-precomposed.png"].map(
            (path) => c.add(path),
          ),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  if (e.request.mode === "navigate") {
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put("./", copy));
          return res;
        })
        .catch(() => caches.match("./")),
    );
    return;
  }
  e.respondWith(
    caches.match(e.request).then(
      (hit) =>
        hit ||
        fetch(e.request).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(e.request, copy));
          }
          return res;
        }),
    ),
  );
});
// Web Push：提醒服务器（api.ag-matchday.cn）到点推来的比赛
// 提醒，载荷是 JSON {title, body, tag, url, icon}；展示系统
// 通知，点击打开站点（已开着就聚焦）。载荷解析失败也必须
// 弹一条兜底通知——userVisibleOnly 订阅不弹会被浏览器警告。
self.addEventListener("push", (e) => {
  let data = {};
  try {
    data = e.data ? e.data.json() : {};
  } catch (err) {
    data = {};
  }
  const title = data.title || "比赛即将开始";
  const options = {
    body: data.body || "",
    tag: data.tag || undefined,
    icon: data.icon || "./icons/icon-192-v7.png",
    badge: "./icons/icon-192-v7.png",
    data: { url: data.url || "./" },
  };
  e.waitUntil(self.registration.showNotification(title, options));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) || "./";
  e.waitUntil(
    clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((list) => {
        for (const client of list) {
          if ("focus" in client) return client.focus();
        }
        return clients.openWindow(target);
      }),
  );
});
