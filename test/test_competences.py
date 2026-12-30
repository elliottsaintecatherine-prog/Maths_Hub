# -*- coding: utf-8 -*-
"""Compétences du profil : moyenne entre jeux, et cohérence entre les jeux, l'arbre et le classement."""

import os
import re
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

SCRIPT = r"""
import assert from 'node:assert/strict';
const { ARBRE, JEUX_CLASSES, niveauCompetence, niveauChapitre, niveauAnnee } = await import(process.argv[1]);
const l = (game_id, points, competence = 'calcul_mental', chapitre = 'calcul', annee = 'seconde') => ({ game_id, annee, chapitre, competence, points });
const mental = (lignes) => niveauCompetence(lignes, 'seconde', 'calcul', 'calcul_mental').valeur;

assert.equal(mental([]), 0);
assert.equal(mental([l('voleur', 200), l('voleur', 200)]), 40);                                  // un jeu : ses points s'additionnent
assert.equal(mental([l('voleur', 400), l('neural_knockout', 800)]), 60);                          // deux jeux : moyenne de 40 et 80
assert.equal(mental([l('voleur', 5000), l('neural_knockout', 0)]), 50);                           // plafond à 100 % avant la moyenne
const detail = niveauCompetence([l('voleur', 400), l('neural_knockout', 800)], 'seconde', 'calcul', 'calcul_mental').jeux;
assert.deepEqual(detail, [{ id: 'voleur', valeur: 40 }, { id: 'neural_knockout', valeur: 80 }]);
// Un jeu peut compter sur une autre échelle.
assert.equal(niveauCompetence([l('vecthorreur', 7800, 'translation', 'vecteurs')], 'seconde', 'vecteurs', 'translation').valeur, 50);
// Chapitre : moyenne pondérée par les plafonds (1000 et 300).
assert.ok(Math.abs(niveauChapitre([l('voleur', 1000)], 'seconde', 'calcul') - 100 * 1000 / 1300) < 1e-9);
assert.equal(niveauAnnee([], 'premiere'), 0);
assert.ok(niveauAnnee([l('abyssal-harvest', 1000, 'reactivite', 'strategie', 'transversal')], 'transversal') > 33);
assert.equal(niveauCompetence([l('x', 5, 'inconnue')], 'seconde', 'calcul', 'inconnue').valeur, 0);
assert.equal(new Set(JEUX_CLASSES.map((j) => j.id)).size, JEUX_CLASSES.length);
for (const a of Object.values(ARBRE)) for (const c of Object.values(a.chapitres)) for (const k of Object.values(c.competences)) assert.ok(k.maxPts > 0 && k.label);
"""


def lire(*chemin):
    with open(os.path.join(ROOT, *chemin), encoding='utf-8') as f:
        return f.read()


def test_moyenne_entre_jeux():
    module = 'file://' + os.path.join(ROOT, 'shared', 'competences.js')
    r = subprocess.run(['node', '--input-type=module', '-e', SCRIPT, module], capture_output=True, text=True, timeout=30)
    assert r.returncode == 0, r.stderr


def test_competences_envoyees_connues_du_profil():
    arbre = lire('shared', 'competences.js')
    sources = lire('Le_Voleur', 'js', 'classement.js') + lire('Vecthorreur', 'vecthorreur.js')
    envoyees = set(re.findall(r"competence:\s*'(\w+)'", sources))
    envoyees |= set(re.findall(r"^    (\w+): percent\(", lire('Hors_Maths', 'Abyssal_Harvest', 'src', 'meta', 'hub.js'), re.M))
    assert len(envoyees) >= 11, envoyees
    # Thèmes du collège : chaque thème d'Abyssal Harvest a sa compétence dans la bonne année.
    themes = lire('Hors_Maths', 'Abyssal_Harvest', 'docs', 'MATHS.md')
    for classe, annee in (('6e', 'sixieme'), ('5e', 'cinquieme'), ('4e', 'quatrieme'), ('3e', 'troisieme')):
        ligne = re.search(r'^\| %s \| (.*) \|$' % classe, themes, re.M).group(1)
        bloc = re.search(r'^  %s: \{.*?^  \},' % annee, arbre, re.M | re.S).group(0)
        for theme in re.findall(r'`(\w+)`', ligne):
            assert re.search(r'\b%s: \{' % theme, bloc), (classe, theme)
    for competence in envoyees:
        assert re.search(r'\b%s:\s*\{' % competence, arbre), competence


def test_un_joueur_par_ligne_au_classement():
    auth = lire('auth', 'supabase.js')
    assert ".from('best_scores')" in auth
    assert "select('game_id, annee, chapitre, competence, points')" in auth, 'game_id est requis pour la moyenne par jeu'


if __name__ == '__main__':
    for nom, fn in list(globals().items()):
        if nom.startswith('test_'):
            fn()
            print('ok', nom)
