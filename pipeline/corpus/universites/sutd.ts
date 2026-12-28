/**
 * Singapore University of Technology and Design : les pages de cours du site, celles du bac et de chaque département
 * (« pillar »), trouvées par les plans du site. Aucune connexion.
 */
import { complet, Contenus } from '../assembler.js';
import { avancer, type Copies, ouvrirCopies, ouvrirVisite } from '../copies.js';
import type { Cours, Nature } from '../modele.js';
import { motifsDesNoms } from '../nettoyage.js';
import { enLigne, enTexte, nombre, socle } from '../page.js';

const SITE = 'https://www.sutd.edu.sg';
const PARTIES = ['', 'asd/', 'dai/', 'epd/', 'esd/', 'hass/', 'istd/', 'smt/'];

export async function telechargerSutd(): Promise<void> {
  const copies = ouvrirCopies('singapore-university-of-technology-and-design-sg');
  const visite = ouvrirVisite(copies, { delaiMs: 1500 });
  const urls = new Set<string>();
  for (const partie of PARTIES) {
    const plan = await visite.demander(`plan/${partie}`, (f) => f.get(`${SITE}/${partie}course-sitemap.xml`), (c) => c.includes('<urlset'));
    // Les cours de la formation continue (« academy-course ») ne comptent pas pour un diplôme.
    for (const m of plan.corps.toString('utf8').matchAll(/<loc>([^<]*\/course\/[^<]+)<\/loc>/g)) urls.add(m[1]!.trim());
  }
  await avancer('SUTD', [...urls], async (url) => {
    await visite.demander(`cours/${url.slice(SITE.length)}`, (f) => f.get(url), (c) => c.includes('<h1'));
  });
  copies.fermer();
}

const DEPARTEMENTS: Record<string, string> = {
  ASD: 'Architecture and Sustainable Design', DAI: 'Design and Artificial Intelligence', EPD: 'Engineering Product Development', ESD: 'Engineering Systems and Design',
  HASS: 'Humanities, Arts and Social Sciences', ISTD: 'Information Systems Technology and Design', SMT: 'Science, Mathematics and Technology',
};
const RUBRIQUES: [RegExp, Nature | 'professeurs'][] = [
  [/instructor|faculty|lecturer|course lead|taught by|team/, 'professeurs'],
  [/pre-?requisite|requirement/, 'prealables'],
  [/objecti?ves?|0bjectives|outcomes?|goals?|learning aims/, 'objectifs'],
  [/schedule|weekly/, 'horaire'],
  [/grading|assessment|components|evaluation/, 'evaluation'],
  [/text|reference|reading/, 'manuels'],
  [/pedagogy|delivery|format|policies/, 'methode'],
  [/^$|description|overview|topics|syllabus|content|outline|structure|about|what is/, 'description'],
];

export interface PageSutd {
  code: string;
  titre: string;
  credits: number | null;
  textes: { nature: Nature; texte: string }[];
  professeurs: string[];
  departements: string[];
  type: string | null;
  /** Un cours court de la formation continue : il ne compte pas pour un diplôme. */
  continu: boolean;
  superieur: boolean;
}

export function lirePageSutd(html: string): PageSutd | null {
  const m = /^(\d{2}\.\d{3}\s?[A-Z]*)\s+(.+)$/.exec(enLigne(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)?.[1] ?? ''));
  const debut = html.indexOf('</h1>');
  const etiquettes = [...html.matchAll(/data-name="Chip"\s+href="[^"]*\?([a-z-]+)=[^"]*"[^>]*>([\s\S]*?)<\/a>/g)].map((x) => [x[1]!, enLigne(x[2]!)] as const);
  if (!m) return null;
  const corps = html.slice(debut, html.indexOf('id="page-info"', debut) > 0 ? html.indexOf('id="page-info"', debut) : undefined).replace(/<section[^>]*$/, '');
  // Le lien vers le plan complet demande un compte : il ne dit rien du cours.
  const blocs = corps.replace(/<p\b[^>]*>(?:(?!<\/p>)[\s\S])*edimension(?:(?!<\/p>)[\s\S])*<\/p>/gi, '').split(/<h([2-6])\b[^>]*>/);
  const rubriques: { nom: string; texte: string }[] = [{ nom: '', texte: enTexte(blocs[0]!) }];
  for (let i = 1; i < blocs.length; i += 2) {
    const [nom = '', ...reste] = blocs[i + 1]!.split(/<\/h[2-6]>/);
    rubriques.push({ nom: enLigne(nom), texte: enTexte(reste.join(' ')) });
  }
  const textes: PageSutd['textes'] = [];
  for (const { nom, texte } of rubriques) {
    if (/related posts|get in touch|find out more|what’s new|^\d+ credits$|^\d{2}\.\d{3}/i.test(nom)) continue;
    const nature = RUBRIQUES.find(([r]) => r.test(nom.toLowerCase()))?.[1] ?? 'description';
    const propre = texte.replace(/^\s*number of credits:.*$/gim, '').replace(/^.*(?:access to course syllabus|login to the edimension).*$/gim, '').trim();
    if (nature !== 'professeurs' && propre) textes.push({ nature, texte: nature === 'description' && nom && !/^(?:course )?(?:description|overview)$/i.test(nom) ? `${nom}\n${propre}` : propre });
  }
  const de = (cle: string): string[] => etiquettes.filter(([c]) => c === cle).map(([, v]) => v);
  return {
    code: m[1]!.replace(/\s/g, ''), titre: m[2]!, textes, credits: nombre(/(?:number of credits:?\s*(\d+)|\b(\d+)\s+credits\b)/i.exec(enLigne(corps))?.slice(1).find(Boolean)),
    professeurs: [...corps.matchAll(/href="[^"]*\/profile\/[^"]*"[^>]*>([\s\S]*?)<\/a>/g)].map((x) => enLigne(x[1]!)).filter(Boolean),
    departements: de('pillar-cluster').map((d) => DEPARTEMENTS[d] ?? d), type: de('course-type').join(', ') || null,
    continu: de('academy-type-course').length > 0, superieur: /postgraduate (?:course|programme|student)|graduate[- ]level|master of science|MSc\b|PhD students/i.test(enLigne(corps)),
  };
}

export function lireSutd(copies: Copies): Cours[] {
  const pages = copies.toutes('cours/').flatMap((c) => {
    const p = lirePageSutd(c.corps.toString('utf8'));
    return p && !p.continu ? [{ ...p, url: c.url, consulteLe: c.consulteLe }] : [];
  });
  const cours = new Map<string, typeof pages>();
  for (const p of pages) cours.set(p.code, [...(cours.get(p.code) ?? []), p]);
  return [...cours].map(([code, siennes]) => {
    // Un cours a une page générale et parfois une page par département : la plus complète d'abord.
    siennes.sort((a, b) => b.textes.reduce((s, t) => s + t.texte.length, 0) - a.textes.reduce((s, t) => s + t.texte.length, 0));
    const c = siennes[0]!;
    const contenus = new Contenus(motifsDesNoms(siennes.flatMap((p) => p.professeurs)));
    const vues = new Set<string>();
    for (const page of siennes) {
      const p = { session: null, source: page.url, consulteLe: page.consulteLe };
      contenus.nouveauPlan();
      for (const { nature, texte } of page.textes) {
        // La page d'un département répète la page générale à quelques mots près.
        if (page !== c && vues.has(nature)) continue;
        if (nature === 'horaire') contenus.horaire(texte, p);
        else if (nature === 'evaluation') contenus.evaluationLibre(texte, p);
        else contenus.texte(nature, texte, p, 'en');
      }
      for (const { nature } of page.textes) vues.add(nature);
    }
    return complet(
      socle({
        universite: 'singapore-university-of-technology-and-design-sg', cle: code, code, titreEn: c.titre, departement: [...new Set(siennes.flatMap((p) => p.departements))].join(' / ') || null,
        niveau: siennes.some((p) => p.superieur) ? 'mixte' : 'premier-cycle', type: c.type, credits: siennes.map((p) => p.credits).find((n) => n !== null) ?? null, source: c.url, consulteLe: c.consulteLe,
      }),
      contenus,
    );
  });
}
export const professeursSutd = (copies: Copies): string[] => copies.toutes('cours/').flatMap((c) => lirePageSutd(c.corps.toString('utf8'))?.professeurs ?? []);
