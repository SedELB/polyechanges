import { TestBed } from '@angular/core/testing';
import type { Correspondance, CoursHote } from '@shared/mvp';
import { describe, expect, it } from 'vitest';
import { CORRESPONDANCES, COURS_HOTES } from '../../testing/donnees-exemple';
import { PaireCours } from './paire';

describe('PaireCours', () => {
  function rendre(hote: CoursHote): HTMLElement {
    const fixture = TestBed.createComponent(PaireCours);
    fixture.componentRef.setInput('paire', CORRESPONDANCES.correspondances[0]);
    fixture.componentRef.setInput('titre', 'Cours d’exemple 1');
    fixture.componentRef.setInput('hote', hote);
    fixture.componentRef.setInput('universite', 'Université d’exemple AA');
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('signale une description générale (cours à sujet variable)', () => {
    const element = rendre({ ...COURS_HOTES.cours[0], descriptionGenerale: true });
    expect(element.textContent).toContain('le sujet peut changer d’une session à l’autre');
  });

  it('affiche le niveau publié : « Cycles supérieurs », « Premier cycle », sinon « Non disponible »', () => {
    const niveau = (n: CoursHote['niveau']) =>
      [...rendre({ ...COURS_HOTES.cours[0], niveau: n }).querySelectorAll('dl div')].at(-1)?.querySelector('dd')?.textContent;
    expect(niveau('cycles-superieurs')).toBe('Cycles supérieurs');
    expect(niveau('premier-cycle')).toBe('Premier cycle');
    expect(niveau(null)).toBe('Non disponible');
  });

  it('garde le titre original à côté d’un titre traduit, et se tait sinon', () => {
    const element = rendre({ ...COURS_HOTES.cours[0], titre: 'Réseaux', titreOriginal: '전산망 개론' });
    expect(element.querySelector('.trajet .bout:last-child')?.textContent).toContain('Réseaux');
    expect(element.querySelector('[lang="ko"]')?.textContent).toBe('전산망 개론');
    expect(rendre(COURS_HOTES.cours[0]).textContent).not.toContain('Titre original');
  });

  it('donne la source des heures quand elle n’est pas celle du cours, et se tait sinon', () => {
    const sourceHeures = { url: 'https://exemple.test/guide.pdf', consulteLe: '2000-01-02' };
    const element = rendre({ ...COURS_HOTES.cours[0], sourceHeures });
    const lien = [...element.querySelectorAll('details a')].find((a) => a.textContent?.includes('Source des heures'));
    expect(lien?.getAttribute('href')).toBe(sourceHeures.url);
    expect(rendre(COURS_HOTES.cours[0]).textContent).not.toContain('Source des heures');
  });

  it('prévient quand le cours est au catalogue sans être dans les listes de 2026, et se tait sinon', () => {
    const texte = (paire: Correspondance) => {
      const fixture = TestBed.createComponent(PaireCours);
      fixture.componentRef.setInput('paire', paire);
      fixture.componentRef.setInput('titre', 'Cours d’exemple 1');
      fixture.componentRef.setInput('hote', COURS_HOTES.cours[0]);
      fixture.componentRef.setInput('universite', 'U');
      fixture.detectChanges();
      return (fixture.nativeElement as HTMLElement).querySelector('.haut')?.textContent;
    };
    expect(texte({ ...CORRESPONDANCES.correspondances[0], horsListe: true })).toContain('absent des listes de cours de 2026');
    expect(texte(CORRESPONDANCES.correspondances[0])).not.toContain('2026');
  });

  it('comparé par le titre seulement : ni notions ni %, et « Description non disponible » à la place du lien', () => {
    const fixture = TestBed.createComponent(PaireCours);
    fixture.componentRef.setInput('paire', { ...CORRESPONDANCES.correspondances[1], pourcentage: 0, notionsCouvertes: [], notionsManquantes: [], notions: undefined, titreSeul: true });
    fixture.componentRef.setInput('titre', 'Cours d’exemple 1');
    fixture.componentRef.setInput('hote', COURS_HOTES.cours[1]);
    fixture.componentRef.setInput('universite', 'U');
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.avis')?.textContent).toContain('Équivalence faible');
    expect(element.querySelectorAll('.trajet li')).toHaveLength(2);
    expect(element.querySelector('.trajet')?.textContent).not.toMatch(/notion|%/);
    expect(element.querySelector('.actions')?.textContent).toContain('Description non disponible');
    expect(element.querySelector('.actions a')).toBeNull();
  });

  it('dit si le calcul soutient l’avis, seulement pour une équivalence élevée ou moyenne', () => {
    const surete = (paire: Correspondance) => {
      const fixture = TestBed.createComponent(PaireCours);
      for (const [nom, valeur] of Object.entries({ paire, titre: 'T', hote: COURS_HOTES.cours[0], universite: 'U' })) fixture.componentRef.setInput(nom, valeur);
      fixture.detectChanges();
      return (fixture.nativeElement as HTMLElement).querySelector('app-surete')?.textContent?.trim() ?? null;
    };
    const [elevee, faible] = CORRESPONDANCES.correspondances;
    expect(surete(elevee)).toBe('Les lectures et le calcul sont d’accord.');
    expect(surete({ ...elevee, moinsSur: true })).toContain('Moins sûr');
    expect(surete(faible)).toBeNull();
  });

  it('ne dit rien quand la description est celle du cours', () => {
    const element = rendre(COURS_HOTES.cours[0]);
    expect(element.textContent).not.toContain('Description générale');
  });

  it('donne l’avis de la relecture, ou « Non relu »', () => {
    const fixture = TestBed.createComponent(PaireCours);
    fixture.componentRef.setInput('paire', {
      ...CORRESPONDANCES.correspondances[0],
      relecture: null,
    });
    fixture.componentRef.setInput('titre', 'Cours d’exemple 1');
    fixture.componentRef.setInput('hote', COURS_HOTES.cours[0]);
    fixture.componentRef.setInput('universite', 'U');
    fixture.detectChanges();
    const nonRelue = (fixture.nativeElement as HTMLElement).querySelector('.haut')?.textContent;
    expect(nonRelue).toContain('Non relu');
    const relue = rendre(COURS_HOTES.cours[0]).querySelector('.haut')?.textContent;
    expect(relue).toContain('Équivalence élevée');
    expect(relue).toContain('Raison d’exemple.');
    expect(relue).not.toMatch(/\bIA\b/);
  });
});
