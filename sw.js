/**
 * Service worker du hub : rend l'application installable et jouable hors ligne.
 *
 * - Pages et code : réseau d'abord, copie locale si le réseau manque ou tarde. En ligne, on a
 *   donc toujours la dernière version, sans rien à changer ici quand un jeu est mis à jour.
 * - Images, sons, polices et bibliothèques externes : copie locale d'abord, rafraîchie ensuite.
 * - Comptes et scores (Supabase) : jamais interceptés.
 *
 * Un jeu ouvert une fois en ligne reste jouable hors ligne. Changer CACHE vide les copies.
 */
const CACHE = 'maths-hub-v1';
const DELAI_RESEAU_MS = 5000;

const SOCLE = [
  './', 'index.html', 'login.html', 'profile.html', 'economy.js', 'auth/supabase.js',
  'manifest.webmanifest', 'app/pwa.js', 'app/icones/icone-192.png'
];
const HOTES_STATIQUES = new Set(['cdn.jsdelivr.net', 'unpkg.com', 'fonts.googleapis.com', 'fonts.gstatic.com']);
const MEDIAS = /\.(png|jpe?g|webp|gif|svg|ico|mp3|wav|ogg|m4a|woff2?|ttf)$/i;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Un fichier manquant ne doit pas empêcher l'installation.
    await Promise.allSettled(SOCLE.map((url) => cache.add(new Request(url, { cache: 'reload' }))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const nom of await caches.keys()) {
      if (nom.startsWith('maths-hub-') && nom !== CACHE) await caches.delete(nom);
    }
    await self.clients.claim();
  })());
});

/** Les paramètres d'une page (?jeu=…) ne changent pas son contenu : une seule copie par fichier. */
function cle(request) {
  const url = new URL(request.url);
  if (url.origin === self.location.origin) url.search = '';
  url.hash = '';
  return url.href;
}

async function garder(request, response) {
  if (response.status !== 200 && response.type !== 'opaque') return;
  try {
    const cache = await caches.open(CACHE);
    await cache.put(cle(request), response);
  } catch { /* stockage plein : on joue sans copie */ }
}

const enCache = async (request) => (await caches.open(CACHE)).match(cle(request));

async function reseauDabord(event) {
  const { request } = event;
  const copie = enCache(request);
  const reseau = fetch(request).then((response) => {
    event.waitUntil(garder(request, response.clone()));
    return response;
  });
  reseau.catch(() => {});
  const delai = new Promise((resolve) => setTimeout(resolve, DELAI_RESEAU_MS));
  try {
    const premier = await Promise.race([reseau, delai]);
    if (premier) return premier;
    return (await copie) ?? await reseau;
  } catch (erreur) {
    const secours = await copie;
    if (secours) return secours;
    if (request.mode === 'navigate') {
      const accueil = await (await caches.open(CACHE)).match(new URL('index.html', self.registration.scope).href);
      if (accueil) return Response.redirect(new URL('index.html', self.registration.scope).href);
    }
    throw erreur;
  }
}

async function copieDabord(event) {
  const { request } = event;
  const plage = request.headers.get('range');
  // Les sons sont demandés par morceaux, qu'on ne peut pas mettre en cache : on demande le fichier entier.
  const entier = plage ? new Request(request.url, { mode: request.mode === 'navigate' ? 'same-origin' : request.mode, credentials: request.credentials }) : request;
  const chercher = () => fetch(entier).then((response) => {
    event.waitUntil(garder(request, response.clone()));
    return response;
  });
  const copie = await enCache(request);
  let reponse = copie;
  if (copie) event.waitUntil(chercher().catch(() => {}));
  else reponse = await chercher();
  return plage && reponse.status === 200 ? decouper(reponse, plage) : reponse;
}

async function decouper(response, plage) {
  const morceau = /^bytes=(\d+)-(\d*)$/.exec(plage);
  if (!morceau) return response;
  const corps = await response.blob();
  const debut = Number(morceau[1]);
  const fin = Math.min(morceau[2] ? Number(morceau[2]) : corps.size - 1, corps.size - 1);
  if (debut > fin) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${corps.size}` } });
  return new Response(corps.slice(debut, fin + 1), {
    status: 206,
    headers: {
      'Content-Type': response.headers.get('Content-Type') ?? 'application/octet-stream',
      'Content-Range': `bytes ${debut}-${fin}/${corps.size}`,
      'Content-Length': String(fin - debut + 1),
      'Accept-Ranges': 'bytes'
    }
  });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin === self.location.origin) {
    event.respondWith(MEDIAS.test(url.pathname) ? copieDabord(event) : reseauDabord(event));
  } else if (HOTES_STATIQUES.has(url.hostname)) {
    event.respondWith(copieDabord(event));
  }
});
