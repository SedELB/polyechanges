import type { HttpTestingController } from '@angular/common/http/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { abrege, COHORTES, CORRESPONDANCES, COURS_HOTES, GRILLE, GRILLE_LOURDE, PROGRAMMES, UNIVERSITES } from './donnees-exemple';
import { stabiliser } from './stabiliser';

/** Les fichiers d'exemple, à l'adresse où le site les lit. */
export const FICHIERS_EXEMPLE: Record<string, unknown> = {
  'data/programmes.json': PROGRAMMES,
  'data/cohortes/EXA.json': COHORTES,
  'data/grilles/EXA/A2000-H2001/exemple.json': GRILLE,
  'data/universites.json': UNIVERSITES,
  'data/apercu.json': { universites: 2, pays: 2, comparees: 1 },
  'data/cours-hotes/exemple-aa.json': COURS_HOTES,
  'data/correspondances/exemple-aa.json': abrege(CORRESPONDANCES),
};

/** Les mêmes, avec une grille où un seul cours suffit pour les 12 crédits que Poly demande. */
export const FICHIERS_LOURDS: Record<string, unknown> = { ...FICHIERS_EXEMPLE, 'data/grilles/EXA/A2000-H2001/exemple.json': GRILLE_LOURDE };

/** Un fichier que le serveur ne peut pas donner (erreur 500). */
export const EN_PANNE = Symbol('en panne');

/** Répond à toutes les lectures en attente, jusqu'à ce qu'il n'y en ait plus ; un fichier absent donne une erreur 404. */
export async function servir(
  http: HttpTestingController,
  fixture: ComponentFixture<unknown>,
  fichiers: Record<string, unknown> = FICHIERS_EXEMPLE,
): Promise<void> {
  for (let tour = 0; tour < 10; tour++) {
    await stabiliser(fixture);
    const requetes = http.match(() => true);
    if (requetes.length === 0) return;
    for (const r of requetes) {
      const url = r.request.url;
      if (fichiers[url] === EN_PANNE) r.flush('', { status: 500, statusText: 'Server Error' });
      else if (url in fichiers) r.flush(fichiers[url] as object);
      else r.flush('', { status: 404, statusText: 'Not Found' });
    }
  }
}
