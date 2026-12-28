import { describe, expect, it } from 'vitest';
import { type Base, ajouterUniversite, creerBase, finir } from '../corpus/construire.js';
import { complet, Contenus, type Socle } from '../corpus/assembler.js';
import { enCatalogue, estUnCours } from './catalogue.js';
import { fichierOffre, type FichierOffre } from './modele.js';
import { versCoursLibres } from './publier.js';
import snu from './universites/snu-kr.js';
import sutd from './universites/singapore-university-of-technology-and-design-sg.js';

const LE = '2026-12-25T00:00:00.000Z';
const PAGE = 'https://exemple.test/catalogue.pdf#page=12';
const base = (...codes: Partial<Socle>[]): Base => {
  const db = creerBase(':memory:');
  const socles = codes.map((c): Socle => ({
    universite: 'snu-kr', cle: c.code!, code: c.code!, codeAncien: null, titreOriginal: '광학', titreEn: 'Optics', faculte: 'College of Natural Sciences', departement: 'Dept. of Physics', departementOriginal: null,
    niveau: 'premier-cycle', type: null, credits: 3, heuresCours: 3, heuresLabo: 0, offres: [], source: PAGE, consulteLe: LE, planEnFichier: false, ...c,
  }));
  ajouterUniversite(db, 'snu-kr', socles.map((s) => complet(s, new Contenus([]))));
  finir(db);
  return db;
};

describe('le catalogue d’une université qui ne dit pas quels cours sont ouverts aux échanges', () => {
  it('donne chaque cours avec la page qui le décrit, sans session ni langue', () => {
    const { cours, consulteLe } = enCatalogue(base({ code: 'PH.1' }, { code: 'PH.2', niveau: 'cycles-superieurs', titreEn: null }), 'snu-kr');
    expect(cours).toEqual([
      { id: 'PH.1', titre: 'Optics', titreOriginal: '광학', departement: 'Dept. of Physics', niveau: 'premier-cycle', deuxCycles: false, type: null, credits: 3, heures: [3, 0], sessions: [], anglais: false, lien: PAGE },
      { id: 'PH.2', titre: '광학', titreOriginal: '광학', departement: 'Dept. of Physics', niveau: 'cycles-superieurs', deuxCycles: false, type: null, credits: 3, heures: [3, 0], sessions: [], anglais: false, lien: PAGE },
    ]);
    expect(consulteLe).toBe(LE);
  });

  const offre = (change: Partial<FichierOffre> = {}): FichierOffre => ({
    universite: 'snu-kr',
    source: { url: 'https://exemple.test/', consulteLe: LE },
    regle: { url: 'https://exemple.test/echange', consulteLe: LE, texte: 'Other unrestricted courses.' },
    catalogue: { annees: '2024' },
    sessions: [],
    cours: enCatalogue(base({ code: 'PH.1' }), 'snu-kr').cours,
    ...change,
  });

  it('se publie avec ses années, l’endroit où vérifier et la page de chaque cours', () => {
    const publie = versCoursLibres(fichierOffre.parse(offre()), [], null);
    expect(publie).toEqual({
      universite: 'snu-kr',
      source: { url: 'https://exemple.test/', consulteLe: LE },
      catalogue: { annees: '2024', verifier: 'https://exemple.test/echange' },
      sessions: [],
      departements: [{ nom: 'Dept. of Physics', cours: [{ id: 'PH.1', titre: 'Optics', credits: 3, heures: [3, 0], saisons: [], lien: PAGE }] }],
    });
    // Une liste officielle pour les échanges passe avant la page de la règle.
    expect(versCoursLibres(offre({ catalogue: { verifier: 'https://exemple.test/liste' } }), [], null).catalogue).toEqual({ verifier: 'https://exemple.test/liste' });
    expect(versCoursLibres(offre({ regle: undefined }), [], null).catalogue).toEqual({ annees: '2024' });
  });

  it('refuse une liste sans session qui ne se dit pas catalogue, et un catalogue qui annonce une session', () => {
    expect(() => fichierOffre.parse(offre({ catalogue: undefined }))).toThrow('session');
    expect(() => fichierOffre.parse(offre({ sessions: ['2026-3'] }))).toThrow('session');
    expect(() => fichierOffre.parse(offre({ cours: [{ ...offre().cours[0]!, sessions: ['2026-3'] }] }))).toThrow('session');
  });

  const cours = (titre: string, autres = {}) => ({ ...offre().cours[0]!, titre, ...autres });
  it.each([
    ['Optics', true], ['Civil Engineering Project Planning', true], ['Seminar in Geography', true], ['Military History', true], ['Software Project Management', true], ['Micro-Nano Projects Laboratory', true],
    ['Dissertation Research', false], ['Internship Abroad I', false], ['Reading and Research', false], ['R.O.T.C. 1', false], ['Industrial Training', false], ['I Stage Project (M. Tech.)', false],
    ['Dual Degree Project II', false], ['Internal BTP – I', false], ['Project (Optional)', false], ['PROJECT', false], ['Qualifying Examination', false], ['Teaching Practice I', false], ['Neurosurgery and Clerkship', false],
  ])('%s : un cours à suivre ? %s', (titre, attendu) => {
    expect(estUnCours(cours(titre))).toBe(attendu);
  });
  it('un cours sans crédit n’en est pas un ; des crédits non publiés ne le ferment pas', () => {
    expect([0, null, 3].map((credits) => estUnCours(cours('Optics', { credits })))).toEqual([false, true, true]);
  });

  it('SNU et SUTD : les unités que leur page d’échange ferme ne sont pas proposées', () => {
    expect(['Medicine', 'Preliminary Medicine', 'Dentistry', 'Dental Science', 'Business Administration', 'Executive MBA'].map((departement) => snu.ouvert(cours('Optics', { departement })))).toEqual(Array(6).fill(false));
    expect(['Physics', 'Veterinary Medicine', 'Law'].map((departement) => snu.ouvert(cours('Optics', { departement })))).toEqual([true, true, true]);
    expect(['20.101', '50.001'].map((id) => sutd.ouvert(cours('Optics', { id })))).toEqual([false, true]);
  });
});
