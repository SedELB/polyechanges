import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';
import { abrege, CORRESPONDANCES, COURS_HOTES } from '../../testing/donnees-exemple';
import { FICHIERS_LOURDS } from '../../testing/servir';
import { monter, texte } from '../../testing/monter';
import { MessagesService } from '../commun/messages';
import { DossiersService } from '../demande/dossiers';
import { FichiersService } from '../demande/fichiers';
import { decoder } from '../demande/partage';
import { LecteurFichiers } from '../demande/verifier/lecteur';
import type { Lu } from '../demande/verifier/lu';
import { ParcoursService } from '../parcours/parcours';
import { DELAI_SUITE, EtapeDossier } from './dossier';

const PLAN = { aFaireEnEchange: ['EXM1000', 'EXM2000'], universite: 'exemple-aa', retenus: { EXM1000: 'h1' }, fichiers: FICHIERS_LOURDS };
/** Le même, avec un 2e choix. Les sigles d'accueil sont assez longs pour être cherchés dans le contrat signé. */
const HOTES = { ...COURS_HOTES, cours: COURS_HOTES.cours.map((c) => ({ ...c, code: `HOTE10${c.id.slice(1)}` })) };
const DEUX_CHOIX = {
  ...PLAN,
  aFaireEnEchange: ['EXM1000'],
  ailleurs: { 'exemple-bb': { EXM1000: 'h2' } },
  fichiers: {
    ...FICHIERS_LOURDS,
    'data/cours-hotes/exemple-aa.json': HOTES,
    'data/cours-hotes/exemple-bb.json': { ...HOTES, universite: 'exemple-bb' },
    'data/correspondances/exemple-bb.json': abrege({ ...CORRESPONDANCES, universite: 'exemple-bb' }),
  },
};

/** Un document inventé par pièce, au nom de l'étudiant de l'exemple. */
const bulletin = (trimestre: string) =>
  `TREMBLAY, Camille   POLYTECHNIQUE   1234567\nBULLETIN CUMULATIF\nTRIMESTRE ${trimestre}\nINF1005C Programmation   3   A   4,00   OB   3,10\nINF2010 Structures de données   3   B   3,00   OB   3,10\nCRÉDITS ACQUIS: 6 SUR 6   MOYENNE: 3,50`;
const ECRITS: Record<string, string> = {
  releve: bulletin("D'AUTOMNE 2026"),
  cv: 'Camille Tremblay\nFormation\nGénie logiciel\nExpérience\nStage, été 2026',
  lettre: `Madame, Monsieur,\n${'Je souhaite étudier à l’Université d’exemple AA pour vos cours de génie. '.repeat(9)}\nVeuillez agréer mes salutations.\nCamille Tremblay`,
  langue: 'TOEFL iBT Test Taker Score Report\nName: Tremblay, Camille\nTest Date: June 12, 2026\nTotal Score 95',
};

describe('EtapeDossier', () => {
  /** Ce que le lecteur rend : dessiner un PDF demande un vrai navigateur. */
  let lire: (id: string) => Lu;
  let lecture: MockInstance<LecteurFichiers['lire']>;
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-01-05T12:00:00'), toFake: ['Date'] });
    lire = () => ({ genre: 'illisible' });
    lecture = vi.spyOn(LecteurFichiers.prototype, 'lire').mockImplementation(async (id) => lire(id));
  });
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

  it('sous 12 crédits, dit combien il en manque et mène aux cours', async () => {
    const { element } = await monter(EtapeDossier, { ...PLAN, fichiers: undefined });
    expect(texte(element.querySelector('.vide h2'))).toBe('Il manque 9 crédits pour Université d’exemple AA');
    expect(texte(element.querySelector('.vide'))).toContain('Tu en as 3 : Poly en demande au moins 12.');
    expect(texte(element.querySelector('.vide a'))).toBe('Ajouter un cours');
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
    expect(texte(element.querySelector('app-suite'))).toContain('1 sur 7 prête');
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
      fichiers: { ...FICHIERS_LOURDS, 'documents/contrat-etudes-hors-quebec.pdf': await vierge() },
    });
    ecrire(element, 'c-nom', 'Tremblay');
    ecrire(element, 'c-prenom', 'Camille');
    ecrire(element, 'c-matricule', '1234567');
    ecrire(element, 'c-courriel', 'camille@exemple.ca');
    ecrire(element, 'c-unites-0', '6');
    await attendre();
    const apercu = [...element.querySelectorAll('app-apercu-contrat text')].map(texte);
    expect(apercu).toEqual(expect.arrayContaining(['Tremblay', 'Camille', '1234567', 'H1', 'EXM1000', '6']));
    expect(lignes(element)[0]).toContain('À signer');
    expect(TestBed.inject(ParcoursService).demande()).toMatchObject({ nom: 'Tremblay', credits: { 'exemple-aa/h1': '6' } });

    const fichiers = telechargements();
    await cliquer(bouton('Télécharger le contrat'));
    await vi.waitFor(async () => {
      await attendre();
      expect(fichiers).toEqual([['contrat-etudes-exemple-aa-automne-2027.pdf', 'application/pdf']]);
    }, 10_000);
    // Le premier à charger la vraie bibliothèque PDF : plus de 5 s quand l'ordinateur est occupé.
  }, 20_000);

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

  it('retire la preuve de langue quand tous les cours retenus sont donnés en français, sans rien demander', async () => {
    const enFrancais = { ...COURS_HOTES, cours: COURS_HOTES.cours.map((c) => ({ ...c, langues: ['fr'] })) };
    const { element } = await monter(EtapeDossier, { ...PLAN, adresse: 'piece=langue', fichiers: { ...FICHIERS_LOURDS, 'data/cours-hotes/exemple-aa.json': enFrancais } });
    expect(lignes(element).some((l) => l.includes('Preuve de langue'))).toBe(false);
    expect(texte(element.querySelector('app-suite'))).toContain('1 sur 6 prête');
    expect(texte(element.querySelector('h2'))).not.toContain('Preuve de langue');
  });

  it('garde la preuve de langue sinon : Poly la demande, même quand l’université n’en dit rien', async () => {
    const { element } = await monter(EtapeDossier, { ...PLAN, adresse: 'piece=langue' });
    expect(element.querySelector('.regles a')?.getAttribute('href')).toMatch(/^https:\/\/(www|etudiant)\.polymtl\.ca\//);
    expect(element.querySelector('app-depot-fichier')).not.toBeNull();
    expect(element.querySelector('input[type=checkbox]')).toBeNull();
  });

  const mettre = (element: HTMLElement, fichier: File, rang = 0) => {
    const champ = element.querySelectorAll<HTMLInputElement>('app-depot-fichier input[type=file]')[rang];
    Object.defineProperty(champ, 'files', { value: [fichier], configurable: true });
    champ.dispatchEvent(new Event('change'));
  };
  const pdf = (nom: string) => new File(['%PDF-1.7'], nom, { type: 'application/pdf' });

  it('refuse un mauvais format, et dit lequel prendre', async () => {
    const { element, attendre } = await monter(EtapeDossier, { ...PLAN, adresse: 'piece=photo' });
    mettre(element, new File(['x'], 'moi.heic'));
    await attendre();
    expect(texte(element.querySelector('app-depot-fichier .erreur'))).toBe('Ce format ne va pas : choisis un fichier JPG ou PNG.');
    expect(TestBed.inject(FichiersService).tous()).toEqual({});
  });

  it('un relevé sans le dernier trimestre reste à vérifier, jusqu’à ce que l’étudiant le confirme', async () => {
    lire = () => ({ genre: 'texte', texte: bulletin("D'HIVER 2026") });
    const { element, attendre } = await monter(EtapeDossier, { ...PLAN, adresse: 'piece=releve' });
    mettre(element, pdf('releve.pdf'));
    await vi.waitFor(async () => {
      await attendre();
      expect(texte(element.querySelector('.controles'))).toContain('L’automne 2026 n’y est pas : il s’arrête à l’hiver 2026.');
    });
    expect(lignes(element)[3]).toContain('À vérifier');
    element.querySelector<HTMLInputElement>('app-depot-fichier .coche input')!.click();
    await attendre();
    expect(lignes(element)[3]).toContain('Gardé par toi');
    const { retirer } = { retirer: [...element.querySelectorAll('button')].find((b) => texte(b).startsWith('Retirer'))! };
    retirer.click();
    await attendre();
    expect(lignes(element)[3]).toContain('À ajouter');
  });

  it('un CV à la place du relevé est refusé, et le relevé d’avant reste si le format ne va pas', async () => {
    lire = () => ({ genre: 'texte', texte: ECRITS['cv'] });
    const { element, attendre } = await monter(EtapeDossier, { ...PLAN, adresse: 'piece=releve' });
    mettre(element, pdf('cv.pdf'));
    await vi.waitFor(async () => {
      await attendre();
      expect(texte(element.querySelector('.controles'))).toBe('C’est un CV, pas un relevé de notes.');
    });
    expect(lignes(element)[3]).toContain('À vérifier');
    mettre(element, new File(['x'], 'cv.docx'));
    await attendre();
    expect(texte(element.querySelector('app-depot-fichier .erreur'))).toContain('Ton fichier d’avant est resté.');
  });

  it('montre où en est la lecture du fichier, sans jamais reculer', async () => {
    let finir!: (lu: Lu) => void;
    let suivi!: (part: number, quoi: string) => void;
    lecture.mockImplementation((_id, _fichier, s) => ((suivi = s!), new Promise((fini) => (finir = fini))));
    const { element, attendre } = await monter(EtapeDossier, { ...PLAN, adresse: 'piece=releve' });
    mettre(element, pdf('releve.pdf'));
    await attendre();
    const barre = () => element.querySelector('app-depot-fichier [role=progressbar]');
    expect(barre()?.getAttribute('aria-valuenow')).toBe('0');
    suivi(0.6, 'Lecture de la page 2 sur 3');
    suivi(0.4, 'Lecture de la page 2 sur 3');
    await attendre();
    expect(barre()?.getAttribute('aria-valuenow')).toBe('60');
    expect(texte(element.querySelector('app-depot-fichier'))).toContain('Lecture de la page 2 sur 3…');
    finir({ genre: 'texte', texte: ECRITS['releve'] });
    await vi.waitFor(async () => {
      await attendre();
      expect(element.querySelector('.controles')).not.toBeNull();
    });
    expect(barre()).toBeNull();
  });

  describe('avec deux choix', () => {
    const signe = { signature: true, date: true, moins15: true, plus15: false };
    /** Un contrat où aucun cours du plan ne se lit : il faut le garder quand même. */
    const ILLISIBLE = 'CONTRAT D’ÉTUDES HORS QUÉBEC '.repeat(20);
    const lireTout = (contrat: string) => (id: string): Lu =>
      id === 'contrat' || id === 'guide'
        ? { genre: 'signature', reconnue: true, champs: signe, texte: contrat }
        : id === 'photo'
          ? { genre: 'photo', largeur: 600, hauteur: 800, visages: [0.5] }
          : { genre: 'texte', texte: ECRITS[id] };
    const remplir = async (element: HTMLElement, attendre: () => Promise<void>) => {
      for (const [id, valeur] of [['c-nom', 'Tremblay'], ['c-prenom', 'Camille'], ['c-matricule', '1234567'], ['c-courriel', 'camille@exemple.ca']]) ecrire(element, id, valeur);
      await attendre();
    };
    const dossiers = (element: HTMLElement) => [...element.querySelectorAll('app-dossiers li')].map(texte);
    const ouvert = () => TestBed.inject(ParcoursService).universite();
    /** Ajoute le contrat signé du dossier à l'écran, et le garde malgré l'alerte. */
    const garderContrat = async (element: HTMLElement, attendre: () => Promise<void>) => {
      mettre(element, pdf('signe.pdf'));
      await vi.waitFor(async () => {
        await attendre();
        expect(element.querySelector('app-depot-fichier .coche input')).not.toBeNull();
      });
      element.querySelector<HTMLInputElement>('app-depot-fichier .coche input')!.click();
      await attendre();
    };
    const ajouterLeReste = async (attendre: () => Promise<void>) => {
      const service = TestBed.inject(FichiersService);
      for (const id of ['guide', 'releve', 'cv', 'lettre', 'langue'] as const) await service.ajouter(id, id, pdf(`${id}.pdf`));
      await service.ajouter('photo', 'photo', new File(['x'], 'moi.jpg'));
      await attendre();
    };

    it('le 2e dossier attend que le 1er soit complet, même si on l’ouvre d’ailleurs', async () => {
      const { element, attendre } = await monter(EtapeDossier, DEUX_CHOIX);
      expect(dossiers(element)).toEqual(['1er choix Université d’exemple AA 1 sur 7', '2e choix Université d’exemple BB Après le 1er choix']);
      expect(element.querySelectorAll('app-dossiers button')).toHaveLength(1);
      TestBed.inject(ParcoursService).choisirUniversite('exemple-bb');
      await attendre();
      expect(ouvert()).toBe('exemple-aa');
      expect(TestBed.inject(MessagesService).courant()?.texte).toBe('Finis d’abord le dossier du 1er choix');
    });

    it('s’ouvre sur le premier dossier à finir, même si on arrive des cours du 2e choix', async () => {
      // `exemple-bb` est gardé en premier : c'est lui, le 1er choix.
      await monter(EtapeDossier, { ...DEUX_CHOIX, universite: 'exemple-aa', retenus: undefined, ailleurs: { 'exemple-bb': { EXM1000: 'h2' }, 'exemple-aa': { EXM1000: 'h1' } } });
      expect(ouvert()).toBe('exemple-bb');
      expect(TestBed.inject(MessagesService).courant()).toBeNull();
    });

    it('finit un dossier puis passe au suivant, sans jamais revenir au contrat d’avant', async () => {
      lire = lireTout(ILLISIBLE);
      const { element, attendre, cliquer, bouton } = await monter(EtapeDossier, DEUX_CHOIX);
      await remplir(element, attendre);
      await garderContrat(element, attendre);
      expect(lignes(element)[0]).toContain('Gardé par toi');
      // Le contrat est prêt : on continue le même dossier, pas le contrat de l'autre université.
      expect(texte(element.querySelector('app-suite .principal'))).toBe('Suivant : Page 2 du guide des contrats');
      expect(element.querySelector('.passage')).toBeNull();

      await ajouterLeReste(attendre);
      expect(texte(element.querySelector('.passage'))).toContain('Ton dossier du 1er choix est complet.');
      expect(texte(element.querySelector('app-suite .principal'))).toBe('Suivant : 2e dossier');
      await cliquer(bouton('Passer au dossier du 2e choix'));
      expect(ouvert()).toBe('exemple-bb');
      expect(TestBed.inject(MessagesService).courant()?.texte).toBe('Dossier du 2e choix : Université d’exemple BB');
      expect(dossiers(element)).toEqual(['1er choix Université d’exemple AA Complet', '2e choix Université d’exemple BB 6 sur 7']);
      expect(lignes(element)[3]).toContain('Déjà dans ton 1er dossier');

      await garderContrat(element, attendre);
      expect(dossiers(element)).toEqual(['1er choix Université d’exemple AA Complet', '2e choix Université d’exemple BB Complet']);
      // Tout est là : on le voit, puis l'accueil dit que c'est fini.
      expect(texte(element.querySelector('.passage'))).toBe('Tes 2 dossiers sont complets. Terminer');
      expect(texte(element.querySelector('app-suite .principal'))).toBe('Terminer');
      const partir = vi.spyOn(TestBed.inject(Router), 'navigate');
      await vi.waitFor(() => expect(partir).toHaveBeenCalledWith(['/']), DELAI_SUITE + 2000);

      const contenus: Blob[] = [];
      const fichiers = telechargements(contenus);
      await TestBed.inject(Router).navigate([], { queryParams: { piece: 'apres' } });
      await vi.waitFor(async () => {
        await attendre();
        expect(bouton('Télécharger mon dossier')).not.toBeNull();
      });
      await cliquer(bouton('Télécharger mon dossier'));
      await vi.waitFor(async () => {
        await attendre();
        expect(fichiers).toEqual([['dossier-echange-automne-2027.zip', 'application/zip']]);
      }, 10_000);
      const { unzipSync } = await import('fflate');
      const noms = Object.keys(unzipSync(new Uint8Array(await contenus[0].arrayBuffer())));
      expect(noms).toHaveLength(10);
      expect(noms.slice(0, 5)).toEqual([
        '1-contrat-etudes-signe-exemple-aa.pdf',
        '2-contrat-etudes-signe-exemple-bb.pdf',
        '3-tableau-descriptif-cours-exemple-aa.pdf',
        '4-tableau-descriptif-cours-exemple-bb.pdf',
        '5-guide-contrats-page-2-signee.pdf',
      ]);
    }, 20_000);

    it('changer d’avis sur le dernier fichier annule le départ vers l’accueil', async () => {
      lire = lireTout(ILLISIBLE);
      const { element, attendre, cliquer, bouton } = await monter(EtapeDossier, DEUX_CHOIX);
      await remplir(element, attendre);
      await garderContrat(element, attendre);
      await ajouterLeReste(attendre);
      await cliquer(bouton('Passer au dossier du 2e choix'));
      await garderContrat(element, attendre);
      const partir = vi.spyOn(TestBed.inject(Router), 'navigate');
      element.querySelector<HTMLInputElement>('app-depot-fichier .coche input')!.click();
      await attendre();
      expect(element.querySelector('.passage')).toBeNull();
      await new Promise((ok) => setTimeout(ok, DELAI_SUITE + 200));
      expect(partir).not.toHaveBeenCalled();
    });

    it('un courriel corrigé dans le 2e dossier rend le 1er contrat à refaire, sans quitter l’écran', async () => {
      lire = lireTout(ILLISIBLE);
      const { element, attendre, cliquer, bouton } = await monter(EtapeDossier, DEUX_CHOIX);
      await remplir(element, attendre);
      await garderContrat(element, attendre);
      await ajouterLeReste(attendre);
      await cliquer(bouton('Passer au dossier du 2e choix'));
      ecrire(element, 'c-courriel', 'autre@exemple.ca');
      await attendre();
      expect(ouvert()).toBe('exemple-bb');
      expect(dossiers(element)[0]).toContain('6 sur 7');
      await garderContrat(element, attendre);
      expect(texte(element.querySelector('app-suite .principal'))).toBe('Suivant : 1er dossier');
      await cliquer(bouton('Suivant : 1er dossier'));
      await garderContrat(element, attendre);
      expect(TestBed.inject(DossiersService).complet()).toBe(true);
    });

    it('un choix sous 12 crédits arrête la suite : il faut le compléter', async () => {
      lire = lireTout(ILLISIBLE);
      const { element, attendre, cliquer, bouton } = await monter(EtapeDossier, { ...DEUX_CHOIX, ailleurs: { 'exemple-bb': { EXM1000: 'x9' } } });
      await remplir(element, attendre);
      await garderContrat(element, attendre);
      await ajouterLeReste(attendre);
      await cliquer(bouton('Passer au dossier du 2e choix'));
      expect(texte(element.querySelector('.vide h2'))).toBe('Aucun cours choisi pour Université d’exemple BB');
      expect(dossiers(element)).toHaveLength(2);
    });
  });

  it('un contrat signé avant un changement de plan est à refaire', async () => {
    lire = () => ({ genre: 'signature', reconnue: true, champs: { signature: true, date: true } });
    const { element, attendre } = await monter(EtapeDossier, PLAN);
    ecrire(element, 'c-nom', 'Tremblay');
    ecrire(element, 'c-prenom', 'Camille');
    ecrire(element, 'c-matricule', '1234567');
    ecrire(element, 'c-courriel', 'camille@exemple.ca');
    await attendre();
    mettre(element, pdf('signe.pdf'));
    await vi.waitFor(async () => {
      await attendre();
      expect(lignes(element)[0]).toContain('Vérifié');
    });
    ecrire(element, 'c-matricule', '7654321');
    await attendre();
    expect(texte(element.querySelector('.controles'))).toContain('Ton plan a changé depuis ce contrat');
    expect(lignes(element)[0]).toContain('À vérifier');
  });

  it('quand tout est là, télécharge un ZIP bien nommé puis montre la suite', async () => {
    lire = (id) =>
      id === 'contrat' || id === 'guide'
        ? { genre: 'signature', reconnue: true, champs: { signature: true, date: true, moins15: true, plus15: false } }
        : id === 'photo'
          ? { genre: 'photo', largeur: 600, hauteur: 800, visages: [0.5] }
          : { genre: 'texte', texte: ECRITS[id] };
    const { element, attendre, cliquer, bouton } = await monter(EtapeDossier, PLAN);
    ecrire(element, 'c-nom', 'Tremblay');
    ecrire(element, 'c-prenom', 'Camille');
    ecrire(element, 'c-matricule', '1234567');
    ecrire(element, 'c-courriel', 'camille@exemple.ca');
    await attendre();
    const service = TestBed.inject(FichiersService);
    mettre(element, pdf('signe.pdf'));
    for (const id of ['guide', 'releve', 'cv', 'lettre', 'langue'] as const) await service.ajouter(id, id, pdf(`${id}.PDF`));
    await attendre();
    expect(texte(element.querySelector('app-suite'))).toContain('6 sur 7 prêtes');
    await service.ajouter('photo', 'photo', new File(['x'], 'moi.jpeg'));
    await attendre();
    expect(texte(element.querySelector('app-suite'))).toContain('7 sur 7 prêtes');

    expect(texte(element.querySelector('.passage'))).toContain('Ton dossier est complet');

    const contenus: Blob[] = [];
    const fichiers = telechargements(contenus);
    await TestBed.inject(Router).navigate([], { queryParams: { piece: 'apres' } });
    await vi.waitFor(async () => {
      await attendre();
      expect(bouton('Télécharger mon dossier')).not.toBeNull();
    });
    await cliquer(bouton('Télécharger mon dossier'));
    await vi.waitFor(async () => {
      await attendre();
      expect(fichiers).toEqual([['dossier-echange-exemple-aa-automne-2027.zip', 'application/zip']]);
      expect(texte(element.querySelector('#titre-apres'))).toBe('Après le dépôt');
    });
    const { unzipSync } = await import('fflate');
    expect(Object.keys(unzipSync(new Uint8Array(await contenus[0].arrayBuffer())))).toEqual([
      '1-contrat-etudes-signe.pdf',
      '2-tableau-descriptif-cours.pdf',
      '3-guide-contrats-page-2-signee.pdf',
      '4-releve-de-notes.pdf',
      '5-cv.pdf',
      '6-lettre-de-motivation.pdf',
      '7-preuve-de-langue.pdf',
      '8-photo.jpg',
    ]);
    expect(texte(element.querySelector('.suite'))).toContain('du 4 au 18 janvier 2027 Remplis la demande sur MoveON');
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
  function telechargements(contenus: Blob[] = []): string[][] {
    const pris: string[][] = [];
    let type = '';
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: (b: Blob) => (contenus.push(b), (type = b.type), 'blob:x'), revokeObjectURL: () => undefined }));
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
