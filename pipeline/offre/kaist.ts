/**
 * Offre de cours de KAIST : la page publique « Academic Curricula », tous départements et tous cycles. Les réponses
 * nomment les professeurs : elles restent dans `data/raw` (hors git), et rien de nominatif n'est lu ici.
 */
import { z } from 'zod';
import type { CoursOffre, FichierOffre } from './modele.js';

export const PAGE_KAIST = 'https://erp.kaist.ac.kr/com/lgin/SsoCtr/initExtPageWork.do?link=estblSubjt';
const LISTE = 'https://erp.kaist.ac.kr/sch/sles/SlesseCtr/findAllEstblSubjtList.do';
const LANGUE = 'https://erp.kaist.ac.kr/com/lgin/SsoCtr/executeChangeLocale.do';
/** Printemps et automne 2026, printemps 2027 : les sessions publiées le jour de la collecte. */
export const SESSIONS_KAIST = ['2026-1', '2026-3', '2027-1'];

const PAGE = { _menuId: 'MzMzODYzMjY=', _menuNm: '', _pgmId: 'NzU0MzkyMTUwMjY=' };
const CHAMPS_VIDES = ['subjtCrseDivCd', 'subjcDivCd', 'subjtNm', 'fromCdt', 'toCdt', 'englSubjtYn', 'subjtCd', 'chrgNm', 'fromAtnlcPercpCnt', 'toAtnlcPercpCnt'];

/** Les requêtes que fait la page, une fois ouverte : passer en anglais, puis demander la liste d'une session. */
export const demandeAnglais = (): [string, Record<string, string>] => [LANGUE, { strLocale: 'en', ...PAGE }];
export function demandeListe(session: string): [string, Record<string, string>] {
  const [annee, numero] = session.split('-') as [string, string];
  const criteres = { syy: annee, smtDivCd: numero, deptCd: '806', lwprtInclsYn: '1', ...Object.fromEntries(CHAMPS_VIDES.map((c) => [c, ''])) };
  const champs = Object.entries(criteres).map(([c, v]) => [`@d1#${c}`, v]);
  return [LISTE, { ...PAGE, ...Object.fromEntries(champs), '@d#': '@d1#', '@d1#': 'dmCond', '@d1#tp': 'dm' }];
}

const ligne = z.object({
  subjtCd: z.string().min(1),
  subjtSbtlCd: z.string().nullish(),
  subjtNm: z.string().min(1),
  corseDvclsNo: z.string().nullish(),
  deprtNm: z.string().min(1),
  subjtCrseDivNm: z.string().min(1),
  subjcDivNm: z.string().min(1),
  mtltyRcognSubjcYn: z.string().nullish(),
  englSubjtYn: z.string().nullish(),
  cdt: z.number(),
  lctreHrs: z.number().nullish(),
  experHrs: z.number().nullish(),
});
type Ligne = z.infer<typeof ligne>;
export const lireReponse = (corps: string): Ligne[] => z.object({ dsSles205: z.array(ligne).min(1) }).parse(JSON.parse(corps)).dsSles205;

const NIVEAUX: Record<string, CoursOffre['niveau']> = { Bachelor: 'premier-cycle', 'Master/Doctorate': 'cycles-superieurs' };

/** « Special Topics<Sujet > » devient « Special Topics 〈Sujet〉 », comme les titres des départements ; sans espaces doublés. */
export const titreKaist = (titre: string): string =>
  titre.replace(/\s+/g, ' ').replace(/\s*<\s*(.*?)\s*>/g, ' 〈$1〉').trim();

/** Réunit les sections de chaque cours. `ko` et `en` : la même liste, dans le même ordre, en coréen et en anglais. */
export function lireOffreKaist(listes: readonly { session: string; ko: Ligne[]; en: Ligne[] }[], consulteLe: string): FichierOffre {
  const parId = new Map<string, CoursOffre>();
  for (const { session, ko, en } of listes) {
    if (ko.length !== en.length) throw new Error(`${session} : ${ko.length} sections en coréen, ${en.length} en anglais`);
    en.forEach((l, i) => {
      const originale = ko[i]!;
      if (originale.subjtCd !== l.subjtCd || originale.corseDvclsNo !== l.corseDvclsNo) throw new Error(`${session} : les deux listes diffèrent à ${l.subjtCd}`);
      const niveau = NIVEAUX[l.subjtCrseDivNm];
      if (!niveau) throw new Error(`${l.subjtCd} : cycle inconnu (${l.subjtCrseDivNm})`);
      const id = l.subjtSbtlCd ? `${l.subjtCd}(${l.subjtSbtlCd})` : l.subjtCd;
      const avant = parId.get(id);
      // La session la plus récente l'emporte ; un cours donné par plusieurs programmes garde le premier.
      parId.set(id, {
        id,
        titre: titreKaist(l.subjtNm),
        titreOriginal: titreKaist(originale.subjtNm),
        departement: avant?.departement ?? l.deprtNm.replace(/\s+/g, ' ').trim(),
        niveau,
        deuxCycles: l.mtltyRcognSubjcYn === '1' || (avant?.deuxCycles ?? false),
        type: l.subjcDivNm,
        credits: l.cdt,
        heures: [l.lctreHrs ?? 0, l.experHrs ?? 0],
        sessions: [...new Set([...(avant?.sessions ?? []), session])],
        anglais: l.englSubjtYn === '1' || (avant?.anglais ?? false),
      });
    });
  }
  const cours = [...parId.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
  return { universite: 'kaist-kr', source: { url: PAGE_KAIST, consulteLe }, sessions: listes.map((l) => l.session), cours };
}

/** Pas des cours : un sujet de recherche avec un professeur, un mémoire, un stage. */
const PAS_UN_COURS = /^(Individual Study|Thesis|Internship|Field Practice)/;
/**
 * « Graduate School of Medical Science and Engineering and College of Business, Seoul Campus programs are not opened for
 * exchange students » (fiche d'échange de KAIST, printemps 2026). BIZ : les MBA ; BME : School of Management Engineering.
 */
const FERMES = /^(MSE|BIZ|BME)\./;

/** Un étudiant de bac en échange peut-il le prendre ? Cours de bac, ou de cycles supérieurs marqué « Y ». */
export const ouvertEchangeKaist = (c: CoursOffre): boolean =>
  (c.niveau === 'premier-cycle' || c.deuxCycles) && (c.credits ?? 0) > 0 && !PAS_UN_COURS.test(c.type ?? '') && !FERMES.test(c.id);
