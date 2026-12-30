/**
 * Installation du hub comme application (Android, ordinateur, iPhone).
 * Inclus par index.html, login.html et profile.html. Le bandeau #installer n'existe que sur le hub.
 */
(() => {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    const racine = new URL('../', document.currentScript.src);
    navigator.serviceWorker.register(new URL('sw.js', racine), { scope: racine.pathname })
      .catch((erreur) => console.warn('[app] Mode hors ligne indisponible :', erreur.message));
  }

  // Renvoi du service worker : le jeu demandé n'a jamais été ouvert en ligne sur cet appareil.
  const avis = document.getElementById('hors-ligne');
  if (avis && new URLSearchParams(location.search).has('horsligne')) avis.hidden = false;

  const bandeau = document.getElementById('installer');
  if (!bandeau) return;
  const texte = document.getElementById('installer-texte');
  const bouton = document.getElementById('installer-btn');
  const REFUS = 'hub_installer_refus';
  const lire = () => { try { return localStorage.getItem(REFUS); } catch { return null; } };
  const dejaInstallee = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (dejaInstallee || lire()) return;

  let invitation = null;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    invitation = event;
    bandeau.hidden = false;
  });
  bouton.addEventListener('click', async () => {
    if (!invitation) return;
    invitation.prompt();
    await invitation.userChoice;
    invitation = null;
    bandeau.hidden = true;
  });
  document.getElementById('installer-non').addEventListener('click', () => {
    bandeau.hidden = true;
    try { localStorage.setItem(REFUS, '1'); } catch { /* sans stockage, le bandeau reviendra */ }
  });
  window.addEventListener('appinstalled', () => { bandeau.hidden = true; });

  // Safari sur iPhone n'a pas d'invitation : on explique le geste.
  if (/iphone|ipad|ipod/i.test(navigator.userAgent)) {
    texte.textContent = 'Pour installer l\'application\u00a0: bouton Partager, puis « Sur l\'écran d\'accueil ».';
    bouton.hidden = true;
    bandeau.hidden = false;
  }
})();
