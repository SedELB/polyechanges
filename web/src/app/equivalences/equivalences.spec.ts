import type { CoursPolyResume, Equivalent, FichierEquivalences } from '@shared/mvp';
import { describe, expect, it } from 'vitest';
import { type Depart, monter, texte } from '../../testing/monter';
import { FICHIERS_EXEMPLE } from '../../testing/servir';
import { CLE_UNIVERSITE } from '../parcours/parcours';
import { Equivalences } from './equivalences';

const cours = (sigle: string, titre: string, reste: Partial<CoursPolyResume> = {}): CoursPolyResume => ({
  sigle, titre, credits: 3, origine: 'grille', raison: null, equivalents: 0, elevees: 0, universites: 0, pays: [], enFrancais: 0, ...reste,
});
const equivalent = (universite: string, code: string, reste: Partial<Equivalent> = {}): Equivalent => ({
  universite, code, titre: `Cours ${code}`, credits: 7.5, heures: null, niveau: 'premier-cycle', lien: 'https://exemple.test/c', avis: 'elevee', raison: `Raison ${code}.`, pourcentage: 75, ...reste,
});
const fichier = (sigle: string, equivalents: Equivalent[], pistes: Equivalent[] = []): FichierEquivalences => ({ sigle, equivalents, pistes });

const fichiers = {
  ...FICHIERS_EXEMPLE,
  'data/equivalences.json': [
    cours('EXM0500', 'Cours sans équivalent'),
    cours('EXM1000', 'Sécurité d’exemple', { equivalents: 3, elevees: 2, universites: 2, pays: ['AA', 'BB'], enFrancais: 1 }),
    cours('EXM9000', 'Projet d’exemple', { raison: 'projet-ou-stage' }),
  ],
  'data/equivalences/EXM1000.json': fichier('EXM1000', [equivalent('exemple-bb', 'B1', { langues: ['fr'] }), equivalent('exemple-aa', 'A1'), equivalent('exemple-bb', 'B2', { avis: 'moyenne', horsListe: true })]),
  'data/equivalences/EXM0500.json': fichier('EXM0500', [], [equivalent('exemple-aa', 'A9', { avis: 'faible' })]),
};

describe('Équivalences par cours', () => {
  const rendre = async (depart: Depart = {}) => {
    const ecran = await monter(Equivalences, { fichiers, ...depart });
    const liste = () => [...ecran.element.querySelectorAll('.liste a')].map(texte);
    const chercher = async (mots: string) => {
      const champ = ecran.element.querySelector<HTMLInputElement>('#recherche')!;
      champ.value = mots;
      champ.dispatchEvent(new Event('input'));
      await ecran.attendre();
    };
    return { ...ecran, liste, chercher };
  };

  it('liste les cours comparés, ceux qui ont un équivalent d’abord, et met les autres à part', async () => {
    const { liste, element } = await rendre();
    expect(liste()).toEqual(['EXM1000 Sécurité d’exemple 3 2 univ.', 'EXM0500 Cours sans équivalent aucun trouvé']);
    expect(texte(element.querySelector('.non-compares'))).toContain('EXM9000 Projet d’exemple');
  });

  it('regroupe les équivalents par université, celle du meilleur en premier', async () => {
    const { element } = await rendre({ adresse: 'cours=EXM1000' });
    const cartes = [...element.querySelectorAll('.col-detail .bloc')];
    expect(cartes.map((c) => c.getAttribute('aria-label'))).toEqual(['Université d’exemple BB', 'Université d’exemple AA']);
    expect(cartes[0].querySelectorAll('li')).toHaveLength(2);
    expect(texte(cartes[0])).toContain('7,5 crédits là-bas · Premier cycle · Donné en français');
    expect(texte(cartes[0])).toContain('Vérifie qu’il se donne pendant ton échange');
  });

  it('ne garde que les cours donnés en français, dans la liste et dans le détail', async () => {
    const { liste, element, attendre, cliquer, bouton } = await rendre({ adresse: 'cours=EXM0500' });
    const cocher = async () => {
      element.querySelector<HTMLInputElement>('.case input')!.click();
      await attendre();
    };
    await cocher();
    expect(liste()).toEqual(['EXM1000 Sécurité d’exemple 3 2 univ.']);
    await cliquer(element.querySelector<HTMLElement>('.liste a'));
    expect([...element.querySelectorAll('.col-detail .bloc')].map((c) => c.getAttribute('aria-label'))).toEqual(['Université d’exemple BB']);
    expect(element.querySelectorAll('.col-detail .bloc li')).toHaveLength(1);
    expect(bouton('Voir tous les équivalents')).toBeNull();
  });

  it('trouve un cours sans les accents, et le dit quand rien ne répond', async () => {
    const { liste, chercher, element } = await rendre();
    await chercher('securite exm1');
    expect(liste()).toHaveLength(1);
    await chercher('zzz');
    expect(texte(element.querySelector('.col-liste'))).toContain('Aucun cours ne répond à ces filtres');
  });

  it('sans équivalent, montre les cours les plus proches et leur raison', async () => {
    const { element } = await rendre({ adresse: 'cours=EXM0500' });
    expect(texte(element.querySelector('.col-detail'))).toContain('Aucun équivalent trouvé');
    expect(texte(element.querySelector('.pistes'))).toContain('A9 Cours A9, Université d’exemple AA Raison A9.');
  });

  it('choisit l’université depuis une carte', async () => {
    const { cliquer, bouton } = await rendre({ adresse: 'cours=EXM1000' });
    await cliquer(bouton('Choisir : Université d’exemple BB'));
    expect(localStorage.getItem(CLE_UNIVERSITE)).toBe('exemple-bb');
  });

  it('montre d’abord quelques universités, puis toutes à la demande', async () => {
    const pays = Array.from({ length: 9 }, (_, i) => equivalent(`u${i}`, `C${i}`));
    const { element, cliquer, bouton } = await rendre({
      adresse: 'cours=EXM1000',
      fichiers: { ...fichiers, 'data/equivalences/EXM1000.json': fichier('EXM1000', pays) },
    });
    expect(element.querySelectorAll('.col-detail .bloc')).toHaveLength(6);
    await cliquer(bouton('Voir les 3 autres universités'));
    expect(element.querySelectorAll('.col-detail .bloc')).toHaveLength(9);
  });
});
