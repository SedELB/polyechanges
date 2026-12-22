import { TestBed } from '@angular/core/testing';
import type { CoursHote } from '@shared/mvp';
import { describe, expect, it } from 'vitest';
import { CORRESPONDANCES, COURS_HOTES } from '../../testing/donnees-exemple';
import { PaireCours } from './paire';

describe('PaireCours', () => {
  function rendre(hote: CoursHote): HTMLElement {
    const fixture = TestBed.createComponent(PaireCours);
    fixture.componentRef.setInput('paire', CORRESPONDANCES.correspondances[0]);
    fixture.componentRef.setInput('hote', hote);
    fixture.componentRef.setInput('universite', 'Université d’exemple AA');
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('signale une description générale (cours à sujet variable)', () => {
    const element = rendre({ ...COURS_HOTES.cours[0], descriptionGenerale: true });
    expect(element.textContent).toContain('Description générale du cours : le sujet de cette session peut différer');
  });

  it('affiche le niveau publié : « Cycles supérieurs », « Premier cycle », rien s’il est inconnu', () => {
    const niveau = (n: CoursHote['niveau']) => rendre({ ...COURS_HOTES.cours[0], niveau: n }).querySelector('.niveau')?.textContent ?? null;
    expect(niveau('cycles-superieurs')).toBe('Cycles supérieurs');
    expect(niveau('premier-cycle')).toBe('Premier cycle');
    expect(niveau(null)).toBeNull();
  });

  it('ne dit rien quand la description est celle du cours', () => {
    const element = rendre(COURS_HOTES.cours[0]);
    expect(element.textContent).not.toContain('Description générale');
  });

  it('donne l’avis de la relecture, ou « Non relu »', () => {
    expect(rendre(COURS_HOTES.cours[0]).querySelector('.relecture')?.textContent?.trim()).toBe('Non relu');
    const fixture = TestBed.createComponent(PaireCours);
    fixture.componentRef.setInput('paire', {
      ...CORRESPONDANCES.correspondances[0],
      relecture: { jugement: 'moyenne', raison: 'Raison d’exemple.', relueLe: '2000-01-01' },
    });
    fixture.componentRef.setInput('hote', COURS_HOTES.cours[0]);
    fixture.componentRef.setInput('universite', 'U');
    fixture.detectChanges();
    const texte = (fixture.nativeElement as HTMLElement).querySelector('.relecture')?.textContent;
    expect(texte).toContain('Relu par une IA : équivalence moyenne');
    expect(texte).toContain('Raison d’exemple.');
  });
});
