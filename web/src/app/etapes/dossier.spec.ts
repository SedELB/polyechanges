import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FICHIERS_EXEMPLE } from '../../testing/servir';
import { monter, texte } from '../../testing/monter';
import { decoder } from '../demande/partage';
import { ParcoursService } from '../parcours/parcours';
import { EtapeDossier } from './dossier';

const PLAN = { aFaireEnEchange: ['EXM1000', 'EXM2000'], universite: 'exemple-aa', retenus: { EXM1000: 'h1' } };

describe('EtapeDossier', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date('2027-01-05T12:00:00'), toFake: ['Date'] }));
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const ecrire = (element: HTMLElement, id: string, valeur: string) => {
    const champ = element.querySelector<HTMLInputElement>(`#${id}`)!;
    champ.value = valeur;
    champ.dispatchEvent(new Event('input'));
    champ.dispatchEvent(new Event('change'));
    champ.dispatchEvent(new Event('blur'));
  };
  const lignes = (element: HTMLElement) => [...element.querySelectorAll('.liste li')].map(texte);

  it('mène au premier choix qui manque', async () => {
    const { element } = await monter(EtapeDossier, { aFaireEnEchange: ['EXM1000'], universite: 'exemple-aa' });
    expect(element.querySelector('.vide a')?.getAttribute('href')).toContain('/correspondance');
    expect(element.querySelector('app-suite')).toBeNull();
  });

  it('liste les pièces, la date limite, et ce qui reste à faire', async () => {
    const { element } = await monter(EtapeDossier, PLAN);
    expect(texte(element.querySelector('.intro'))).toContain('Dépôt du 4 au 18 janvier 2027');
    expect(lignes(element)[0]).toContain('Contrat d’études');
    expect(lignes(element)[0]).toContain('À compléter');
    expect(lignes(element)[1]).toContain('Prêt');
    expect(lignes(element).some((l) => l.includes('Projet intégrateur'))).toBe(false);
    expect(texte(element.querySelector('app-suite'))).toContain('1 pièce prête sur 7');
    expect(texte(element.querySelector('.avis'))).toContain('EXM2000 : pas encore de cours là-bas');
  });

  it('après la dernière date de dépôt publiée, le dit au lieu d’en inventer une', async () => {
    vi.setSystemTime(new Date('2027-06-01T12:00:00'));
    const { element } = await monter(EtapeDossier, PLAN);
    expect(texte(element.querySelector('.intro'))).toContain('Le dépôt pour ce trimestre est terminé.');
  });

  it('ne montre aucune erreur avant qu’on quitte un champ, puis les montre toutes au téléchargement', async () => {
    const { element, cliquer, bouton } = await monter(EtapeDossier, PLAN);
    expect(element.querySelectorAll('.champ .erreur')).toHaveLength(0);
    await cliquer(bouton('Télécharger le contrat'));
    const erreurs = [...element.querySelectorAll('.champ .erreur')];
    expect(erreurs.map(texte)[0]).toBe('Écris ton nom.');
    expect(erreurs).toHaveLength(4);
    const nom = element.querySelector('#c-nom')!;
    expect(nom.getAttribute('aria-invalid')).toBe('true');
    expect(nom.getAttribute('aria-describedby')).toBe(erreurs[0].id);
  });

  it('écrit les réponses dans l’aperçu, les garde, puis télécharge le vrai formulaire', async () => {
    const { element, attendre, cliquer, bouton } = await monter(EtapeDossier, {
      ...PLAN,
      fichiers: { ...FICHIERS_EXEMPLE, 'documents/contrat-etudes-hors-quebec.pdf': await vierge() },
    });
    ecrire(element, 'c-nom', 'Tremblay');
    ecrire(element, 'c-prenom', 'Camille');
    ecrire(element, 'c-matricule', '1234567');
    ecrire(element, 'c-courriel', 'camille@exemple.ca');
    ecrire(element, 'c-unites-0', '6');
    await attendre();
    const apercu = [...element.querySelectorAll('app-apercu-contrat text')].map(texte);
    expect(apercu).toEqual(expect.arrayContaining(['Tremblay', 'Camille', '1234567', 'H1', 'EXM1000', '6']));
    expect(lignes(element)[0]).toContain('Prêt');
    expect(TestBed.inject(ParcoursService).demande()).toMatchObject({ nom: 'Tremblay', credits: { 'exemple-aa/h1': '6' } });

    const fichiers = telechargements();
    await cliquer(bouton('Télécharger le contrat'));
    await vi.waitFor(async () => {
      await attendre();
      expect(fichiers).toEqual([['contrat-etudes-exemple-aa-automne-2027.pdf', 'application/pdf']]);
    });
  });

  it('montre le tableau des descriptifs, et le télécharge quand il est ouvert', async () => {
    const { element, attendre, cliquer, bouton } = await monter(EtapeDossier, { ...PLAN, adresse: 'piece=tableau' });
    expect(texte(element.querySelector('tbody tr'))).toContain('H1');
    expect(texte(element.querySelector('tbody tr'))).toContain('Non disponible');
    const fichiers = telechargements();
    await cliquer(bouton('Télécharger le tableau'));
    await vi.waitFor(async () => {
      await attendre();
      expect(fichiers.map((f) => f[0])).toEqual(['tableau-descriptif-exemple-aa-automne-2027.pdf']);
    });
  });

  it('coche une pièce à joindre, et donne la règle de Poly avec sa source', async () => {
    const { element, attendre } = await monter(EtapeDossier, { ...PLAN, adresse: 'piece=photo' });
    expect(element.querySelector('.regles a')?.getAttribute('href')).toMatch(/^https:\/\/(www|etudiant)\.polymtl\.ca\//);
    element.querySelector<HTMLInputElement>('.case input')!.click();
    await attendre();
    expect(TestBed.inject(ParcoursService).demande().pretes).toEqual(['photo']);
    expect(texte(element.querySelector('app-suite'))).toContain('2 pièces prêtes sur 7');
  });

  it('copie un lien du plan sans les coordonnées', async () => {
    const copier = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText: copier } });
    const { element, cliquer, bouton } = await monter(EtapeDossier, PLAN);
    ecrire(element, 'c-nom', 'Tremblay');
    await cliquer(bouton('Copier le lien'));
    const lien = copier.mock.calls[0][0] as string;
    const plan = decoder(lien.split('#/partage?plan=')[1]);
    expect(plan).toMatchObject({ universite: 'exemple-aa', retenus: { EXM1000: 'h1' } });
    expect(JSON.stringify(plan)).not.toContain('Tremblay');
  });

  /** Garde ce que le site fait télécharger : nom et type. */
  function telechargements(): string[][] {
    const pris: string[][] = [];
    let type = '';
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: (b: Blob) => ((type = b.type), 'blob:x'), revokeObjectURL: () => undefined }));
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      pris.push([this.download, type]);
    });
    return pris;
  }

  async function vierge(): Promise<ArrayBuffer> {
    const { PDFDocument } = await import('pdf-lib');
    const pdf = await PDFDocument.create();
    pdf.addPage([612, 792]);
    return new Uint8Array(await pdf.save()).buffer;
  }
});
