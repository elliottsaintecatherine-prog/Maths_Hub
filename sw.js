/**
 * Service worker du hub : rend l'application installable et jouable hors ligne.
 *
 * - Pages et code : réseau d'abord, copie locale si le réseau manque. En ligne, on a
 *   donc toujours la dernière version, sans rien à changer ici quand un jeu est mis à jour.
 * - Images, sons, polices et bibliothèques externes : copie locale d'abord, rafraîchie ensuite.
 * - Comptes et scores (Supabase) : jamais interceptés.
 *
 * Un jeu ouvert une fois en ligne reste jouable hors ligne. Changer CACHE vide les copies.
 */
const CACHE = 'maths-hub-v2';
/** Un réseau lent n'est pas une panne : rouvrir trop vite la copie ferait jouer à une ancienne version. */
const DELAI_RESEAU_MS = 25000;

const SOCLE = [
  './', 'index.html', 'login.html', 'profile.html', 'economy.js', 'auth/supabase.js', 'shared/competences.js',
  'manifest.webmanifest', 'app/pwa.js', 'app/icones/icone-192.png',
  // Vignettes du hub : elles se chargent avant que ce fichier ne prenne la main.
  'Le_Voleur/le_voleur.png', 'Vecthorreur/vecthorreur.png', 'neural_knockout/neural_knockout.png',
  'Trigo-reflex/trigo_reflex_thumbnail.png', 'Hors_Maths/Abyssal_Harvest/abyssal_harvest.jpg'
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

/**
 * Une page et son code viennent d'une seule version : tout du réseau, ou tout de la copie.
 * Le code reçu n'est gardé qu'une fois la page complète, d'un bloc.
 */
const pages = new Map(); // id de la page -> { connue, copie, recus, enCours, rate }
const CALME_MS = 1500;
const pageDe = (event) => {
  const navigation = event.request.mode === 'navigate';
  const id = navigation ? event.resultingClientId : event.clientId;
  // Une navigation repart toujours de zéro (certains navigateurs ne donnent pas d'identifiant).
  if (navigation || !pages.has(id)) pages.set(id, { connue: navigation, copie: false, recus: new Map(), enCours: 0, rate: false });
  if (pages.size > 12) pages.delete(pages.keys().next().value);
  return pages.get(id);
};

async function valider(page) {
  await new Promise((resolve) => setTimeout(resolve, CALME_MS));
  if (page.enCours || page.rate || !page.recus.size) return;
  const lot = [...page.recus];
  page.recus.clear();
  for (const [request, response] of lot) await garder(request, response);
}

async function reseauDabord(event) {
  const { request } = event;
  const page = pageDe(event);
  const navigation = request.mode === 'navigate';
  const copie = await enCache(request).catch(() => undefined);
  // Appareil hors ligne : la copie tout de suite, sans attendre.
  if (navigation && copie && self.navigator.onLine === false) page.copie = true;
  if (page.copie && copie) return copie;
  page.enCours++;
  const reseau = fetch(request, { cache: 'no-cache' }).then((response) => {
    if (!page.copie) page.recus.set(request, response.clone());
    return response;
  }, (erreur) => { page.rate = true; throw erreur; }).finally(() => { page.enCours--; });
  event.waitUntil(reseau.then(() => valider(page), () => {}));
  // Seule la page elle-même peut basculer sur la copie : ses modules suivent son choix.
  // Exception : ce fichier a été relancé par le navigateur et a oublié le choix de la page.
  if (!navigation) return page.connue || !copie ? reseau : reseau.catch(() => copie);
  const delai = new Promise((resolve) => setTimeout(resolve, copie ? DELAI_RESEAU_MS : 60000));
  const premier = await Promise.race([reseau.catch(() => null), delai]);
  if (premier) return premier;
  if (copie) { page.copie = true; page.recus.clear(); return copie; }
  const accueil = new URL('index.html', self.registration.scope).href;
  if (await (await caches.open(CACHE)).match(accueil)) return Response.redirect(`${accueil}?horsligne=1`);
  return reseau;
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
