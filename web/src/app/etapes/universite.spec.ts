import { TestBed } from '@angular/core/testing';
import type { Universite } from '@shared/mvp';
import { describe, expect, it } from 'vitest';
import { UNIVERSITES } from '../../testing/donnees-exemple';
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

describe('EtapeUniversite', () => {
  const rendre = (depart: Depart = {}) =>
    monter(EtapeUniversite, { fichiers: { ...FICHIERS_EXEMPLE, 'data/universites.json': universites }, ...depart });

  it('propose les pays des universités, avec leur nom en français, et filtre la liste', async () => {
    const { element, attendre } = await rendre();
    const pays = element.querySelector<HTMLSelectElement>('#pays');
    expect([...(pays?.options ?? [])].map((o) => o.value)).toEqual(['', 'BB', 'KR']);
    expect(pays?.textContent).toContain('Corée du Sud');
    expect(element.querySelectorAll('.liste a')).toHaveLength(2);
    if (pays) pays.value = 'KR';
    pays?.dispatchEvent(new Event('change'));
    await attendre();
    expect(element.querySelectorAll('.liste a')).toHaveLength(1);
    expect(texte(element.querySelector('#titre-liste'))).toBe('1 université partenaire');
  });

  it('retrouve le pays et le tri dans l’adresse, et les garde quand une fiche s’ouvre', async () => {
    const { element, cliquer } = await rendre({ adresse: 'pays=KR&tri=nom' });
    expect(element.querySelector<HTMLSelectElement>('#pays')?.value).toBe('KR');
    expect(element.querySelector<HTMLSelectElement>('#tri')?.value).toBe('nom');
    await cliquer(element.querySelector<HTMLElement>('.liste a'));
    expect(element.querySelector('.fiche')).not.toBeNull();
    expect(element.querySelectorAll('.liste a')).toHaveLength(1);
  });

  it('ignore un pays inconnu dans l’adresse', async () => {
    const { element } = await rendre({ adresse: 'pays=XX' });
    expect(element.querySelectorAll('.liste a')).toHaveLength(2);
  });

  it('dit dans la liste quelle université n’est pas sur le globe', async () => {
    const { element } = await rendre();
    const lignes = [...element.querySelectorAll('.liste a')].map(texte);
    expect(lignes.find((l) => l.includes('AA'))).not.toContain('sans position');
    expect(lignes.find((l) => l.includes('BB'))).toContain('sans position sur le globe');
  });

  const fichiers = {
    ...FICHIERS_EXEMPLE,
    'data/universites.json': universites,
    'data/couverture.json': {
      'exemple-aa': { cours: 0, sigles: [], raison: 'Raison d’exemple.' },
      'exemple-bb': { cours: 9, sigles: ['EXM1000', 'EXM2000', 'HORS9999'] },
    },
  };

  it('classe les universités par nombre de cours équivalents de la grille', async () => {
    const { element, attendre } = await rendre({ fichiers, aFaireEnEchange: ['EXM1000'], adresse: 'fiche=exemple-bb' });
    const lignes = () => [...element.querySelectorAll('.liste a')].map(texte);
    expect(lignes()[0]).toContain('BB');
    expect(lignes()[0]).toContain('1 sur 1 cours à faire');
    expect(lignes()[1]).toContain('non comparés');
    expect(texte(element.querySelector('.fiche section'))).toContain('2 cours de ta grille ont un équivalent ici, dont 1 sur 1 à faire en échange.');
    const tri = element.querySelector<HTMLSelectElement>('#tri')!;
    const trier = async (valeur: string) => {
      tri.value = valeur;
      tri.dispatchEvent(new Event('change'));
      await attendre();
    };
    await trier('equivalents');
    expect(lignes()[0]).toContain('2 cours équiv.');
    await trier('nom');
    expect(lignes()[0]).toContain('AA');
  });

  it('montre les 20 premières universités et celle qui est ouverte, puis toutes à la demande', async () => {
    const beaucoup = Array.from({ length: 30 }, (_, i) => ({ ...UNIVERSITES[0], id: `u${i}`, nom: `Université ${String(i).padStart(2, '0')}` }));
    const { element, bouton, cliquer } = await rendre({ fichiers: { ...FICHIERS_EXEMPLE, 'data/universites.json': beaucoup }, adresse: 'fiche=u25' });
    const lignes = () => [...element.querySelectorAll('.col-liste .liste a')].map(texte);
    expect(lignes()).toHaveLength(21);
    expect(lignes().at(-1)).toContain('Université 25');
    await cliquer(bouton('Voir les 9 autres universités'));
    expect(lignes()).toHaveLength(30);
  });

  it('dit pourquoi les cours d’une université manquent', async () => {
    const { element } = await rendre({ fichiers, adresse: 'fiche=exemple-aa' });
    expect(texte(element.querySelector('.fiche section'))).toContain('Raison d’exemple.');
  });

  it('ouvre la fiche par l’adresse : textes MoveOn tels quels avec leur source, « Non disponible » sinon', async () => {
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
    expect(element.querySelector('.fiche a')?.getAttribute('href')).toBe('https://example.org/exemple');
    expect(element.querySelector('app-suite a')?.getAttribute('href')).toContain('/correspondance');
    await cliquer(element.querySelector<HTMLElement>('.fiche button'));
    expect(localStorage.getItem(CLE_UNIVERSITE)).toBeNull();
    TestBed.inject(MessagesService).annuler();
    await attendre();
    expect(localStorage.getItem(CLE_UNIVERSITE)).toBe('exemple-aa');
  });
});
