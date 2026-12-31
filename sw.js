// Kiosque Khmer s'ouvre depuis le téléphone, sans attendre le réseau. Chaque fichier est rangé avec son empreinte : une nouvelle
// version ne télécharge que ce qui a changé, vérifié un par un, et prend la place de l'ancienne d'un seul coup (js/maj.js choisit le moment).
// D'abord ce qu'il faut pour ouvrir le jeu ; le reste arrive ensuite en fond. Adapté du sw.js du jeu de cinéma.
// On n'efface que nos propres copies : les jeux de l'atelier partagent la même adresse. Les listes : outils/publier_kiosque.py.
const VERSION = '0.3.0', BUILD = 'b480fac41353', BASE_ = {"dist/app.css":"1430163b5a90","dist/app.js":"5dde5826a2cd","dist/data.json":"4f656eb9a5ed","dist/n/a1-00.json":"36afcdcc93d6","dist/n/a1-01.json":"9aa19ab12d3d","dist/n/a1-02.json":"7eb9681246d1","dist/n/a1-03.json":"ccea1b671bc7","dist/n/a1-04.json":"751057e0c202","dist/n/a1-05.json":"78efa6c2711a","dist/n/a1-06.json":"b86f973b0b95","dist/n/a1-07.json":"9ae77b12294f","dist/n/a1-08.json":"5ee708f76136","dist/n/a1-09.json":"2fadd9c6d27d","dist/n/a1-10.json":"88f846ac5379","dist/n/a2-01.json":"6f137471fc6b","dist/n/a2-02.json":"6188ca0c7278","dist/n/a2-03.json":"10565127a6f2","dist/n/a2-04.json":"81ea81852bbb","dist/n/a2-05.json":"65adcb5fedbe","dist/n/a2-06.json":"b91f5feac294","dist/n/a2-07.json":"00cf3974d8a2","dist/n/a2-08.json":"990b30f6f195","dist/n/a2-09.json":"9433b9094b11","dist/n/a2-10.json":"d0dcc65b422f","dist/n/a2-11.json":"52f76d8759b3","dist/n/a2-12.json":"bdf8be00669d","dist/n/delk-a1.json":"54e7e753ea90","dist/n/delk-a2.json":"74bac0ace24d","dist/n/hors-serie.json":"006b0d6165a4","dist/n/kiosque.json":"3f5449308235","fonts/anton-latin-400.woff2":"d091395b4f3e","fonts/kantumruy-pro-latin-500-normal.woff2":"56a30d8c8494","fonts/kantumruy-pro-latin-700-normal.woff2":"5c80c9cd8445","icons/icone-180.png":"a8b7c9c72e8e","icons/icone-192.png":"a0645ecbf925","manifest.webmanifest":"d8c8c6212713","index.html":"89dd40c3f645"}, RESTE = {"fonts/kantumruy-pro-khmer-500-normal.woff2":"5dddb605758b","fonts/kantumruy-pro-khmer-600-normal.woff2":"fa0fec28bb0d","fonts/signes-500.woff2":"9b108163da84","fonts/signes-700.woff2":"3a2aadeee3d9","icons/icone-512.png":"8d9c0ab5ef17"};
const TOUT = { ...BASE_, ...RESTE }, NOM = 'kiosque-fichiers', RACINE = new URL('./', self.location).pathname, VOIX = '/Azeroth-Khmer/audio/', DB = 'kiosque-voix';
const cle = p => `${RACINE}${p}?h=${TOUT[p]}`;
const sha = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-1', b))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 12);
const rep = (b, t) => new Response(b, { headers: { 'content-type': t || 'application/octet-stream', 'content-length': b.byteLength } });
// Une copie n'est gardée que si son empreinte est la bonne : un fichier en retard sur le serveur est redemandé, puis refusé
async function tire(p) {
  for (const cache of ['default', 'reload']) { const r = await fetch(p, { cache }); if (!r.ok) throw new Error(`${r.status} ${p}`); const b = await r.arrayBuffer(); if (await sha(b) === TOUT[p]) return rep(b, r.headers.get('content-type')); }
  throw new Error('pas encore à jour : ' + p);
}
async function prend(L) {
  const c = await caches.open(NOM), la = new Set((await c.keys()).map(r => { const u = new URL(r.url); return u.pathname + u.search; })), file = L.filter(p => !la.has(cle(p)));
  await Promise.all(Array.from({ length: 6 }, async () => { while (file.length) {
    const p = file.shift(); await c.put(cle(p), await tire(p));
  } }));
}
self.addEventListener('install', e => e.waitUntil(prend(Object.keys(BASE_)).then(() => { if (!self.registration.active) self.skipWaiting(); })));
self.addEventListener('activate', e => e.waitUntil((async () => {
  const c = await caches.open(NOM), bon = new Set(Object.keys(TOUT).map(cle)); for (const r of await c.keys()) { const u = new URL(r.url); if (!bon.has(u.pathname + u.search)) await c.delete(r); }
  await self.clients.claim();
})()));
self.addEventListener('message', e => {
  if (e.data === 'go') self.skipWaiting(); if (e.data === 'version') e.ports[0]?.postMessage({ v: VERSION, build: BUILD });
  if (e.data === 'reste') e.waitUntil(prend(Object.keys(RESTE)).catch(() => {}));
});
// Les voix khmères, à l'adresse d'Azeroth Khmer : la base du téléphone d'abord (la même que js/voix.js), puis le réseau. Elles jouent donc sans attendre, et hors connexion.
let dbp = null;
const base = () => dbp ||= new Promise((ok, ko) => {
  const r = indexedDB.open(DB, 1), t = setTimeout(() => ko(new Error('base muette')), 4000); r.onupgradeneeded = () => r.result.createObjectStore('v');
  r.onsuccess = () => { clearTimeout(t); const d = r.result; d.onversionchange = () => { d.close(); dbp = null; }; d.onclose = () => { dbp = null; }; ok(d); }; r.onerror = () => { clearTimeout(t); ko(r.error); };
}).catch(e => { dbp = null; throw e; });
const une = (mode, f) => base().then(d => new Promise((ok, ko) => { const t = d.transaction('v', mode), q = f(t.objectStore('v')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => ko(t.error); }));
const demande = (mode, f) => une(mode, f).catch(() => { dbp = null; return une(mode, f); });   // base refermée par le téléphone : on la rouvre une fois
async function voix(req, k) {
  let b = await demande('readonly', s => s.get(k)).catch(() => null);
  if (!b) { const r = await fetch(req.url, { cache: 'no-store' }); if (r.status !== 200) return r; b = await r.arrayBuffer(); demande('readwrite', s => s.put(b, k)).catch(() => {}); }
  // Safari demande les sons par morceaux (« Range ») : on répond exactement au morceau demandé
  const h = { 'content-type': 'audio/mpeg', 'accept-ranges': 'bytes' }, n = b.byteLength, g = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || '');
  if (!g || (!g[1] && !g[2])) return new Response(b, { headers: { ...h, 'content-length': n } });
  const a = g[1] ? +g[1] : Math.max(0, n - g[2]), z = g[1] && g[2] ? Math.min(+g[2], n - 1) : n - 1;
  if (a > z) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${n}` } });
  return new Response(b.slice(a, z + 1), { status: 206, statusText: 'Partial Content', headers: { ...h, 'content-length': z - a + 1, 'content-range': `bytes ${a}-${z}/${n}` } });
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.toLowerCase().startsWith(VOIX.toLowerCase()) && u.pathname.endsWith('.mp3')) { if (e.request.cache !== 'no-store') e.respondWith(voix(e.request, decodeURI(u.pathname.slice(VOIX.length)) + u.search)); return; }   // « no-store » : la page range elle-même ce qu'elle précharge
  if (!u.pathname.startsWith(RACINE)) return; let p = decodeURI(u.pathname.slice(RACINE.length)); if (e.request.mode === 'navigate' && p === '') p = 'index.html'; if (!TOUT[p]) return;
  e.respondWith(caches.open(NOM).then(async c => (await c.match(cle(p))) || fetch(e.request).then(r => { if (r.status === 200) { const k = r.clone(); k.arrayBuffer().then(async b => { if (await sha(b) === TOUT[p]) await c.put(cle(p), rep(b, r.headers.get('content-type'))); }).catch(() => {}); } return r; })));
});
