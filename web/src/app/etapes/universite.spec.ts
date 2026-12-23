import { TestBed } from '@angular/core/testing';
import type { Universite } from '@shared/mvp';
import { describe, expect, it } from 'vitest';
import { GRILLE_LOURDE, UNIVERSITES } from '../../testing/donnees-exemple';
import { type Depart, monter, texte } from '../../testing/monter';
import { FICHIERS_EXEMPLE } from '../../testing/servir';
import { MessagesService } from '../commun/messages';
import { CLE_UNIVERSITE } from '../parcours/parcours';
import { EtapeUniversite } from './universite';

/** Les universités d'exemple, la première placée sur le globe. */
const universites: Universite[] = [
  { ...UNIVERSITES[0], pays: 'KR', coordonnees: { lat: 37.5, lng: 127, source: UNIVERSITES[0].moveOn.places!.source } },
  UNIVERSITES[1],
];

const GRILLE_EXEMPLE = 'data/grilles/EXA/A2000-H2001/exemple.json';

describe('EtapeUniversite', () => {
  const base = { ...FICHIERS_EXEMPLE, [GRILLE_EXEMPLE]: GRILLE_LOURDE, 'data/universites.json': universites };
  async function rendre(depart: Depart = {}) {
    const m = await monter(EtapeUniversite, { aFaireEnEchange: ['EXM1000'], fichiers: base, ...depart });
    const champ = (id: string) => m.element.querySelector<HTMLInputElement>(`#${id}`)!;
    return {
      ...m,
      champ,
      lignes: () => [...m.element.querySelectorAll('.col-liste .liste a')].map(texte),
      /** Écrit dans une liste à taper et prend la première réponse. */
      filtrer: async (id: string, mots: string) => {
        champ(id).value = mots;
        champ(id).dispatchEvent(new Event('input'));
        await m.attendre();
        const proposes = [...m.element.querySelectorAll(`#${id}-liste li`)].map(texte);
        champ(id).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
        await m.attendre();
        return proposes;
      },
      trier: async (valeur: string) => {
        const tri = m.element.querySelector<HTMLSelectElement>('select[aria-label="Trier par"]')!;
        tri.value = valeur;
        tri.dispatchEvent(new Event('change'));
        await m.attendre();
      },
    };
  }

  it('attend 12 crédits à faire en échange, et dit combien il en manque', async () => {
    const { element } = await rendre({ fichiers: { ...base, [GRILLE_EXEMPLE]: FICHIERS_EXEMPLE[GRILLE_EXEMPLE] } });
    expect(texte(element.querySelector('.vide'))).toContain('Choisis d’abord 12 crédits à faire en échange');
    expect(texte(element.querySelector('.vide'))).toContain('Il t’en manque 9.');
    expect(element.querySelector('.vide a')?.getAttribute('href')).toContain('/grille');
    expect(element.querySelector('app-globe')).toBeNull();
    expect(element.querySelector('app-suite')).toBeNull();
    TestBed.resetTestingModule();
    const sansProfil = await rendre({ profil: false });
    expect(sansProfil.element.querySelector('.vide a')?.getAttribute('href')).toContain('/profil');
  });

  it('filtre par pays en écrivant son nom français, sans accents', async () => {
    const { lignes, filtrer, champ, element } = await rendre();
    expect(lignes()).toHaveLength(2);
    expect(await filtrer('pays', 'coree')).toEqual(['Corée du Sud 1 université']);
    expect(champ('pays').value).toBe('Corée du Sud');
    expect(lignes()).toHaveLength(1);
    expect(texte(element.querySelector('#titre-liste'))).toBe('1 université');
  });

  it('retrouve le pays et le tri dans l’adresse, et les garde quand une fiche s’ouvre', async () => {
    const { element, cliquer, champ, lignes } = await rendre({ adresse: 'pays=KR&tri=nom' });
    expect(champ('pays').value).toBe('Corée du Sud');
    expect(element.querySelector<HTMLSelectElement>('select')?.value).toBe('nom');
    await cliquer(element.querySelector<HTMLElement>('.liste a'));
    expect(element.querySelector('.fiche')).not.toBeNull();
    expect(lignes()).toHaveLength(1);
  });

  it('ignore un pays inconnu dans l’adresse', async () => {
    expect((await rendre({ adresse: 'pays=XX' })).lignes()).toHaveLength(2);
  });

  it('dit dans la liste quelle université n’est pas sur le globe', async () => {
    const { lignes } = await rendre();
    expect(lignes().find((l) => l.includes('AA'))).not.toContain('pas sur le globe');
    expect(lignes().find((l) => l.includes('BB'))).toContain('pas sur le globe');
  });

  const fichiers = {
    ...base,
    'data/couverture.json': {
      'exemple-aa': { cours: 0, sigles: [], raison: 'Raison d’exemple.' },
      'exemple-bb': { cours: 9, sigles: ['EXM1000', 'EXM2000', 'HORS9999'] },
    },
  };

  it('classe les universités par nombre de cours équivalents', async () => {
    const { lignes, trier } = await rendre({ fichiers });
    expect(lignes()[0]).toContain('BB');
    expect(lignes()[0]).toContain('1 sur 1 cours à faire');
    expect(lignes()[1]).toContain('pas encore lue');
    await trier('equivalents');
    expect(lignes()[0]).toContain('2 cours équiv.');
    await trier('nom');
    expect(lignes()[0]).toContain('AA');
  });

  it('dit, cours par cours, ce qui a une bonne équivalence dans l’université ouverte', async () => {
    const { element } = await rendre({ fichiers, aFaireEnEchange: ['EXM1000', 'EXM3000'], adresse: 'fiche=exemple-bb' });
    const bloc = element.querySelector('.fiche section');
    expect(texte(bloc)).toContain('Tes cours à faire en échange 1 sur 2 a une bonne équivalence ici.');
    expect([...bloc!.querySelectorAll('li')].map(texte)).toEqual(['EXM1000 bonne équivalence', 'EXM3000 faible']);
  });

  it('filtre par cours à écrire : seulement ceux qui ont une bonne équivalence quelque part, l’échange d’abord', async () => {
    const { lignes, filtrer, element, cliquer } = await rendre({ fichiers, aFaireEnEchange: ['EXM2000'] });
    expect(await filtrer('cours', 'exm')).toEqual(['EXM2000 Cours d’exemple 2 en échange', 'EXM1000 Cours d’exemple 1']);
    expect(lignes()).toHaveLength(1);
    expect(lignes()[0]).toContain('BB');
    await cliquer(element.querySelector<HTMLElement>('button[aria-label="Effacer : Équivalent de"]'));
    expect(lignes()).toHaveLength(2);
  });

  it('montre les 5 premières universités et celle qui est ouverte, puis toutes à la demande', async () => {
    const beaucoup = Array.from({ length: 30 }, (_, i) => ({ ...UNIVERSITES[0], id: `u${i}`, nom: `Université ${String(i).padStart(2, '0')}` }));
    const { lignes, bouton, cliquer } = await rendre({ fichiers: { ...base, 'data/universites.json': beaucoup }, adresse: 'fiche=u25' });
    expect(lignes()).toHaveLength(6);
    expect(lignes().at(-1)).toContain('Université 25');
    await cliquer(bouton('Voir les 24 autres'));
    expect(lignes()).toHaveLength(30);
    await cliquer(bouton('Voir moins'));
    expect(lignes()).toHaveLength(6);
  });

  it('dit pourquoi les cours d’une université manquent', async () => {
    const { element } = await rendre({ fichiers, adresse: 'fiche=exemple-aa' });
    expect(texte(element.querySelector('.fiche section'))).toContain('Raison d’exemple.');
  });

  it('ouvre la fiche par l’adresse, « Non disponible » pour ce que MoveOn ne dit pas', async () => {
    const { element } = await rendre({ adresse: 'fiche=exemple-bb' });
    expect(texte(element.querySelector('.fiche h2'))).toBe('Université d’exemple BB');
    expect(element.querySelectorAll('.fiche dd.non-disponible')).toHaveLength(4);
    expect(element.querySelector('.liste a[aria-current="true"]')?.textContent).toContain('BB');
  });

  it('sans fiche ouverte, invite à en ouvrir une', async () => {
    const { element } = await rendre();
    expect(element.querySelector('.fiche')).toBeNull();
    expect(texte(element.querySelector('.col-detail .vide'))).toContain('Aucune fiche ouverte');
    expect(texte(element.querySelector('app-suite'))).toContain('Aucune université choisie');
  });

  it('choisit puis retire l’université, la garde, et « Annuler » la remet', async () => {
    const { element, cliquer, attendre } = await rendre({ universite: 'exemple-aa' });
    expect(texte(element.querySelector('.fiche h2'))).toBe('Université d’exemple AA');
    expect(texte(element.querySelector('.fiche .texte-moveon'))).toBe('Texte d’exemple');
    const source = [...element.querySelectorAll('.fiche app-source a')].find((a) => texte(a).startsWith('Répertoire MoveOn de Poly'));
    expect(source?.getAttribute('href')).toBe('https://example.org/exemple');
    expect(element.querySelector('app-suite a')?.getAttribute('href')).toContain('/correspondance');
    await cliquer(element.querySelector<HTMLElement>('.fiche button'));
    expect(localStorage.getItem(CLE_UNIVERSITE)).toBeNull();
    TestBed.inject(MessagesService).annuler();
    await attendre();
    expect(localStorage.getItem(CLE_UNIVERSITE)).toBe('exemple-aa');
  });
});
