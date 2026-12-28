/** Ce que le site lit de l'offre d'une université : les cours qu'un étudiant de bac en échange peut prendre, ou son catalogue si elle ne les dit pas. */
import type { CoursHote, CoursOffert, FichierCoursLibres, Saison } from '../../shared/mvp/index.js';
import type { CoursOffre, FichierOffre, Semblables } from './modele.js';
import { OUVERTS } from './universites/index.js';

/** La règle d'une université dont l'offre est collectée ; sans règle, rien n'est proposé. */
export const ouvertEnEchange = (universite: string): ((c: CoursOffre) => boolean) => OUVERTS[universite] ?? (() => false);

/** Code sans numéro de variante, et sujet : les départements numérotent leurs variantes autrement que la liste officielle. */
function cle(id: string, titre: string): string {
  const sujet = /〈(.*)〉/.exec(titre)?.[1] ?? '';
  return `${id.replace(/\(.*/, '')} ${sujet.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')}`;
}

/** Donne à un cours de l'offre l'identifiant qu'il a déjà ailleurs, s'il y est. */
export function dejaConnus(connus: Iterable<{ id: string; titre: string }>): (c: CoursOffre) => string {
  const ids = new Set<string>();
  const parCle = new Map<string, string>();
  for (const { id, titre } of connus) {
    ids.add(id);
    if (/〈.+〉/.test(titre)) parCle.set(cle(id, titre), id);
  }
  return (c) => (ids.has(c.id) ? c.id : (parCle.get(cle(c.id, c.titre)) ?? c.id));
}

/** « 2026-2027 » : l'année entière, donc aucune saison. */
const SAISONS: Readonly<Record<string, Saison>> = { 1: 'printemps', 3: 'automne' };

export function versCoursLibres(offre: FichierOffre, site: readonly CoursHote[], semblables: Semblables | null): FichierCoursLibres {
  const idDuSite = dejaConnus(site.map((c) => ({ id: c.id, titre: c.titreOriginal ?? c.titre })));
  const parDepartement = new Map<string, CoursOffert[]>();
  for (const c of offre.cours.filter(ouvertEnEchange(offre.universite))) {
    // KAIST écrit « Physics » mais « Department of Mathematical Sciences » : sans ce début, la liste se trie bien.
    const nom = c.departement.replace(/^Department of /, '');
    const lu = semblables?.cours[c.id];
    const publie: CoursOffert = {
      id: idDuSite(c),
      titre: c.titre,
      credits: c.credits,
      heures: c.heures,
      saisons: [...new Set(c.sessions.flatMap((s) => SAISONS[s.slice(5)] ?? []))],
      ...(c.anglais && { anglais: true as const }),
      ...(c.francais && { francais: true as const }),
      ...(c.niveau === 'cycles-superieurs' && { superieur: true as const }),
      ...(lu?.titre === c.titre && { semblables: lu.sigles }),
      ...(c.lien && { lien: c.lien }),
    };
    parDepartement.set(nom, [...(parDepartement.get(nom) ?? []), publie]);
  }
  const verifier = offre.catalogue?.verifier ?? offre.regle?.url;
  return {
    universite: offre.universite,
    source: offre.source,
    ...(offre.catalogue && { catalogue: { ...offre.catalogue, ...(verifier && { verifier }) } }),
    sessions: offre.sessions,
    departements: [...parDepartement].sort(([a], [b]) => a.localeCompare(b, 'en')).map(([nom, cours]) => ({ nom, cours })),
  };
}
