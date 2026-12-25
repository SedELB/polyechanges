/**
 * Université polytechnique de Valence : l'offre de cours en anglais 2026-2027 (PDF) donne code, titre et crédits. Les
 * guides sont sous /pls/, que le robots.txt de upv.es interdit : aucune description.
 */
import { normalizeText, pagesPdf, type CoursEurope, type LecteurEurope } from './modele.js';

const LISTE = 'https://www.upv.es/entidades/sint/wp-content/uploads/2026/06/COURSE-OFFER-IN-ENGLISH.pdf';
const DOMAINE =
  /comput|programm|software|data\b|databases|artificial|intelligen|machine learning|network|internet|cyber|security|web|electronic|microelectronic|digital|signal|robot|control system|communication|telecom|information system|algorithm|optimi[sz]|statistic|algebra|mathemati|calculus|discrete|operating system|concurrency|automata|compiler|simulation|quantum/i;
const HORS_SUJET = /physic|chemi|energy|thermal|fluid|building|architect|food|agri|bio(?!inf)|membrane|power|manufact|marketing|business|innovation|language for|english/i;

export interface LigneUpv {
  code: string;
  titre: string;
  credits: number;
}

const nombre = (t: string): number => Number(t.replace(',', '.'));

/** Cours en anglais seulement : la liste « English friendly » qui suit est écartée. */
export function lireListe(pages: string[][]): LigneUpv[] {
  const lignes = pages.flat().map(normalizeText).filter(Boolean);
  const fin = lignes.indexOf('FRIENDLY');
  const utiles = fin > 0 ? lignes.slice(0, fin) : lignes;
  const cours: LigneUpv[] = [];
  for (let i = 0; i < utiles.length; i++) {
    let n = 0;
    while (/^\d{5}$/.test(utiles[i + n] ?? '')) n++;
    if (n > 0) {
      // Présentation en colonnes : n codes, puis n titres, puis n nombres de crédits.
      const titres = utiles.slice(i + n, i + 2 * n);
      const credits = utiles.slice(i + 2 * n, i + 3 * n);
      if (credits.length === n && credits.every((c) => /^\d+(,\d+)?$/.test(c)) && titres.every((t) => /^[A-Za-z]/.test(t))) {
        for (let k = 0; k < n; k++) cours.push({ code: utiles[i + k]!, titre: titres[k]!, credits: nombre(credits[k]!) });
      }
      i += n - 1;
      continue;
    }
    if (!/^\d{5} /.test(utiles[i]!)) continue;
    // Un titre long passe à la ligne suivante avant ses crédits.
    let ligne = utiles[i]!;
    for (let k = 1; k <= 2 && !/ \d+(,\d+)? (A|B|Full year)$/.test(ligne) && !/^\d{5}/.test(utiles[i + k] ?? '0'); k++) ligne += ` ${utiles[i + k]!}`;
    const lu = /^(\d{5}) (.+?) (\d+(?:,\d+)?) (?:A|B|Full year)$/.exec(ligne);
    if (lu) cours.push({ code: lu[1]!, titre: lu[2]!, credits: nombre(lu[3]!) });
  }
  return cours.filter((c) => DOMAINE.test(c.titre) && !HORS_SUJET.test(c.titre));
}

const lecteur: LecteurEurope = {
  universite: 'universitat-politecnica-de-valencia-es',
  preuveLangue: { texte: 'COURSE OFFER IN ENGLISH 2026/2027 (Servicio de Internacionalización).', url: LISTE },
  portee:
    "Cours d'informatique, télécommunications, électronique et mathématiques de la liste 2026-2027 des cours en anglais (toutes écoles). Aucune description (guides sous /pls/, interdit par robots.txt) ; les lignes mal découpées du PDF manquent.",
  async collecter(lire) {
    const page = await lire(LISTE);
    return lireListe(await pagesPdf(page)).map(
      (c): CoursEurope => ({ ...c, heures: null, niveau: null, description: null, plan: null, langues: ['en'], langueDescription: 'autre', url: LISTE, page }),
    );
  },
};
export default lecteur;
