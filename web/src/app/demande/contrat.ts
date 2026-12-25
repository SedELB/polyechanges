import { type CoursHote, ECTS_PAR_CREDIT, MAX_HORS_GENIE, TOLERANCE_ECTS, TRIMESTRES, type TrimestreEchange, type Universite } from '@shared/mvp';
import { ecartDeCharge } from '../grille/regles';
import type { LigneBilan } from '../parcours/dossier';
import { cleCours, type Demande } from './demande';
import { lettres } from './lettres';

/** Les pays dont les universités comptent en ECTS : ceux de l'Espace européen de l'enseignement supérieur où Poly a des partenaires. */
const PAYS_ECTS = new Set('AT BE CH CZ DE DK EE ES FI FR GR HR HU IE IS IT LT LU LV NL NO PL PT RO SE SI SK'.split(' '));
export const LIGNES_MAX = 11;

/** Un cours du contrat : celui de l'université d'accueil, et celui de Poly qu'il remplace. */
export interface LigneContrat {
  cle: string;
  hote: { sigle: string; titre: string; unites: number | null; /** Faux : l'étudiant peut les écrire lui-même. */ unitesPubliees: boolean; heures: string | null; lien: string | null; /** Langues publiées du cours. */ langues: readonly string[] | null };
  poly: { sigle: string; titre: string; credits: number | null; heures: string | null; lien: string | null };
  /** Un cours libre, dont l'étudiant dit comment il compte. */
  libre: boolean;
  /** L'université ne publie ni titre français ni titre anglais : celui-ci est traduit par le site. */
  titreTraduit: boolean;
  /** Le même cours d'accueil est déjà plus haut : ses unités ne comptent qu'une fois. */
  dejaCompte: boolean;
}

export interface Contrat {
  nom: string;
  prenom: string;
  matricule: string;
  courriel: string;
  /** « logiciel » : le formulaire écrit déjà « génie ». */
  programme: string;
  universite: string;
  pays: string;
  trimestre: TrimestreEchange;
  unite: string;
  /** Le jour où il est rempli, AAAA-MM-JJ. */
  date: string;
  version: string;
  lignes: LigneContrat[];
  /** `null` s'il manque les unités d'un cours. */
  totalUnites: number | null;
  totalCredits: number;
}

/** « 7,5 » ; vide si la valeur manque. */
export const nombre = (n: number | null): string => (n === null ? '' : String(Math.round(n * 100) / 100).replace('.', ','));

/** Un nombre écrit à la main (« 7,5 »), ou `null`. */
export function lireNombre(t: string): number | null {
  const n = Number(t.trim().replace(',', '.'));
  return t.trim() !== '' && Number.isFinite(n) && n > 0 && n <= 60 ? n : null;
}

/** L'unité de mesure du contrat : celle de l'université d'accueil, que l'étudiant ne choisit pas. */
export const uniteDe = (pays: string): 'ECTS' | 'crédit' => (PAYS_ECTS.has(pays) ? 'ECTS' : 'crédit');

function polyLibre(ligne: LigneBilan, cle: string, demande: Demande): { sigle: string; titre: string } {
  const x = nombre(ligne.cours.credits) || '_';
  switch (demande.natures[cle]) {
    case 'hors-genie':
      return { sigle: `SSH500${x}`, titre: 'Cours hors génie' };
    case 'orientation':
      return { sigle: `${demande.sigleProgramme.trim().toUpperCase() || '____'}500${x}`, titre: 'Cours d’orientation personnalisée' };
    default:
      return { sigle: '', titre: '' };
  }
}

const titreHote = (h: CoursHote | null): string => h?.titreAnglais ?? h?.titre ?? '';

export interface Depart {
  universite: Universite;
  nomPays: string;
  programme: string;
  lignes: readonly LigneBilan[];
  demande: Demande;
  date: string;
}

/** Le contrat d'études d'une université : seulement les cours qui ont un cours d'accueil retenu. */
export function preparerContrat({ universite, nomPays, programme, lignes, demande, date }: Depart): Contrat {
  const vus = new Set<string>();
  const cours = lignes.flatMap((l): LigneContrat[] => {
    if (!l.retenu) return [];
    const { coursHote, hote } = l.retenu;
    const cle = cleCours(universite.id, coursHote);
    const libre = l.cours.libre === true;
    const dejaCompte = vus.has(coursHote);
    vus.add(coursHote);
    const code = hote?.code ?? coursHote;
    return [{
      cle,
      libre,
      dejaCompte,
      titreTraduit: !!hote?.titreOriginal && !hote.titreAnglais,
      hote: {
        sigle: code === 'Sans code' ? '' : code,
        titre: titreHote(hote),
        unites: hote?.credits ?? lireNombre(demande.credits[cle] ?? ''),
        unitesPubliees: hote?.credits != null,
        heures: hote?.heures ?? null,
        lien: hote ? (hote.lienDescription ?? hote.source.url) : null,
        langues: hote?.langues ?? null,
      },
      poly: {
        ...(libre ? polyLibre(l, cle, demande) : { sigle: l.cours.sigle, titre: l.cours.titreComplet ?? l.cours.titre }),
        credits: l.cours.credits,
        heures: libre ? null : l.cours.heures,
        lien: l.cours.lien ?? null,
      },
    }];
  });
  const comptes = cours.filter((c) => !c.dejaCompte);
  return {
    nom: demande.nom.trim(),
    prenom: demande.prenom.trim(),
    matricule: demande.matricule.trim(),
    courriel: demande.courriel.trim(),
    programme: programme.replace(/^Génie\s+/i, ''),
    universite: universite.nom,
    pays: nomPays,
    trimestre: TRIMESTRES.find((t) => t.id === demande.trimestre) ?? TRIMESTRES[0],
    unite: uniteDe(universite.pays),
    date,
    version: '1',
    lignes: cours,
    totalUnites: comptes.length > 0 && comptes.every((c) => c.hote.unites !== null) ? comptes.reduce((t, c) => t + (c.hote.unites ?? 0), 0) : null,
    totalCredits: cours.reduce((t, c) => t + (c.poly.credits ?? 0), 0),
  };
}

export type Coordonnee = 'nom' | 'prenom' | 'matricule' | 'courriel';
export type ChampRequis = Coordonnee | 'nature';

/** Ce qu'il faut corriger avant de télécharger : le champ, et comment faire. */
export function erreurs(c: Contrat): Partial<Record<ChampRequis, string>> {
  return { ...erreursCoordonnees(c), ...(c.lignes.some((l) => l.libre && l.poly.sigle === '') && { nature: 'Choisis le genre de ce cours.' }) };
}

/** Ce qui ne va pas dans les coordonnées, champ par champ. */
export function erreursCoordonnees(c: Record<Coordonnee, string>): Partial<Record<Coordonnee, string>> {
  const nom = (v: string, quoi: string) => (v === '' ? `Écris ton ${quoi}.` : lettres(v).trim() === '' ? `Écris ton ${quoi} en lettres latines, comme dans ton dossier étudiant.` : null);
  const lus: Record<Coordonnee, string | null> = {
    nom: nom(c.nom.trim(), 'nom'),
    prenom: nom(c.prenom.trim(), 'prénom'),
    matricule: /^\d{5,9}$/.test(c.matricule.replace(/\s/g, '')) ? null : 'Écris ton matricule de Poly, en chiffres seulement.',
    courriel: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.courriel.trim()) ? null : 'Écris ton courriel au complet, comme prenom.nom@polymtl.ca.',
  };
  return Object.fromEntries(Object.entries(lus).filter(([, m]) => m !== null));
}

/** Ce que l'étudiant doit savoir avant de signer. Le contrat se télécharge quand même. */
export function avis(c: Contrat): string[] {
  const ecart = ecartDeCharge(c.totalCredits);
  const horsGenie = c.lignes.filter((l) => l.poly.sigle.startsWith('SSH500')).reduce((t, l) => t + (l.poly.credits ?? 0), 0);
  const attendu = c.totalCredits * ECTS_PAR_CREDIT;
  const sansUnites = c.lignes.filter((l) => l.hote.unites === null).map((l) => l.hote.sigle || l.hote.titre);
  const traduits = c.lignes.filter((l) => l.titreTraduit).map((l) => l.hote.sigle || l.hote.titre);
  const doubles = c.lignes.filter((l) => l.dejaCompte).map((l) => l.hote.sigle || l.hote.titre);
  return [
    ecart === 'sous' && `${nombre(c.totalCredits)} crédits de Poly : il en faut au moins 12.`,
    ecart === 'au-dessus' && `${nombre(c.totalCredits)} crédits de Poly : c’est plus que les 15 demandés.`,
    horsGenie > MAX_HORS_GENIE && `${nombre(horsGenie)} crédits hors génie : Poly en accepte au plus ${MAX_HORS_GENIE}.`,
    c.unite === 'ECTS' && c.totalUnites !== null && Math.abs(c.totalUnites - attendu) > attendu * TOLERANCE_ECTS &&
      `${nombre(c.totalUnites)} ECTS pour ${nombre(c.totalCredits)} crédits de Poly : il en faut environ ${nombre(attendu)}.`,
    c.lignes.some((l) => l.poly.sigle.startsWith('____')) && 'Il manque le sigle de ton programme : demande-le à la personne responsable des échanges.',
    sansUnites.length > 0 && `Crédits non publiés pour ${sansUnites.join(', ')} : la case reste vide.`,
    traduits.length > 0 && `Titre traduit par le site pour ${traduits.join(', ')} : l’université n’en publie pas en anglais.`,
    doubles.length > 0 && `${doubles.join(', ')} sert pour deux cours de Poly : ses crédits ne comptent qu’une fois.`,
    c.lignes.length > LIGNES_MAX && `Le formulaire a ${LIGNES_MAX} lignes : les ${c.lignes.length - LIGNES_MAX} derniers cours n’y sont pas.`,
  ].filter((a) => a !== false);
}
