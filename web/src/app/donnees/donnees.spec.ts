import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { abrege, COHORTES, CORRESPONDANCES, COURS_HOTES, GRILLE, PROGRAMMES, UNIVERSITES } from '../../testing/donnees-exemple';
import { DonneesService } from './donnees';

describe('DonneesService', () => {
  let service: DonneesService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(DonneesService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  /** Répond à la requête attendue (adresse relative au base href) et attend le résultat. */
  async function servir<T>(promesse: Promise<T>, url: string, corps: object): Promise<T> {
    http.expectOne(url).flush(corps);
    return promesse;
  }

  async function absent<T>(promesse: Promise<T>, url: string): Promise<T> {
    http.expectOne(url).flush('', { status: 404, statusText: 'Not Found' });
    return promesse;
  }

  it('lit chaque fichier à son chemin', async () => {
    expect(await servir(service.programmes(), 'data/programmes.json', PROGRAMMES)).toEqual({ etat: 'ok', donnees: PROGRAMMES });
    expect(await servir(service.cohortes('EXA'), 'data/cohortes/EXA.json', COHORTES)).toEqual({ etat: 'ok', donnees: COHORTES });
    expect(await servir(service.grille('EXA', 'A2000-H2001', 'exemple'), 'data/grilles/EXA/A2000-H2001/exemple.json', GRILLE)).toEqual({
      etat: 'ok',
      donnees: GRILLE,
    });
    expect(await servir(service.universites(), 'data/universites.json', UNIVERSITES)).toEqual({ etat: 'ok', donnees: UNIVERSITES });
    expect(await servir(service.toutesCorrespondances('exemple-aa'), 'data/correspondances/exemple-aa.json', abrege(CORRESPONDANCES))).toEqual({
      etat: 'ok',
      donnees: CORRESPONDANCES.correspondances,
    });
    expect(await servir(service.coursHotes('exemple-aa'), 'data/cours-hotes/exemple-aa.json', COURS_HOTES)).toEqual({
      etat: 'ok',
      donnees: COURS_HOTES,
    });
  });

  it('signale un fichier absent sans planter', async () => {
    expect(await absent(service.programmes(), 'data/programmes.json')).toEqual({ etat: 'absent' });
    expect(await absent(service.universite('exemple-aa'), 'data/universites.json')).toEqual({ etat: 'absent' });
    expect(await absent(service.correspondances('exemple-aa', ['EXM1000']), 'data/correspondances/exemple-aa.json')).toEqual({
      etat: 'absent',
    });
  });

  it('traite un identifiant invalide (choix enregistré abîmé) comme un fichier absent, sans rien demander', async () => {
    expect(await service.coursHotes('"exemple-aa"')).toEqual({ etat: 'absent' });
    expect(await service.toutesCorrespondances('../exemple-aa')).toEqual({ etat: 'absent' });
    expect(await service.grille('EXA', '', 'exemple')).toEqual({ etat: 'absent' });
    http.expectNone(() => true);
  });

  it('signale un fichier illisible comme une erreur', async () => {
    const promesse = service.programmes();
    http.expectOne('data/programmes.json').flush('', { status: 500, statusText: 'Erreur' });
    const resultat = await promesse;
    expect(resultat.etat).toBe('erreur');
  });

  it('filtre les universités d’un pays', async () => {
    const r = await servir(service.universitesDuPays('AA'), 'data/universites.json', UNIVERSITES);
    expect(r).toEqual({ etat: 'ok', donnees: [UNIVERSITES[0]] });
  });

  it('trouve la fiche d’une université, ou la dit absente', async () => {
    expect(await servir(service.universite('exemple-bb'), 'data/universites.json', UNIVERSITES)).toEqual({
      etat: 'ok',
      donnees: UNIVERSITES[1],
    });
    // Le fichier déjà lu n'est pas demandé une deuxième fois.
    expect(await service.universite('inconnue')).toEqual({ etat: 'absent' });
  });

  it('sépare les correspondances des sigles choisis selon l’avis', async () => {
    const r = await servir(service.correspondances('exemple-aa', ['EXM1000']), 'data/correspondances/exemple-aa.json', abrege(CORRESPONDANCES));
    expect(r.etat).toBe('ok');
    if (r.etat !== 'ok') return;
    expect(r.donnees.equivalentes.map((c) => c.coursHote)).toEqual(['h1']);
    expect(r.donnees.aPart.map((c) => c.coursHote)).toEqual(['h2']);
  });

  it('recommande des cours de la grille ni choisis ni déjà complétés', async () => {
    const r = await servir(
      service.recommandations('exemple-aa', GRILLE, { dejaCompletes: ['EXM1000'], aFaireEnEchange: ['EXM2000'] }),
      'data/correspondances/exemple-aa.json',
      abrege(CORRESPONDANCES),
    );
    expect(r).toEqual({ etat: 'ok', donnees: [CORRESPONDANCES.correspondances[4]] });
  });
});
