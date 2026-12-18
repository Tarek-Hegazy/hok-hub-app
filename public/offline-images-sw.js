// public/offline-images-sw.js
//
// كاش صور الأبطال والكاروسيل على الويب.
//
// ليه service worker؟ صور الأبطال بتيجي من camp.honorofkings.com وده **مش**
// بيبعت Access-Control-Allow-Origin، فـfetch من الصفحة بيتمنع (CORS). الـSW
// بيقدر ياخد الرد كـopaque ويحفظه في Cache API، وبعدها يقدّمه للـ<img> من
// غير شبكة خالص — يعني الصور بتظهر أوفلاين.

const CACHE = "hok-images-v1";
const HOSTS = ["camp.honorofkings.com", "static.wikia.nocookie.net"];

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (!HOSTS.includes(url.hostname)) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(request.url);
      if (hit) return hit;
      try {
        const response = await fetch(request, { mode: "no-cors" });
        if (response && (response.ok || response.type === "opaque")) {
          await cache.put(request.url, response.clone());
        }
        return response;
      } catch (error) {
        const fallback = await cache.match(request.url);
        if (fallback) return fallback;
        throw error;
      }
    })(),
  );
});
