import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { GRILLE } from '../../testing/donnees-exemple';
import { CLE_EXEMPLE, type Depart, monter, texte } from '../../testing/monter';
import { FICHIERS_EXEMPLE } from '../../testing/servir';
import { MessagesService } from '../commun/messages';
import { CLE_CHOIX } from '../parcours/parcours';
import { EtapeGrille } from './grille';

const FICHIER_GRILLE = 'data/grilles/EXA/A2000-H2001/exemple.json';

describe('EtapeGrille', () => {
  async function rendre(depart: Depart = {}) {
    const m = await monter(EtapeGrille, depart);
    const carte = (sigle: string) => m.element.querySelector<HTMLButtonElement>(`button[aria-label^="${sigle},"]`);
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

  it('montre le lien vers le PDF, les cours et les sections vides', async () => {
    const { element } = await rendre();
    expect(texte(element.querySelector('a[href="https://example.org/exemple"]'))).toContain('Grille officielle (PDF)');
    expect(element.querySelectorAll('button.cours')).toHaveLength(3);
    expect(texte(element.querySelector('.a-placer'))).toContain('Section d’exemple : crédits Non disponible');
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
    expect(carte('EXM3000')?.getAttribute('aria-label')).toContain('crédits Non disponible');
    expect(carte('EXM3000')?.querySelector('.hors')?.textContent).toContain('Crédits : Non disponible');
    expect(carte('EXM3000')?.querySelector('.credits')).toBeNull();
    expect(totaux()).toEqual(['0 cr.', '3 cr.', 'Moins de 12 crédits : Poly demande de 12 à 15', '1 cours sans crédits publiés']);
  });

  it('reprend les choix gardés, ignore un cours hors grille et compte les crédits par mode', async () => {
    const { carte, totaux, element } = await rendre({ dejaCompletes: ['EXM1000'], aFaireEnEchange: ['EXM3000', 'INCONNU'] });
    expect(carte('EXM1000')?.classList).toContain('complete');
    expect(carte('EXM3000')?.classList).toContain('echange');
    expect(totaux().slice(0, 2)).toEqual(['3 cr.', '3 cr.']);
    expect(texte(element.querySelector('app-suite'))).toContain('1 cours en échange, 3 cr.');
  });
});
