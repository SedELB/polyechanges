/** IIT Delhi : le programme officiel (curriculum.iitd.ac.in), unité par unité, avec la description de chaque cours. */
import { complet, Contenus } from '../assembler.js';
import { avancer, type Copies, ouvrirCopies, ouvrirVisite } from '../copies.js';
import type { Cours } from '../modele.js';
import { enLigne, enTexte, nombre, socle } from '../page.js';

const SITE = 'https://curriculum.iitd.ac.in';

export async function telechargerIitDelhi(): Promise<void> {
  const copies = ouvrirCopies('indian-institute-of-technology-delhi-iit-delhi-in');
  const visite = ouvrirVisite(copies, {});
  const accueil = await visite.demander('accueil', (f) => f.get(`${SITE}/`), (c) => c.includes('id="au"'));
  const unites = [...(/<select[^>]*id="au"[\s\S]*?<\/select>/.exec(accueil.corps.toString('utf8'))?.[0] ?? '').matchAll(/value=["']?([A-Z]+)/g)].map((m) => m[1]!);
  await avancer('IIT Delhi', unites, async (u) => {
    await visite.demander(`unite/${u}`, (f) => f.get(`${SITE}/coursesbyau.php?au=${u}`), (c) => /<\/html>/i.test(c));
  });
  copies.fermer();
}

/** « 4.00 credits (3.0-0.0-2.0) » : cours, travaux dirigés, laboratoire ; puis « Preclusions: … » (cours qui se recoupent) et « Pre-requisites: … ». */
export function lireUnite(html: string): { code: string; titre: string; credits: number | null; heures: [number, number, number] | null; contenu: string; acquis: string; prealables: string; recoupe: string }[] {
  return html.split(/<h4 id="/).slice(1).flatMap((bloc) => {
    const m = /^([A-Z]{3}\d{4})[^>]*>\s*[A-Z]{3}\d{4}:\s*([^<]+)/.exec(bloc);
    if (!m) return [];
    const partie = (classe: string): string => new RegExp(`<div class="${classe}">([\\s\\S]*?)</div>`).exec(bloc)?.[1] ?? '';
    const charge = /([\d.]+)\s*credits?\s*\(([\d.]+)-([\d.]+)-([\d.]+)\)/.exec(enLigne(partie('csub')));
    const ligne = (etiquette: string): string => new RegExp(`${etiquette}:([^<]*)`, 'i').exec(partie('csub'))?.[1]?.trim() ?? '';
    return [{
      code: m[1]!, titre: enLigne(m[2]!), credits: nombre(charge?.[1]), heures: charge ? [Number(charge[2]), Number(charge[3]), Number(charge[4])] as [number, number, number] : null,
      contenu: enTexte(partie('cct')), acquis: enTexte(partie('cclo')).replace(/^On successful completion of the course, a student will be able to:\s*/i, ''),
      prealables: enLigne(ligne('Pre-requisites')), recoupe: enLigne(ligne('Preclusions')),
    }];
  });
}

/** Le premier chiffre du code donne le cycle (« Courses of Study 2025-2026 », 2.1) : 1 à 4 au bac, 5 et plus aux cycles supérieurs. */
export function lireIitDelhi(copies: Copies): Cours[] {
  const accueil = /<select[^>]*id="au"[\s\S]*?<\/select>/.exec(copies.lire('accueil')?.corps.toString('utf8') ?? '')?.[0] ?? '';
  const unites = new Map([...accueil.matchAll(/<option[^>]*value=["']?([A-Z]+)["']?[^>]*>([^<]+)/g)].map((m) => [m[1]!, enLigne(m[2]!)]));
  const cours = new Map<string, Cours>();
  for (const { cle, corps, url, consulteLe } of copies.toutes('unite/')) {
    for (const c of lireUnite(corps.toString('utf8'))) {
      if (cours.has(c.code)) continue;
      const contenus = new Contenus([]);
      const p = { session: null, source: url, consulteLe };
      contenus.texte('description', c.contenu, p, 'en');
      contenus.texte('objectifs', c.acquis, p, 'en');
      contenus.texte('prealables', c.prealables, p, 'en');
      contenus.texte('notes', c.recoupe && `Overlaps with: ${c.recoupe}`, p, 'en');
      cours.set(c.code, complet(
        socle({
          universite: 'indian-institute-of-technology-delhi-iit-delhi-in', cle: c.code, code: c.code, titreEn: c.titre, niveau: Number(c.code[3]) <= 4 ? 'premier-cycle' : 'cycles-superieurs',
          departement: unites.get(cle.slice(6)) ?? null, credits: c.credits, heuresCours: c.heures ? c.heures[0] + c.heures[1] : null, heuresLabo: c.heures?.[2] ?? null, source: url, consulteLe,
        }),
        contenus,
      ));
    }
  }
  return [...cours.values()];
}
