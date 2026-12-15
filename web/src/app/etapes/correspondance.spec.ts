import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { CORRESPONDANCES, COURS_HOTES, GRILLE, UNIVERSITES } from '../../testing/donnees-exemple';
import { stabiliser } from '../../testing/stabiliser';
import { CLE_CHOIX, CLE_PROFIL, CLE_UNIVERSITE } from '../parcours/parcours';
import { EtapeCorrespondance } from './correspondance';

describe('EtapeCorrespondance', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
  });

  async function rendre(aFaireEnEchange: string[]) {
    localStorage.setItem(CLE_PROFIL, JSON.stringify({ programme: 'EXA', cohorte: 'A2000-H2001', concentration: 'exemple' }));
    localStorage.setItem(CLE_CHOIX, JSON.stringify({ 'EXA/A2000-H2001/exemple': { dejaCompletes: [], aFaireEnEchange } }));
    localStorage.setItem(CLE_UNIVERSITE, 'exemple-aa');
    const fixture = TestBed.createComponent(EtapeCorrespondance);
    fixture.detectChanges();
    http.expectOne('data/grilles/EXA/A2000-H2001/exemple.json').flush(GRILLE);
    http.expectOne('data/universites.json').flush(UNIVERSITES);
    http.expectOne('data/cours-hotes/exemple-aa.json').flush(COURS_HOTES);
    http.expectOne('data/correspondances/exemple-aa.json').flush(CORRESPONDANCES);
    await stabiliser(fixture);
    const element = fixture.nativeElement as HTMLElement;
    /** Pour chaque section (h2), les « sigle : codes hôtes (%) » de ses groupes. */
    const sections = () =>
      [...element.querySelectorAll('h2')].map((h2) => {
        const groupes: string[] = [];
        let n = h2.nextElementSibling;
        while (n && n.tagName !== 'H2') {
          if (n.classList.contains('groupe')) {
            const sigle = n.querySelector('h3')?.firstChild?.textContent?.trim();
            const paires = [...n.querySelectorAll('app-paire')].map(
              (p) => `${p.querySelector('.cours strong')?.textContent} ${p.querySelector('.pourcentage')?.firstChild?.textContent?.trim()}`,
            );
            groupes.push(`${sigle} : ${paires.join(', ')}`);
          }
          n = n.nextElementSibling;
        }
        return [h2.textContent?.trim(), groupes];
      });
    return { element, sections };
  }

  it('demande une université si aucune n’est choisie', async () => {
    localStorage.setItem(CLE_PROFIL, JSON.stringify({ programme: 'EXA', cohorte: 'A2000-H2001', concentration: 'exemple' }));
    const fixture = TestBed.createComponent(EtapeCorrespondance);
    fixture.detectChanges();
    http.expectOne('data/grilles/EXA/A2000-H2001/exemple.json').flush(GRILLE);
    await stabiliser(fixture);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Choisis d’abord une université');
  });

  it('sépare plus de 50 %, de 25 à 50 % (triées) et recommande les cours ni cochés ni complétés', async () => {
    const { element, sections } = await rendre(['EXM1000', 'EXM2000']);
    expect(sections()).toEqual([
      ['Plus de 50 %', ['EXM1000 : H1 75 %', 'EXM2000 : H2 100 %']],
      ['Entre 25 % et 50 %', ['EXM1000 : H2 50 %', 'EXM2000 : H1 25 %']],
      ['Recommandations', ['EXM3000 : H1 67 %']],
    ]);
    expect(element.textContent).toContain('Université : Université d’exemple AA');
    expect(element.textContent).toContain('jamais une équivalence officielle');
  });

  it('donne la justification : notions, crédits et heures, description', async () => {
    const { element } = await rendre(['EXM1000']);
    const paire = element.querySelector('app-paire');
    expect(paire?.textContent).toContain('Notions couvertes (3 sur 4) : Notion d’exemple 0 ; Notion d’exemple 1 ; Notion d’exemple 2');
    expect(paire?.textContent).toContain('Notions manquantes : Notion d’exemple 3');
    expect(paire?.textContent).toContain('Crédits : Poly : 3 · Université d’exemple AA : Non disponible');
    expect(paire?.textContent).toContain('Description non disponible');
  });

  it('résume les cours de l’université non comparés, avec la liste repliée', async () => {
    const { element } = await rendre(['EXM1000']);
    const details = element.querySelector('details.non-comparees');
    expect(details?.hasAttribute('open')).toBe(false);
    expect(details?.querySelector('summary')?.textContent?.trim()).toBe(
      '2 cours de Université d’exemple AA non comparés : description non disponible',
    );
    expect(details?.querySelector('.raison')?.textContent).toBe('Description non disponible (2)');
    expect([...(details?.querySelectorAll('li') ?? [])].map((li) => li.textContent?.trim())).toEqual([
      'H1 Cours hôte d’exemple 1',
      'H2 Cours hôte d’exemple 2',
    ]);
  });

  it('dit qu’aucun cours n’est à faire en échange', async () => {
    const { element } = await rendre([]);
    expect(element.textContent).toContain('Aucun cours « À faire en échange »');
  });
});
