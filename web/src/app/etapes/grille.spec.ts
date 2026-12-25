import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { GRILLE, GRILLE_A_REMPLIR, GRILLE_LOURDE, OPTIONS } from '../../testing/donnees-exemple';
import { CLE_EXEMPLE, type Depart, monter, texte } from '../../testing/monter';
import { FICHIERS_EXEMPLE } from '../../testing/servir';
import { MessagesService } from '../commun/messages';
import { GuideService } from '../parcours/guide';
import { CLE_CHOIX, ParcoursService } from '../parcours/parcours';
import { EtapeGrille } from './grille';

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
      totaux: () => [...m.element.querySelectorAll('.totaux dd')].map(texte),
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
    expect([...element.querySelectorAll('.sources a')].map((a) => [a.getAttribute('href'), texte(a)])).toEqual([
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
    expect(TestBed.inject(MessagesService).courant()?.texte).toBe('1 cours marqué complété');
    await cliquer(titre('Automne 1'));
    expect(carte('EXM1000')?.getAttribute('aria-pressed')).toBe('false');
    // Rien à cocher : le cours refusé dit pourquoi.
    await cliquer(titre('Hiver 2'));
    expect(texte(element.querySelector('.refus'))).toContain('EXM2000 ne peut pas être coché « Déjà complété »');
  });

  it('mène à l’université à partir de 12 crédits en échange, et dit avant combien il en manque', async () => {
    const peu = await rendre({ aFaireEnEchange: ['EXM1000'] });
    expect(texte(peu.element.querySelector('app-suite'))).toContain('Encore 9 crédits à faire en échange');
    expect(peu.element.querySelector('app-suite a.principal')).toBeNull();
    TestBed.resetTestingModule();
    const assez = await rendre({ aFaireEnEchange: ['EXM1000'], fichiers: { ...FICHIERS_EXEMPLE, [FICHIER_GRILLE]: GRILLE_LOURDE } });
    expect(texte(assez.element.querySelector('app-suite'))).toContain('1 cours en échange, 12 cr.');
    expect(assez.element.querySelector('app-suite a.principal')?.getAttribute('href')).toContain('/universite');
    expect(assez.totaux()[1]).toBe('12 cr. minimum atteint');
  });

  it('refuse « Déjà complété » tant qu’un préalable manque et le dit sur le cours, puis coche et décoche', async () => {
    const { element, carte, cocher, totaux } = await rendre();
    await cocher('EXM2000');
    expect(texte(element.querySelector('.refus[role="alert"]'))).toContain('EXM2000 ne peut pas être coché « Déjà complété »');
    expect(carte('EXM2000')?.getAttribute('aria-pressed')).toBe('false');

    await cocher('EXM1000');
    expect(element.querySelector('.refus')).toBeNull();
    await cocher('EXM2000');
    expect(carte('EXM2000')?.getAttribute('aria-pressed')).toBe('true');
    expect(totaux()[0]).toBe('6 cr.');

    await cocher('EXM2000');
    expect(carte('EXM2000')?.getAttribute('aria-pressed')).toBe('false');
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

    const messages = TestBed.inject(MessagesService);
    expect(messages.courant()?.texte).toBe('EXM2000 ajouté à l’échange');
    messages.annuler();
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
