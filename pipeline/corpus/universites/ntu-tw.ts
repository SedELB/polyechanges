/**
 * National Taiwan University : la recherche publique de cours (nol.ntu.edu.tw), en chinois et en anglais. Les pages de plan
 * demandent de ne pas copier leurs textes sans permission : seuls les faits de la liste sont lus.
 */
import { complet, Contenus, offresDe, regrouper } from '../assembler.js';
import { avancer, type Copies, ouvrirCopies, ouvrirVisite } from '../copies.js';
import type { Cours, Niveau } from '../modele.js';
import { enLigne, nombre, socle } from '../page.js';

const RECHERCHE = 'https://nol.ntu.edu.tw/nol/coursesearch/search_result.php';
/** « 114-2 » = printemps 2026 ; « 115-1 » = automne 2026. */
export const SEMESTRES = ['115-1', '114-2', '114-1'];
const PAR_PAGE = 150;
export const totalDe = (html: string): number => Number(/(\d+)\s*<\/b>\s*<\/font>\s*courses found/.exec(html)?.[1] ?? 0);

export async function telechargerNtuTw(): Promise<void> {
  const copies = ouvrirCopies('ntu-tw');
  const visite = ouvrirVisite(copies, {});
  for (const s of SEMESTRES) {
    const page = (langue: 'EN' | 'CH', debut: number): ReturnType<typeof visite.demander> =>
      visite.demander(
        `liste/${langue}/${s}/${String(debut).padStart(6, '0')}`,
        (f) => f.get(`${RECHERCHE}?lang=${langue}&cstype=1&csname=&alltime=yes&allproced=yes&page_cnt=${PAR_PAGE}&current_sem=${s}&startrec=${debut}`),
        (c) => c.includes('print_table.php'),
      );
    const total = totalDe((await page('EN', 0)).corps.toString('utf8'));
    const debuts = Array.from({ length: Math.ceil(total / PAR_PAGE) }, (_, i) => i * PAR_PAGE);
    await avancer(`NTU Taïwan ${s}`, debuts, async (d) => {
      await page('EN', d);
      await page('CH', d);
    });
  }
  copies.fermer();
}

export interface RangeeNtuTw {
  numero: string;
  departement: string;
  code: string;
  titre: string;
  credits: number | null;
  identite: string;
  type: string;
  anglais: boolean;
}
/** Une rangée par section ; la colonne du professeur n'est pas lue. Les deux langues ont les mêmes colonnes. */
export function rangeesDe(html: string): RangeeNtuTw[] {
  return html.split(/<tr\b[^>]*>/i).slice(1).flatMap((r) => {
    const c = r.split(/<td\b[^>]*>/i).slice(1);
    if (c.length < 17) return [];
    const t = (i: number): string => enLigne(c[i]!);
    const [numero, code] = [t(0), t(2)];
    if (!/^\d+$/.test(numero) || !code) return [];
    return [{ numero, code, departement: t(1), titre: t(4), credits: nombre(t(6)), identite: t(7), type: t(9), anglais: /conducted in English|以英語授課/i.test(t(15)) }];
  });
}
/** Règlement du choix de cours (annexe II) : 1000 à 6999 au bac, 7000 et plus aux cycles supérieurs ; « U » : ouvert aux deux. */
const cycle = (code: string, identite: string): Niveau | null => {
  const milliers = Number(/(\d)\d{3}[A-Z]?$/.exec(code)?.[1] ?? 0);
  return milliers < 1 || milliers > 8 ? null : milliers >= 7 ? 'cycles-superieurs' : /\sU/.test(identite) ? 'mixte' : 'premier-cycle';
};
const enTitre = (t: string): string =>
  t.toLowerCase().replace(/^(department of )+/, 'department of ').replace(/(?<!['’"])\b[a-z]+/g, (mot, i: number) => (i > 0 && /^(of|and|in|for|the|on|with)$/.test(mot) ? mot : mot[0]!.toUpperCase() + mot.slice(1)));

export function lireNtuTw(copies: Copies): Cours[] {
  const chinois = new Map<string, RangeeNtuTw>();
  for (const c of copies.toutes('liste/CH/')) for (const r of rangeesDe(c.corps.toString('utf8'))) chinois.set(`${c.cle.split('/')[2]} ${r.numero}`, r);
  const sections = copies.toutes('liste/EN/').flatMap((c) => {
    const s = c.cle.split('/')[2]!;
    // « 114-1 » : automne 2025 ; « 114-2 » : printemps 2026.
    const annee = Number(s.slice(0, 3)) + 1911;
    const session = s.endsWith('-1') ? `${annee}-3` : `${annee + 1}-1`;
    return rangeesDe(c.corps.toString('utf8')).flatMap((r) => {
      const niveau = cycle(r.code, r.identite);
      return niveau ? [{ ...r, niveau, session, zh: chinois.get(`${s} ${r.numero}`), url: c.url, consulteLe: c.consulteLe }] : [];
    });
  });
  return [...regrouper(sections, (r) => ({ code: r.code, titre: r.zh?.titre || r.titre, session: r.session }))].map(([cle, siennes]) => {
    const s = siennes[0]!;
    return complet(
      socle({
        universite: 'ntu-tw', cle, code: s.code, codeAncien: s.identite || null, titreOriginal: s.zh?.titre ?? null, titreEn: s.titre || null, departement: enTitre(s.departement) || null,
        departementOriginal: s.zh?.departement || null, niveau: s.niveau, type: s.type || null, credits: s.credits, offres: offresDe(siennes, (x) => ({ session: x.session, anglais: x.anglais })),
        source: s.url, consulteLe: s.consulteLe,
      }),
      new Contenus([]),
    );
  });
}
