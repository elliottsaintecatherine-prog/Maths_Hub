# -*- coding: utf-8 -*-
"""Application installable : manifeste, icônes, service worker et fichiers des jeux listés sur le hub."""

import json
import os
import re
import struct

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def lire(chemin):
    with open(os.path.join(ROOT, chemin), encoding='utf-8') as f:
        return f.read()


def test_manifeste_et_icones():
    manifeste = json.loads(lire('manifest.webmanifest'))
    assert manifeste['display'] == 'standalone'
    # Chemins relatifs : le hub est servi dans un sous-dossier par GitHub Pages.
    assert manifeste['start_url'] == manifeste['scope'] == './'
    usages = set()
    for icone in manifeste['icons']:
        with open(os.path.join(ROOT, icone['src']), 'rb') as f:
            entete = f.read(24)
        largeur, hauteur = struct.unpack('>II', entete[16:24])
        assert f'{largeur}x{hauteur}' == icone['sizes'], icone['src']
        usages.add((icone['sizes'], icone['purpose']))
    assert {('192x192', 'any'), ('512x512', 'any'), ('512x512', 'maskable')} <= usages


def test_pages_branchees():
    for page in ('index.html', 'login.html', 'profile.html'):
        html = lire(page)
        assert 'rel="manifest" href="manifest.webmanifest"' in html, page
        assert '<script src="app/pwa.js"></script>' in html, page


def test_socle_hors_ligne_existe():
    socle = re.search(r'const SOCLE = \[(.*?)\];', lire('sw.js'), re.S).group(1)
    for chemin in re.findall(r"'([^']+)'", socle):
        assert os.path.exists(os.path.join(ROOT, chemin)), chemin


def test_jeux_disponibles_existent():
    lignes = [l for l in lire('index.html').splitlines() if re.match(r'\s*\{ id:"', l)]
    jeux = [l for l in lignes if 'disponible:true' in l.replace(' ', '')]
    assert any('id:"abyssal-harvest"' in l for l in jeux)
    for ligne in jeux:
        for champ in ('fichier', 'image'):
            trouve = re.search(champ + r':\s*"([^"]+)"', ligne)
            if trouve and trouve.group(1) != '#':
                chemin = trouve.group(1).split('?')[0]
                assert os.path.exists(os.path.join(ROOT, chemin)), chemin


if __name__ == '__main__':
    for nom, fn in list(globals().items()):
        if nom.startswith('test_'):
            fn()
            print('ok', nom)
