import { StandardFonts, PDFDocument } from 'pdf-lib';
import type { CoursHote, Universite } from '@shared/mvp';
import { TRIMESTRES } from '@shared/mvp';
import { describe, expect, it } from 'vitest';
import type { LigneBilan } from '../parcours/dossier';
import { calendrier, evenements, lendemain } from './calendrier';
import { avis, erreurs, lireNombre, preparerContrat } from './contrat';
import { type Demande, DEMANDE_VIDE, lireDemande } from './demande';
import { textesDuContrat } from './formulaire';
import { couper, largeur, lettres, limiter } from './lettres';
import { coder, decoder, planDe } from './partage';
import { tableauDescriptif } from './pdf';

const source = { url: 'https://example.org/cours', consulteLe: '2000-01-01' };
const hote = (id: string, reste: Partial<CoursHote> = {}): CoursHote => ({
  id, code: id, titre: `Course ${id}`, credits: 3, heures: null, lienDescription: null, niveau: null, comparaison: 'comparee', descriptionGenerale: false, source, ...reste,
});
const ligne = (sigle: string, h: CoursHote | null, reste: Partial<LigneBilan['cours']> = {}): LigneBilan => ({
  cours: { sigle, titre: `Cours ${sigle}`, credits: 3, heures: '3-1-5', position: { annee: 3, trimestre: 'automne', libelle: null }, prealables: [], corequis: [], source, ...reste },
  retenu: h && { coursHote: h.id, paire: null, hote: h },
});
const universite = (pays: string): Universite => ({ id: 'u-1', nom: 'Université d’essai', pays, coordonnees: null, moveOn: { programmes: null, places: null, gpa: null, tests: null, candidats: null } });
const REMPLIE: Demande = { ...DEMANDE_VIDE, nom: 'Tremblay', prenom: 'Camille', matricule: '1234567', courriel: 'camille@exemple.ca' };
const contrat = (lignes: LigneBilan[], demande: Partial<Demande> = {}, pays = 'KR') =>
  preparerContrat({ universite: universite(pays), nomPays: 'Pays', programme: 'Génie logiciel', lignes, demande: { ...REMPLIE, ...demande }, date: '2027-01-05' });
const QUATRE = ['A1', 'A2', 'A3', 'A4'].map((id, i) => ligne(`INF${i}`, hote(id)));

describe('le contrat d’études', () => {
  it('n’écrit que les cours qui ont un cours d’accueil', () => {
    const c = contrat([...QUATRE, ligne('INF9', null)]);
    expect(c.lignes.map((l) => [l.hote.sigle, l.poly.sigle])).toEqual([['A1', 'INF0'], ['A2', 'INF1'], ['A3', 'INF2'], ['A4', 'INF3']]);
    expect([c.programme, c.unite, c.totalUnites, c.totalCredits]).toEqual(['logiciel', 'crédit', 12, 12]);
    expect(erreurs(c)).toEqual({});
    expect(avis(c)).toEqual([]);
  });

  it('écrit le titre anglais publié plutôt que notre traduction, et prévient s’il n’y en a pas', () => {
    const c = contrat([ligne('INF1', hote('K1', { titre: 'Infographie', titreOriginal: '그래픽스', titreAnglais: 'Graphics' })), ligne('INF2', hote('K2', { titre: 'Réseaux', titreOriginal: '망' })), ...QUATRE.slice(2)]);
    expect(c.lignes.slice(0, 2).map((l) => l.hote.titre)).toEqual(['Graphics', 'Réseaux']);
    expect(avis(c)).toEqual(['Titre traduit par le site pour K2 : l’université n’en publie pas en anglais.']);
  });

  it('écrit le titre complet d’un cours de Poly que la grille abrège', () => {
    const c = contrat([ligne('INF3710', hote('A1'), { titre: 'Fichiers et bases de donn.', titreComplet: 'Fichiers et bases de données' })]);
    expect(c.lignes[0].poly.titre).toBe('Fichiers et bases de données');
  });

  it('demande comment compte un cours libre, puis écrit le code de Poly', () => {
    const libre = [...QUATRE.slice(1), ligne('Cours libre 1', hote('L1'), { libre: true })];
    expect(erreurs(contrat(libre))).toHaveProperty('nature');
    const code = (d: Partial<Demande>) => contrat(libre, d).lignes[3].poly;
    expect(code({ natures: { 'u-1/L1': 'hors-genie' } })).toMatchObject({ sigle: 'SSH5003', titre: 'Cours hors génie' });
    expect(code({ natures: { 'u-1/L1': 'orientation' } }).sigle).toBe('____5003');
    expect(code({ natures: { 'u-1/L1': 'orientation' }, sigleProgramme: ' abc ' }).sigle).toBe('ABC5003');
    expect(avis(contrat(libre, { natures: { 'u-1/L1': 'orientation' } }))[0]).toContain('sigle de ton programme');
  });

  it('refuse plus de 6 crédits hors génie, et compte la charge', () => {
    const libres = [1, 2, 3].map((i) => ligne(`Cours libre ${i}`, hote(`L${i}`), { libre: true }));
    const natures = { 'u-1/L1': 'hors-genie', 'u-1/L2': 'hors-genie', 'u-1/L3': 'hors-genie' } as const;
    expect(avis(contrat([...libres, QUATRE[0]], { natures }))).toEqual(['9 crédits hors génie : Poly en accepte au plus 6.']);
    expect(avis(contrat(QUATRE.slice(0, 2)))).toEqual(['6 crédits de Poly : il en faut au moins 12.']);
  });

  it('écrit l’unité de l’université d’accueil, sans la demander', () => {
    expect(['KR', 'JP', 'FR', 'SE'].map((pays) => contrat(QUATRE, {}, pays).unite)).toEqual(['crédit', 'crédit', 'ECTS', 'ECTS']);
  });

  it('en Europe, vérifie deux ECTS par crédit, à 15 % près', () => {
    const ects = (n: number) => avis(contrat(QUATRE.map((l, i) => ({ ...l, retenu: { coursHote: `E${i}`, paire: null, hote: hote(`E${i}`, { credits: n }) } })), {}, 'FR'));
    expect(ects(6)).toEqual([]);
    expect(ects(5.5)).toEqual([]);
    expect(ects(5)).toEqual(['20 ECTS pour 12 crédits de Poly : il en faut environ 24.']);
    expect(ects(7.5)[0]).toContain('30 ECTS');
  });

  it('laisse vides des crédits non publiés, sauf si l’étudiant les écrit', () => {
    const sans = [...QUATRE.slice(1), ligne('INF8', hote('S1', { credits: null }))];
    expect(contrat(sans).totalUnites).toBeNull();
    expect(avis(contrat(sans))).toEqual(['Crédits non publiés pour S1 : la case reste vide.']);
    expect(contrat(sans, { credits: { 'u-1/S1': '7,5' } }).totalUnites).toBe(16.5);
    expect(['', 'abc', '-3', '0', ' 4.5 ', '900'].map(lireNombre)).toEqual([null, null, null, null, 4.5, null]);
  });

  it('ne compte qu’une fois un cours d’accueil qui sert deux fois', () => {
    const c = contrat([...QUATRE, ligne('INF7', hote('A1'))]);
    expect([c.totalUnites, c.totalCredits]).toEqual([12, 15]);
    expect(avis(c)).toEqual(['A1 sert pour deux cours de Poly : ses crédits ne comptent qu’une fois.']);
  });

  it('dit comment corriger chaque coordonnée', () => {
    const e = erreurs(contrat(QUATRE, { nom: ' ', prenom: '민준', matricule: '12a', courriel: 'camille@' }));
    expect(e.nom).toBe('Écris ton nom.');
    expect(e.prenom).toContain('lettres latines');
    expect(e.matricule).toContain('chiffres');
    expect(e.courriel).toContain('au complet');
  });
});

describe('la mise en page', () => {
  it('ramène chaque lettre à une lettre du formulaire', () => {
    expect(lettres('Éloïse Nguyễn-Đặng')).toBe('Éloïse Nguyen-Dang');
    expect(lettres('Design Ⅱ 〈AI〉（x）\u200b')).toBe('Design II <AI>(x)');
    expect(lettres('Łukasz Şahin')).toBe('Lukasz Sahin');
    expect(lettres('민준')).toBe('');
  });

  it('mesure le texte comme la vraie police du PDF', async () => {
    const police = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);
    const toutes = Array.from({ length: 0x2200 }, (_, i) => String.fromCharCode(i)).filter((c) => c !== ' ' && lettres(c) === c);
    expect(toutes.length).toBeGreaterThan(200);
    expect(toutes.filter((c) => Math.abs(largeur(c, 1000) - police.widthOfTextAtSize(c, 1000)) > 1)).toEqual([]);
    // Le PDF rapproche certaines lettres (« AV ») : jamais assez pour déborder.
    const t = 'Operating Systems & Programming (2026) : théorie AVANCÉE';
    expect(Math.abs(largeur(t, 9) - police.widthOfTextAtSize(t, 9))).toBeLessThan(3);
  });

  it('coupe un long titre, et un mot trop long', () => {
    for (const t of ['Introduction to the Design and Analysis of Very Large Distributed Operating Systems', 'a'.repeat(80)])
      for (const l of couper(t, 8, 100)) expect(largeur(l, 8)).toBeLessThanOrEqual(100);
    expect(limiter(['un', 'deux', 'trois'], 2, 8, 100)).toEqual(['un', 'deux…']);
  });

  it('écrit l’année et les crédits du bon trimestre, et reste dans la page', () => {
    const long = ligne('INF2610', hote('EE.49900(144)', { titre: 'Very Long Title '.repeat(20) }));
    const x = (trimestre: Demande['trimestre']) => {
      const textes = textesDuContrat(contrat([...QUATRE.slice(1), long], { trimestre }));
      for (const t of textes) {
        const debut = t.x - (t.centre ? largeur(t.texte, t.taille) / 2 : 0);
        expect(debut).toBeGreaterThan(27);
        expect(debut + largeur(t.texte, t.taille)).toBeLessThan(584);
      }
      return textes.filter((t) => ['27', '28'].includes(t.texte)).map((t) => [t.texte, t.x]);
    };
    expect(x('automne-2027')).toEqual([['27', 498]]);
    expect(x('hiver-2028')).toEqual([['28', 551.6]]);
  });

  it('s’arrête à la onzième ligne et le dit', () => {
    const c = contrat(Array.from({ length: 13 }, (_, i) => ligne(`INF${i}`, hote(`B${i}`))));
    expect(textesDuContrat(c).some((t) => t.texte === 'B11')).toBe(false);
    expect(avis(c).at(-1)).toContain('les 2 derniers cours');
  });

  it('fait un tableau sur autant de pages qu’il faut', async () => {
    const beaucoup = Array.from({ length: 30 }, (_, i) => ligne(`INF${i}`, hote(`B${i}`, { titre: 'Un titre assez long pour deux ou trois lignes', heures: '3 h de cours et 3 h de laboratoire par semaine' })));
    const pdf = await PDFDocument.load(await tableauDescriptif(contrat(beaucoup)));
    expect(pdf.getPageCount()).toBeGreaterThan(1);
    expect(pdf.getTitle()).toBe('Tableau descriptif des cours, Université d’essai');
  });
});

describe('les dates', () => {
  it('ne met au calendrier que ce qui est à venir', () => {
    const ids = (jour: string) => evenements(TRIMESTRES[0], jour).map((e) => e.id);
    expect(ids('2026-12-23')).toEqual(['depot-2027-01-04', 'contrat-2027-05-31', 'modifications-2027-11-01']);
    expect(ids('2027-02-01')).toEqual(['contrat-2027-05-31', 'modifications-2027-11-01']);
    expect(ids('2028-01-01')).toEqual([]);
  });

  it('écrit un fichier iCalendar valide', () => {
    const ics = calendrier(evenements(TRIMESTRES[1], '2026-12-23'), new Date('2026-12-23T12:00:00.000Z'));
    expect(ics).toContain('DTSTART;VALUE=DATE:20270104\r\nDTEND;VALUE=DATE:20270119\r\n');
    expect(ics).toContain('DTSTAMP:20261223T120000Z');
    for (const l of ics.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(3);
    expect([lendemain('2027-02-28'), lendemain('2027-12-31')]).toEqual(['2027-03-01', '2028-01-01']);
  });
});

describe('le lien de partage', () => {
  const profil = { programme: 'LOG', cohorte: 'A2025-H2026', concentration: 'classique' };
  const choix = { dejaCompletes: ['INF1007'], aFaireEnEchange: ['INF2705', 'Cours libre 1'], auChoix: { 'case@4': ['INF1007', 'Cours libre 1'], autre: ['INF1007'] }, orientation: null };
  const plan = planDe(profil, choix, 'kaist-kr', { INF2705: 'CS.30800', LOG9: 'x' })!;

  it('revient identique, sans les cours déjà complétés', () => {
    expect(decoder(coder(plan))).toEqual(plan);
    expect(JSON.stringify(plan)).not.toContain('INF1007');
    expect(plan.auChoix).toEqual({ 'case@4': ['', 'Cours libre 1'] });
    expect(plan.retenus).toEqual({ INF2705: 'CS.30800' });
    expect(coder(plan)).toMatch(/^[\w-]+$/);
  });

  it('n’existe pas sans université', () => {
    expect(planDe(profil, choix, null, {})).toBeNull();
  });

  it('refuse un lien abîmé ou trafiqué', () => {
    const trafic = (o: object) => decoder(btoa(JSON.stringify({ ...plan, ...o })));
    expect(decoder('pas un plan')).toBeNull();
    expect(decoder(coder(plan).slice(0, 40))).toBeNull();
    expect(trafic({ universite: '../../autre' })).toBeNull();
    expect(trafic({ universite: 'a..b' })).toBeNull();
    expect(trafic({ aFaireEnEchange: 'INF2705' })).toBeNull();
    expect(trafic({ retenus: { INF2705: 3 } })).toBeNull();
    expect(trafic({ auChoix: null })).toBeNull();
  });
});

describe('la demande gardée', () => {
  it('ignore ce qui est illisible', () => {
    expect(lireDemande(null)).toBe(DEMANDE_VIDE);
    expect(lireDemande({ nom: 3, trimestre: 'hiver-1999', natures: { a: 'autre', b: 'orientation' }, unites: { 'u-1': 'heure' } })).toEqual({
      ...DEMANDE_VIDE,
      natures: { b: 'orientation' },
    });
  });
});
