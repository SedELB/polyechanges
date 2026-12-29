/** Chulalongkorn : les recueils officiels de la Faculté de génie en anglais (2020, puis 2015 pour les cours absents du premier). */
import { complet, Contenus } from '../assembler.js';
import type { Copies } from '../copies.js';
import { telechargerDocuments } from '../documents.js';
import { estPdf, pagesDe, paragraphe } from '../guides.js';
import type { Cours } from '../modele.js';
import { socle } from '../page.js';
import { DOCUMENTS } from '../sources.js';

/** Dans le recueil, chaque département numérote ses cours : « 2110… » en informatique. Les autres séries sont communes à la faculté. */
const DEPARTEMENTS: Readonly<Record<string, string>> = {
  '2101': 'Civil Engineering', '2102': 'Electrical Engineering', '2103': 'Mechanical Engineering', '2104': 'Industrial Engineering', '2105': 'Chemical Engineering', '2106': 'Mining and Petroleum Engineering',
  '2107': 'Environmental Engineering', '2108': 'Survey Engineering', '2109': 'Metallurgical Engineering', '2110': 'Computer Engineering', '2111': 'Nuclear Engineering', '2112': 'Water Resources Engineering',
};

const ID = 'chulalongkorn-university-th';
export const telechargerChulalongkorn = (): Promise<void> => telechargerDocuments(ID, DOCUMENTS[ID]);

export interface FicheChula { code: string; titre: string; credits: number; heures: [number, number, number]; description: string; prealables: string }

/** « 2190425 Software Testing and Quality 3(3-0-6) » : cours, labo, travail personnel, puis la suite du titre et la description. */
const ENTETE = /^(\d{7})\*{0,3}\s+(.+?)\s+(\d{1,2}(?:\.\d)?)\s*\(\s*(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*\)\s*(.*)$/;
const TITRE_SUITE = /^(?:[A-Z(]|and |of |for |in |to |the |with |on |by |[IVX]+$)[^;.]{0,42}$/;
const CONDITION = /^(?:CONDITIONS?|PRE-?REQ(?:UISITE)?S?|PRER|CO-?REQ(?:UISITE)?S?|COREQ)\b\.?\s*:?\s*(.*)$/i;
const PETITS = /^(?:and|of|for|in|to|the|with|on|by|a|an|or|at|from)$/;
/** Toutes les lettres importantes en capitale : « Quality Assurance », pas « Role of software ». */
const enTitre = (l: string): boolean => l.split(/[\s/-]+/).every((m) => PETITS.test(m) || !/^[a-z]/.test(m));

export function lireRecueilChula(pages: readonly (readonly string[])[]): FicheChula[] {
  const lignes = pages.flat().filter((l) => !/^\d{1,3}$/.test(l));
  const fiches: FicheChula[] = [];
  for (let i = 0; i < lignes.length; i++) {
    const m = ENTETE.exec(lignes[i]!);
    if (!m) continue;
    let titre = m[2]!;
    let j = i + 1;
    // La suite du titre est courte, tout en majuscules initiales, et la description commence après.
    // Une ligne en capitales après un titre ordinaire est l'abréviation du relevé (« DISSER ») ou le titre du chapitre suivant.
    const abrege = (l: string): boolean => /[a-z]{2}/.test(titre) && /^[A-Z][A-Z ,&()/.-]{4,}$/.test(l) && !/^[IVX]+$/.test(l);
    for (let k = 0; k < 2 && !abrege(lignes[j] ?? '') && TITRE_SUITE.test(lignes[j] ?? '') && enTitre(lignes[j]!) && !CONDITION.test(lignes[j]!) && lignes[j]!.split(' ').length <= 6; k++) titre += ` ${lignes[j++]}`;
    const [texte, prealables]: [string[], string[]] = [m[7] ? [m[7]] : [], []];
    for (; j < lignes.length && !/^\d{7}\b/.test(lignes[j]!) && !/^[A-Z][A-Z ,&()/-]{14,}$/.test(lignes[j]!); j++) {
      const p = CONDITION.exec(lignes[j]!);
      if (p) prealables.push(p[1]!);
      else texte.push(lignes[j]!);
    }
    // Deux codes sur la même ligne, ou un titre abrégé en capitales sans texte : une rangée de tableau, pas une fiche.
    if (/\b\d{7}\b.*\d ?\(/.test(texte.join(' ')) || (!texte.length && !/[a-z]/.test(titre))) continue;
    fiches.push({ code: m[1]!, titre: titre.replace(/\s+/g, ' ').trim(), credits: Number(m[3]), heures: [Number(m[4]), Number(m[5]), Number(m[6])], description: paragraphe(texte), prealables: paragraphe(prealables) });
  }
  return fiches;
}

export async function lireChulalongkorn(copies: Copies): Promise<Cours[]> {
  const cours = new Map<string, Cours>();
  for (const { corps, url, consulteLe } of copies.toutes('document/').sort((a, b) => b.cle.localeCompare(a.cle))) {
    if (!estPdf(corps)) continue;
    // Le code apparaît aussi dans les tableaux du programme : la description la plus longue est la bonne.
    const lus = new Map<string, FicheChula>();
    for (const f of lireRecueilChula(await pagesDe(corps))) if ((lus.get(f.code)?.description.length ?? -1) < f.description.length) lus.set(f.code, f);
    for (const f of lus.values()) {
      if (cours.has(f.code)) continue;
      const contenus = new Contenus([]);
      const p = { session: null, source: url, consulteLe };
      contenus.texte('description', f.description, p, 'en');
      contenus.texte('prealables', f.prealables, p, 'en');
      cours.set(f.code, complet(
        // Le cinquième chiffre est l'année du cours : 5 et plus aux cycles supérieurs.
        socle({ universite: ID, cle: f.code, code: f.code, titreEn: f.titre, faculte: 'Faculty of Engineering', departement: DEPARTEMENTS[f.code.slice(0, 4)] ?? null, niveau: Number(f.code[4]) >= 5 ? 'cycles-superieurs' : 'premier-cycle', credits: f.credits, heuresCours: f.heures[0], heuresLabo: f.heures[1], source: url, consulteLe }),
        contenus,
      ));
    }
  }
  return [...cours.values()];
}
