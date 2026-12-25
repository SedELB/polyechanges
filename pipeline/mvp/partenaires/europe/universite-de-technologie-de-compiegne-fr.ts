/** UTC (Compiègne) : le catalogue PDF des UV du cycle ingénieur, une fiche brève par UV. */
import { heuresParSemaine, normalizeText, pagesPdf, type LecteurEurope } from './modele.js';
import type { CoursLuAsie } from '../lecteursAsie.js';

const GUIDE = 'https://www.utc.fr/wp-content/uploads/sites/28/2026/06/guideuv2026-27.pdf';
const PREUVE = 'https://www.utc.fr/en/international-relations/international-mobility/i-am-a-foreign-exchange-student/';
/** Informatique, IA, réseaux, systèmes, électronique, automatique, signal et mathématiques ; sans les doubles de l'apprentissage (AI, AC). */
const RETENU = /^(AOS|IA|INF|LO|MI|ML|MT|NF|RO|RV|SR|SY|EN)\d/;
/** Génie des procédés, électrotechnique, projets. */
const HORS = /^(NF23|NF24|SY03|SY05|SR09)$/;
const UV = /^([A-Z]{2,4}\d{1,2}) (.+)$/;

export interface Uv extends Omit<CoursLuAsie, 'niveau'> {
  niveau: CoursLuAsie['niveau'];
  anglais: boolean;
  /** Numéro de la page du PDF. */
  numero: number;
}

export function lireCatalogue(pages: string[][]): Uv[] {
  const lignes = pages.flatMap((p, i) =>
    p.map((l) => normalizeText(l)).filter((l) => l && !/^\d{1,3}$|Catalogue des UV|^Description des UV/.test(l)).map((l) => ({ l, numero: i + 1 })),
  );
  const debuts = lignes.flatMap((x, i) => (x.l.startsWith('Description brève') ? [i] : []));
  /** Ligne « CODE Titre » qui précède chaque description (le titre peut continuer à la ligne). */
  const titres = debuts.map((d) => {
    let i = d - 1;
    while (i > d - 5 && !UV.test(lignes[i]!.l)) i--;
    return i;
  });
  /** Début de l'en-tête (saisons, catégorie, crédits, heures) du cours suivant. */
  const entete = (titre: number): number => {
    let i = titre;
    while (i > 0 && /^(Automne|Printemps|SP|CS|TM|TSH|HT|SF|Crédits|Par |C \d|TD \d|TP \d|Ens\.|THE)/.test(lignes[i - 1]!.l)) i--;
    return i;
  };
  return debuts.flatMap((d, n) => {
    const t = titres[n]!;
    const m = UV.exec(lignes[t]!.l);
    if (!m) return [];
    const code = m[1]!;
    const tete = lignes.slice(entete(t), t).map((x) => x.l);
    const fin = n + 1 < debuts.length ? entete(titres[n + 1]!) : lignes.length;
    const corps = normalizeText(lignes.slice(d, fin).map((x) => x.l).join(' '));
    const champ = (nom: string): string =>
      normalizeText(new RegExp(`${nom} ?: ?(.*?)(?= (?:Diplômant|Niveau conseillé|Prérequis|Mots clés|Resp\\.) ?:|$)`).exec(corps)?.[1] ?? '')
        .replace(/(\p{Ll})- (\p{Ll})/gu, '$1$2')
        .replace(/https?:\/\/\S+|\S+@\S+/g, '');
    // « Par semaine » : cours et TD ; « Par semestre » : les TP (et parfois tout le cours).
    const coupure = tete.indexOf('Par semestre');
    const h = (lignesLues: string[], nom: string): number =>
      Number(new RegExp(`^${nom} (\\d+(?:[.,]\\d+)?) ?h`).exec(lignesLues.find((l) => l.startsWith(`${nom} `)) ?? '')?.[1]?.replace(',', '.') ?? 0);
    const semaine = tete.includes('Par semaine') ? tete.slice(tete.indexOf('Par semaine') + 1, coupure < 0 ? undefined : coupure) : [];
    const semestre = coupure < 0 ? [] : tete.slice(coupure + 1);
    const tp = h(semestre, 'TP');
    const heures = [heuresParSemaine(h(semaine, 'C'), h(semaine, 'TD'), h(semaine, 'TP')), tp > 0 ? `${String(tp).replace('.', ',')} h de travaux pratiques par semestre` : null];
    const credits = Number(/Crédits (\d+)/.exec(tete.join(' '))?.[1]);
    const mots = champ('Mots clés');
    return [
      {
        code,
        titre: normalizeText(`${m[2]!} ${lignes.slice(t + 1, d).map((x) => x.l).join(' ')}`).replace(/ CN$/, ''),
        credits: credits > 0 ? credits : null,
        heures: heures.filter(Boolean).join(', ') || null,
        niveau: /Niveau conseillé ?: ?TC/.test(corps) ? 'premier-cycle' : null,
        description: champ('Description brève') || null,
        plan: mots ? `Mots clés : ${mots}` : null,
        anglais: /(dispensée?|enseignée?|cours) en anglais|course is given .{0,60}English|UV dispensée en anglais/i.test(corps),
        numero: lignes[t]!.numero,
      },
    ];
  });
}

const lecteur: LecteurEurope = {
  universite: 'universite-de-technologie-de-compiegne-fr',
  preuveLangue: {
    texte: 'Page des étudiants en échange : la plupart des cours sont enseignés en français, quelques-uns directement en anglais (dit sur la fiche)',
    url: PREUVE,
  },
  portee:
    'Catalogue 2026-2027 des UV du cycle ingénieur : informatique, IA, électronique, automatique et mathématiques, en français. ' +
    'Descriptions brèves avec mots clés ; les UE de master n’ont pas été lues.',
  async collecter(lire) {
    const page = await lire(GUIDE);
    return lireCatalogue(await pagesPdf(page))
      .filter((c) => RETENU.test(c.code) && !HORS.test(c.code))
      .map(({ anglais, numero, ...c }) => ({
        ...c,
        langues: [anglais ? ('en' as const) : ('fr' as const)],
        langueDescription: 'fr' as const,
        url: `${GUIDE}#page=${numero}`,
        page,
      }));
  },
};

export default lecteur;
