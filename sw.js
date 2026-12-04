const VERSION = "172f7addfffdeb30"
const FILES = ["assets/KaTeX_AMS-Regular-BQhdFMY1.woff2","assets/KaTeX_Caligraphic-Bold-Dq_IR9rO.woff2","assets/KaTeX_Caligraphic-Regular-Di6jR-x-.woff2","assets/KaTeX_Fraktur-Bold-CL6g_b3V.woff2","assets/KaTeX_Fraktur-Regular-CTYiF6lA.woff2","assets/KaTeX_Main-Bold-Cx986IdX.woff2","assets/KaTeX_Main-BoldItalic-DxDJ3AOS.woff2","assets/KaTeX_Main-Italic-NWA7e6Wa.woff2","assets/KaTeX_Main-Regular-B22Nviop.woff2","assets/KaTeX_Math-BoldItalic-CZnvNsCZ.woff2","assets/KaTeX_Math-Italic-t53AETM-.woff2","assets/KaTeX_SansSerif-Bold-D1sUS0GD.woff2","assets/KaTeX_SansSerif-Italic-C3H0VqGB.woff2","assets/KaTeX_SansSerif-Regular-DDBCnlJ7.woff2","assets/KaTeX_Script-Regular-D3wIWfF6.woff2","assets/KaTeX_Size1-Regular-mCD8mA8B.woff2","assets/KaTeX_Size2-Regular-Dy4dx90m.woff2","assets/KaTeX_Size4-Regular-Dl5lxZxV.woff2","assets/KaTeX_Typewriter-Regular-CO6r4hn1.woff2","assets/TypesetMath-D9PXdmFF.css","assets/TypesetMath-DNjmL1WH.js","assets/index-BWVDCkqH.js","assets/index-CVM1TgbA.css","icon.svg","index.html","manifest.webmanifest","qed/assets/KaTeX_AMS-Regular-BQhdFMY1.woff2","qed/assets/KaTeX_Caligraphic-Bold-Dq_IR9rO.woff2","qed/assets/KaTeX_Caligraphic-Regular-Di6jR-x-.woff2","qed/assets/KaTeX_Fraktur-Bold-CL6g_b3V.woff2","qed/assets/KaTeX_Fraktur-Regular-CTYiF6lA.woff2","qed/assets/KaTeX_Main-Bold-Cx986IdX.woff2","qed/assets/KaTeX_Main-BoldItalic-DxDJ3AOS.woff2","qed/assets/KaTeX_Main-Italic-NWA7e6Wa.woff2","qed/assets/KaTeX_Main-Regular-B22Nviop.woff2","qed/assets/KaTeX_Math-BoldItalic-CZnvNsCZ.woff2","qed/assets/KaTeX_Math-Italic-t53AETM-.woff2","qed/assets/KaTeX_SansSerif-Bold-D1sUS0GD.woff2","qed/assets/KaTeX_SansSerif-Italic-C3H0VqGB.woff2","qed/assets/KaTeX_SansSerif-Regular-DDBCnlJ7.woff2","qed/assets/KaTeX_Script-Regular-D3wIWfF6.woff2","qed/assets/KaTeX_Size1-Regular-mCD8mA8B.woff2","qed/assets/KaTeX_Size2-Regular-Dy4dx90m.woff2","qed/assets/KaTeX_Size4-Regular-Dl5lxZxV.woff2","qed/assets/KaTeX_Typewriter-Regular-CO6r4hn1.woff2","qed/assets/TypesetMath-D9PXdmFF.css","qed/assets/TypesetMath-D_uSgAVg.js","qed/assets/compose-game-BCuEqvUR.css","qed/assets/compose-game-DFEzE3EM.js","qed/assets/game-BlHC6fGY.css","qed/assets/game-Cq9InPbI.js","qed/assets/game-adapter-BlUu5W_a.js","qed/content.json","qed/i18n/course/en.1a32a756bc4603ed.json","qed/i18n/course/zh.f173629488135e25.json","qed/i18n/package/en.40f6803dc15c6f80.json","qed/i18n/package/zh.3975e64129676c4a.json","qed/index.html","state-graph/assets/KaTeX_AMS-Regular-BQhdFMY1.woff2","state-graph/assets/KaTeX_Caligraphic-Bold-Dq_IR9rO.woff2","state-graph/assets/KaTeX_Caligraphic-Regular-Di6jR-x-.woff2","state-graph/assets/KaTeX_Fraktur-Bold-CL6g_b3V.woff2","state-graph/assets/KaTeX_Fraktur-Regular-CTYiF6lA.woff2","state-graph/assets/KaTeX_Main-Bold-Cx986IdX.woff2","state-graph/assets/KaTeX_Main-BoldItalic-DxDJ3AOS.woff2","state-graph/assets/KaTeX_Main-Italic-NWA7e6Wa.woff2","state-graph/assets/KaTeX_Main-Regular-B22Nviop.woff2","state-graph/assets/KaTeX_Math-BoldItalic-CZnvNsCZ.woff2","state-graph/assets/KaTeX_Math-Italic-t53AETM-.woff2","state-graph/assets/KaTeX_SansSerif-Bold-D1sUS0GD.woff2","state-graph/assets/KaTeX_SansSerif-Italic-C3H0VqGB.woff2","state-graph/assets/KaTeX_SansSerif-Regular-DDBCnlJ7.woff2","state-graph/assets/KaTeX_Script-Regular-D3wIWfF6.woff2","state-graph/assets/KaTeX_Size1-Regular-mCD8mA8B.woff2","state-graph/assets/KaTeX_Size2-Regular-Dy4dx90m.woff2","state-graph/assets/KaTeX_Size4-Regular-Dl5lxZxV.woff2","state-graph/assets/KaTeX_Typewriter-Regular-CO6r4hn1.woff2","state-graph/assets/TypesetMath-D9PXdmFF.css","state-graph/assets/TypesetMath-Dr_OBo4D.js","state-graph/assets/common-WUOB-Fll.js","state-graph/assets/compose-game-BxLPPG5y.css","state-graph/assets/compose-game-CH5vav5b.js","state-graph/assets/figure-C7qCuARj.js","state-graph/assets/figure-ZDsN1cFm.js","state-graph/assets/figure-qa2Y4CJT.js","state-graph/assets/game-B8YJikDv.js","state-graph/assets/game-BlHC6fGY.css","state-graph/assets/game-adapter-BombGtMY.js","state-graph/content.json","state-graph/i18n/course/en.89697fb88351aa5c.json","state-graph/i18n/course/zh.41c71bbdadb8c1b6.json","state-graph/i18n/package/en.4bd077782e263499.json","state-graph/i18n/package/zh.9dd78db5fe43d5ca.json","state-graph/index.html","vision-complete/assets/KaTeX_AMS-Regular-BQhdFMY1.woff2","vision-complete/assets/KaTeX_Caligraphic-Bold-Dq_IR9rO.woff2","vision-complete/assets/KaTeX_Caligraphic-Regular-Di6jR-x-.woff2","vision-complete/assets/KaTeX_Fraktur-Bold-CL6g_b3V.woff2","vision-complete/assets/KaTeX_Fraktur-Regular-CTYiF6lA.woff2","vision-complete/assets/KaTeX_Main-Bold-Cx986IdX.woff2","vision-complete/assets/KaTeX_Main-BoldItalic-DxDJ3AOS.woff2","vision-complete/assets/KaTeX_Main-Italic-NWA7e6Wa.woff2","vision-complete/assets/KaTeX_Main-Regular-B22Nviop.woff2","vision-complete/assets/KaTeX_Math-BoldItalic-CZnvNsCZ.woff2","vision-complete/assets/KaTeX_Math-Italic-t53AETM-.woff2","vision-complete/assets/KaTeX_SansSerif-Bold-D1sUS0GD.woff2","vision-complete/assets/KaTeX_SansSerif-Italic-C3H0VqGB.woff2","vision-complete/assets/KaTeX_SansSerif-Regular-DDBCnlJ7.woff2","vision-complete/assets/KaTeX_Script-Regular-D3wIWfF6.woff2","vision-complete/assets/KaTeX_Size1-Regular-mCD8mA8B.woff2","vision-complete/assets/KaTeX_Size2-Regular-Dy4dx90m.woff2","vision-complete/assets/KaTeX_Size4-Regular-Dl5lxZxV.woff2","vision-complete/assets/KaTeX_Typewriter-Regular-CO6r4hn1.woff2","vision-complete/assets/TypesetMath-D9PXdmFF.css","vision-complete/assets/TypesetMath-DKkdnEKs.js","vision-complete/assets/common-H6OfLDjS.js","vision-complete/assets/compose-game-BxD7e5Jp.js","vision-complete/assets/compose-game-CzpT1SHh.css","vision-complete/assets/figure-C7qCuARj.js","vision-complete/assets/figure-CED1bSgm.js","vision-complete/assets/figure-Dxv4jLG9.js","vision-complete/assets/game-BFV_1jhd.js","vision-complete/assets/game-BlHC6fGY.css","vision-complete/assets/game-adapter-DMUaKAJk.js","vision-complete/content.json","vision-complete/i18n/course/en.8fffebc5c913038a.json","vision-complete/i18n/course/zh.502c55e1056aa3ad.json","vision-complete/i18n/package/en.85700c44fd3e9105.json","vision-complete/i18n/package/zh.1f310000f5554d3a.json","vision-complete/index.html","./","qed/","state-graph/","vision-complete/"]
// The site's service worker, written to dist-games/sw.js by ./offline-build.js with VERSION and FILES in front of it.
// Installing caches every built file, so the hub and every game open without a network once the site has been opened
// online. Hashed assets never change and come from the cache; pages, content and language files are fetched first and
// fall back to the cache, so an online player still reads the latest publication (./release.js sees it as before).
/* global VERSION, FILES */
const CACHE = `games-${VERSION}`
const scope = self.registration.scope
// The address without its query: ?level and ?_refresh name the same file.
const key = (url) => url.origin + url.pathname
const immutable = (url) => url.pathname.includes('/assets/')

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE)
    .then((cache) => cache.addAll(FILES.map((file) => new Request(new URL(file, scope), { cache: 'reload' }))))
    .then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((name) => name.startsWith('games-') && name !== CACHE).map((name) => caches.delete(name))))
    .then(() => self.clients.claim()))
})

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || !url.href.startsWith(scope)) return
  event.respondWith(immutable(url) ? cached(event, url) : fresh(event, url))
})

async function cached(event, url) {
  return (await caches.match(key(url))) ?? fresh(event, url)
}

async function fresh(event, url) {
  try {
    const response = await fetch(event.request)
    // A redirect (a folder without its slash) cannot answer a page load from the cache.
    if (response.status === 200 && !response.redirected) {
      const copy = response.clone()
      event.waitUntil(caches.open(CACHE).then((cache) => cache.put(key(url), copy)))
    }
    return response
  } catch (error) {
    const hit = await caches.match(key(url))
    if (hit) return hit
    throw error
  }
}
