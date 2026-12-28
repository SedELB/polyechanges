import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { GRILLE, GRILLE_A_REMPLIR, GRILLE_LOURDE, OPTIONS } from '../../testing/donnees-exemple';
import { CLE_EXEMPLE, type Depart, monter, texte } from '../../testing/monter';
import { FICHIERS_EXEMPLE } from '../../testing/servir';
import { MessagesService } from '../commun/messages';
import { GuideService } from '../parcours/guide';
import { GestesService } from '../grille/gestes';
import { CLE_CHOIX, ParcoursService } from '../parcours/parcours';
import { CLE_RELATIONS, EtapeGrille } from './grille';

const FICHIER_GRILLE = 'data/grilles/EXA/A2000-H2001/exemple.json';

describe('EtapeGrille', () => {
  async function rendre(depart: Depart = {}) {
    const m = await monter(EtapeGrille, depart);
    const carte = (sigle: string) => [...m.element.querySelectorAll<HTMLButtonElement>('button.cours')].find((b) => texte(b.querySelector('.sigle')) === sigle);
    return {
      ...m,
      carte,
      cocher: (sigle: string) => m.cliquer(carte(sigle)),
      mode: (valeur: 'complete' | 'echange') => m.cliquer(m.element.querySelector<HTMLInputElement>(`input[value="${valeur}"]`)),
      totaux: () => [...m.element.querySelectorAll('.modes .nombre')].map(texte),
    };
  }

  it('sans profil, mène à l’étape qui débloque la situation', async () => {
    const { element } = await rendre({ profil: false });
    expect(texte(element.querySelector('.vide'))).toContain('Ta grille dépend de ton profil');
    expect(element.querySelector('.vide a')?.getAttribute('href')).toContain('/profil');
  });

  it('coche les cours choisis dans « Équivalences » dès que la grille est lue, et s’annule', async () => {
    const { attendre, carte, element } = await rendre({ dejaCompletes: ['EXM1000'], fichiers: { ...FICHIERS_EXEMPLE, [FICHIER_GRILLE]: GRILLE_A_REMPLIR, 'data/options/EXA.json': OPTIONS } });
    const guide = TestBed.inject(GuideService);
    guide.prevus.set(['EXM1000', 'EXM2000', 'OPT1']);
    await attendre();
    const messages = TestBed.inject(MessagesService);
    expect(messages.courant()?.texte).toBe('2 cours ajoutés à l’échange. EXM1000 est déjà fait');
    expect(guide.prevus()).toEqual([]);
    expect(carte('EXM2000')?.getAttribute('aria-pressed')).toBe('true');
    expect(carte('OPT1')).toBeDefined();
    expect(element.querySelector<HTMLInputElement>('input[value="echange"]')?.checked).toBe(true);
    messages.annuler();
    await attendre();
    expect(TestBed.inject(ParcoursService).choix()).toMatchObject({ dejaCompletes: ['EXM1000'], aFaireEnEchange: [] });
  });

  it('montre le lien vers le PDF, les cours et les cases à remplir', async () => {
    const { element } = await rendre();
    expect(texte(element.querySelector('a[href="https://example.org/exemple"]'))).toContain('Grille officielle (PDF)');
    expect(element.querySelectorAll('button.cours[data-sigle]')).toHaveLength(3);
    expect(texte(element.querySelector('button.cours[data-case]'))).toBe('Section d’exemple');
    expect(element.querySelector('.a-placer')).toBeNull();
  });

  it('donne aussi la grille classique quand le PDF de la concentration n’en montre qu’une partie', async () => {
    const pdf = { url: 'https://example.org/classique', consulteLe: '2000-01-01' };
    const { element } = await rendre({ fichiers: { ...FICHIERS_EXEMPLE, 'data/grilles/EXA/A2000-H2001/classique.json': { ...GRILLE, pdf } } });
    expect([...element.querySelectorAll('.sources > app-source a')].map((a) => [a.getAttribute('href'), texte(a)])).toEqual([
      [pdf.url, 'Grille officielle (PDF) (nouvel onglet)'],
      ['https://example.org/exemple', 'Partie Concentration d’exemple (PDF) (nouvel onglet)'],
    ]);
  });

  it('le titre d’un trimestre coche tous ses cours, puis les décoche', async () => {
    const { element, cliquer, carte } = await rendre();
    const titre = (nom: string) => [...element.querySelectorAll<HTMLElement>('button.colonne')].find((b) => texte(b).startsWith(nom));
    await cliquer(titre('Automne 1'));
    expect(carte('EXM1000')?.getAttribute('aria-pressed')).toBe('true');
    expect(titre('Automne 1')?.getAttribute('aria-pressed')).toBe('true');
    // La grille le montre : pas de message, mais « Annuler » reste là.
    expect(TestBed.inject(MessagesService).courant()).toBeNull();
    expect(TestBed.inject(GestesService).dernier()?.texte).toBe('1 cours marqué complété');
    await cliquer(titre('Automne 1'));
    expect(carte('EXM1000')?.getAttribute('aria-pressed')).toBe('false');
    // Un trimestre plus loin coche aussi les préalables d'avant.
    await cliquer(titre('Hiver 2'));
    expect(element.querySelector('.refus')).toBeNull();
    expect(carte('EXM1000')?.getAttribute('aria-pressed')).toBe('true');
    expect(TestBed.inject(GestesService).dernier()?.texte).toBe('1 cours marqué complété, avec son préalable EXM1000');
  });

  it('mène à l’université à partir de 12 crédits en échange, et dit avant combien il en manque', async () => {
    const peu = await rendre({ aFaireEnEchange: ['EXM1000'] });
    // D'abord ce qui est fait ; le bouton du bas passe à la deuxième question.
    expect(texte(peu.element.querySelector('h1'))).toBe('Qu’as-tu déjà complété ?');
    await peu.cliquer(peu.bouton('Suivant : cours en échange'));
    expect(texte(peu.element.querySelector('h1'))).toBe('Que feras-tu en échange ?');
    expect(texte(peu.element.querySelector('app-suite'))).toContain('Encore 9 crédits à faire en échange');
    expect(peu.element.querySelector('app-suite a.principal')).toBeNull();
    TestBed.resetTestingModule();
    const assez = await rendre({ aFaireEnEchange: ['EXM1000'], fichiers: { ...FICHIERS_EXEMPLE, [FICHIER_GRILLE]: GRILLE_LOURDE } });
    expect(texte(assez.element.querySelector('app-suite'))).toContain('1 cours en échange, 12 cr.');
    expect(assez.element.querySelector('app-suite a.principal')?.getAttribute('href')).toContain('/universite');
    expect(assez.totaux()[1]).toBe('12 cr. assez pour partir');
  });

  it('un cours complété coche ses préalables avec lui ; seuls des crédits qui manquent le refusent', async () => {
    const credits = { ...GRILLE, cours: GRILLE.cours.map((c) => (c.sigle === 'EXM3000' ? { ...c, prealables: [{ type: 'credits' as const, credits: 60 }] } : c)) };
    const { element, carte, cocher, totaux, cliquer, bouton } = await rendre({ fichiers: { ...FICHIERS_EXEMPLE, [FICHIER_GRILLE]: credits } });
    await cocher('EXM2000');
    expect(carte('EXM2000')?.getAttribute('aria-pressed')).toBe('true');
    expect(carte('EXM1000')?.getAttribute('aria-pressed')).toBe('true');
    expect(totaux()[0]).toBe('6 cr.');
    await cocher('EXM3000');
    expect(texte(element.querySelector('.refus[role="alert"]'))).toContain('EXM3000 se fait après 60 crédits : tu en as coché');
    expect(carte('EXM3000')?.getAttribute('aria-pressed')).toBe('false');
    // Un seul geste, donc un seul retour en arrière.
    await cliquer(bouton('Annuler'));
    expect(carte('EXM1000')?.getAttribute('aria-pressed')).toBe('false');
    expect(bouton('Annuler')).toBeNull();
  });

  it('montre toutes les relations à la demande, et s’en souvient', async () => {
    localStorage.removeItem(CLE_RELATIONS);
    const { element, cliquer } = await rendre();
    const lignes = () => element.querySelectorAll('.lignes path.toutes').length;
    expect(lignes()).toBe(0);
    await cliquer(element.querySelector<HTMLElement>('.relations input'));
    expect(lignes()).toBeGreaterThan(0);
    expect(texte(element.querySelector('.relations'))).toBe('Relations entre les cours préalable corequis');
    expect(localStorage.getItem(CLE_RELATIONS)).toBe('oui');
    localStorage.removeItem(CLE_RELATIONS);
  });

  it('viser un cours montre tout le chemin de ses préalables, et pâlit le reste', async () => {
    const { element, carte, attendre } = await rendre();
    expect(element.querySelectorAll('.lignes path')).toHaveLength(0);
    carte('EXM2000')!.dispatchEvent(new MouseEvent('mouseenter'));
    await attendre();
    expect(element.querySelectorAll('.lignes path.chaine').length).toBeGreaterThan(0);
    expect(carte('EXM1000')?.classList).toContain('voisin');
    expect(element.querySelector('.toile')?.classList).toContain('focalise');
  });

  it('refuse en échange un cours jamais admissible, avec la règle officielle', async () => {
    const cours = GRILLE.cours.map((c) => (c.sigle === 'EXM3000' ? { ...c, sigle: 'SSH3501' } : c));
    const { element, carte, cocher, mode } = await rendre({ fichiers: { ...FICHIERS_EXEMPLE, [FICHIER_GRILLE]: { ...GRILLE, cours } } });
    await mode('echange');
    await cocher('SSH3501');
    expect(texte(element.querySelector('.refus'))).toContain('SSH3501 ne peut jamais faire partie d’un contrat d’études');
    expect(element.querySelector('.refus a')?.getAttribute('href')).toContain('polymtl.ca');
    expect(carte('SSH3501')?.getAttribute('aria-pressed')).toBe('false');
  });

  it('avertit en échange, sans bloquer, garde les choix, et « Annuler » les remet', async () => {
    const { element, carte, cocher, mode, attendre } = await rendre();
    await mode('echange');
    await cocher('EXM2000');
    expect(carte('EXM2000')?.getAttribute('aria-pressed')).toBe('true');
    expect(texte(element.querySelector('.a-verifier'))).toContain('préalable EXM1000 pas « Déjà complété »');
    expect(JSON.parse(localStorage.getItem(CLE_CHOIX) ?? '{}')).toEqual({
      [CLE_EXEMPLE]: { dejaCompletes: [], aFaireEnEchange: ['EXM2000'] },
    });

    expect(TestBed.inject(GestesService).dernier()?.texte).toBe('EXM2000 ajouté à l’échange');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
    await attendre();
    expect(carte('EXM2000')?.getAttribute('aria-pressed')).toBe('false');
  });

  it('affiche « Non disponible » pour des crédits non publiés et ne les compte pas', async () => {
    const sansCredits = { ...GRILLE, cours: GRILLE.cours.map((c) => (c.sigle === 'EXM3000' ? { ...c, credits: null } : c)) };
    const { carte, totaux } = await rendre({
      aFaireEnEchange: ['EXM1000', 'EXM3000'],
      fichiers: { ...FICHIERS_EXEMPLE, [FICHIER_GRILLE]: sansCredits },
    });
    expect(carte('EXM3000')?.querySelector('.hors')?.textContent).toContain('Cr. : Non disponible');
    expect(carte('EXM3000')?.querySelector('.credits')).toBeNull();
    expect(totaux()).toEqual(['0 cr.', '3 cr. sur 12 au moins']);
  });

  it('reprend les choix gardés, ignore un cours hors grille et compte les crédits par mode', async () => {
    const { carte, totaux } = await rendre({ dejaCompletes: ['EXM1000'], aFaireEnEchange: ['EXM3000', 'INCONNU'] });
    expect(carte('EXM1000')?.classList).toContain('complete');
    expect(carte('EXM3000')?.classList).toContain('echange');
    expect(totaux()).toEqual(['3 cr.', '3 cr. sur 12 au moins']);
  });
});
