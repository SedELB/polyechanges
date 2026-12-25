import { describe, expect, it, vi } from 'vitest';
import { monter, texte } from '../../testing/monter';
import { EtapeBilan } from './bilan';

describe('EtapeBilan', () => {
  it('dit ce qui manque, dans l’ordre du parcours', async () => {
    const { element } = await monter(EtapeBilan, { aFaireEnEchange: ['EXM1000'] });
    expect(texte(element.querySelector('.vide'))).toContain('Il manque l’université où tu veux aller.');
    expect(element.querySelector('.vide a')?.getAttribute('href')).toContain('/universite');
  });

  it('ne compte que les cours retenus ; les autres sont à part', async () => {
    const { element } = await monter(EtapeBilan, {
      aFaireEnEchange: ['EXM1000', 'EXM2000'],
      universite: 'exemple-aa',
      retenus: { EXM1000: 'h1' },
    });
    expect([...element.querySelectorAll('.totaux dd')].map(texte)).toEqual(['1', '3 cr.']);
    const ligne = texte(element.querySelector('.lignes li'));
    expect(ligne).toContain('EXM1000');
    expect(ligne).toContain('Équivalence élevée');
    expect(ligne).toContain('H1');
    expect([...element.querySelectorAll('.sans li strong')].map(texte)).toEqual(['EXM2000']);
    expect(texte(element.querySelector('.principale'))).toContain('Pas encore retenus');
    expect(texte(element.querySelector('.cote'))).toContain('3 crédits, moins que demandé');
    expect(texte(element.querySelector('.cote'))).toContain('Poly a le dernier mot');
    expect(element.textContent).not.toMatch(/\bIA\b/);
    expect([...element.querySelectorAll('app-suite button')].map(texte)).toEqual(['Imprimer', 'Enregistrer et quitter']);
    expect(element.querySelector('app-suite a.principal')?.getAttribute('href')).toContain('/dossier');
  });

  it('signale un cours d’accueil retenu pour deux cours de Poly', async () => {
    const { element } = await monter(EtapeBilan, {
      aFaireEnEchange: ['EXM1000', 'EXM3000'],
      universite: 'exemple-aa',
      retenus: { EXM1000: 'h1', EXM3000: 'h1' },
    });
    expect(texte(element.querySelector('.alerte.avec-icone'))).toContain('H1 est retenu pour EXM1000 et EXM3000');
  });

  it('rappelle qu’un cours retenu est seulement au catalogue', async () => {
    const { element } = await monter(EtapeBilan, {
      aFaireEnEchange: ['EXM1000', 'EXM3000'],
      universite: 'exemple-aa',
      retenus: { EXM1000: 'h1', EXM3000: 'h1' },
    });
    const [donne, catalogue] = [...element.querySelectorAll('.lignes li')].map(texte);
    expect(donne).not.toContain('absent des listes');
    expect(catalogue).toContain('absent des listes de cours de 2026');
  });

  it('copie le plan en texte, avec les liens, sans les cours pas encore retenus', async () => {
    const ecrire = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText: ecrire } });
    const { bouton, cliquer } = await monter(EtapeBilan, {
      aFaireEnEchange: ['EXM1000', 'EXM2000'],
      universite: 'exemple-aa',
      retenus: { EXM1000: 'h1' },
    });
    await cliquer(bouton('Copier mon plan'));
    vi.unstubAllGlobals();
    const copie = ecrire.mock.calls[0][0] as string;
    expect(copie).toMatch(/EXM1000 .* -> H1 /);
    expect(copie).toMatch(/\n {2}https:/);
    expect(copie).not.toContain('EXM2000');
    expect(copie).not.toMatch(/\bIA\b/);
  });

  it('n’offre pas d’imprimer un bilan sans cours retenu', async () => {
    const { element } = await monter(EtapeBilan, { aFaireEnEchange: ['EXM1000'], universite: 'exemple-aa' });
    expect(texte(element.querySelector('#sans'))).toBe('Aucun cours retenu pour l’instant');
    expect(element.querySelector('app-suite')).toBeNull();
  });
});
