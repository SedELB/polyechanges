/** Técnico Lisboa (IST) : l'interface publique de Fenix, tous les programmes de 2026-2027 puis une fiche par cours. */
import { avancer, type Copies, ouvrirCopies, ouvrirVisite } from '../copies.js';
import { type Champ, ficheDeCours, nomsDe, sansDoublon } from '../fiche.js';
import type { Cours } from '../modele.js';
import { enLigne, enTexte, nombre } from '../page.js';

const ID = 'tecnico-lisboa-ist-pt';
const API = 'https://fenix.tecnico.ulisboa.pt/api/fenix/v1';
const ANNEE = '2026/2027';
const json = (c: string): boolean => /^\s*[[{]/.test(c) && /[\]}]\s*$/.test(c);

export interface CoursDuProgramme { id: string; acronym: string; name: string; credits: string; academicTerm: string }
export async function telechargerIst(): Promise<void> {
  const copies = ouvrirCopies(ID);
  const visite = ouvrirVisite(copies, { delaiMs: 3000 });
  const programmes = JSON.parse((await visite.demander('programmes', (f) => f.get(`${API}/degrees?academicTerm=${ANNEE}&lang=en-GB`), json)).corps.toString('utf8')) as { id: string }[];
  await avancer('IST programmes', programmes, async ({ id }) => {
    await visite.demander(`programme/${id}`, (f) => f.get(`${API}/degrees/${id}/courses?academicTerm=${ANNEE}&lang=en-GB`), json);
  });
  const cours = coursDesProgrammes(copies);
  await avancer('IST cours', [...cours.keys()], async (id) => {
    await visite.demander(`cours/${id}`, (f) => f.get(`${API}/courses/${id}?lang=en-GB`), json);
  });
  copies.fermer();
}
export function coursDesProgrammes(copies: Copies): Map<string, { cours: CoursDuProgramme; programmes: string[] }> {
  const cours = new Map<string, { cours: CoursDuProgramme; programmes: string[] }>();
  for (const { cle, corps } of copies.toutes('programme/')) {
    for (const c of JSON.parse(corps.toString('utf8')) as CoursDuProgramme[]) {
      const deja = cours.get(c.id);
      if (deja) deja.programmes.push(cle.slice(10));
      else cours.set(c.id, { cours: c, programmes: [cle.slice(10)] });
    }
  }
  return cours;
}

interface FicheIst { evaluationMethod?: string; competences?: { program?: string; objectives?: string; bibliographicReferences?: { title?: string; author?: string; type?: string }[]; degrees?: unknown }[]; teachers?: { name: string }[] }
/** Licence ou maîtrise, d'après les programmes qui offrent le cours. L'interface ne dit pas la langue : la page de l'école promet l'anglais dès qu'un étudiant en échange est inscrit, ce qui n'est pas noté ici comme un fait. */
export function lireIst(copies: Copies): Cours[] {
  const programmes = new Map((JSON.parse(copies.lire('programmes')?.corps.toString('utf8') ?? '[]') as { id: string; typeName?: string; type?: string; name?: string }[]).map((p) => [p.id, p]));
  return sansDoublon([...coursDesProgrammes(copies)].map(([id, { cours, programmes: ids }]) => {
    const copie = copies.lire(`cours/${id}`);
    const f = copie ? (JSON.parse(copie.corps.toString('utf8')) as FicheIst) : {};
    const parts = new Map<Champ, string>();
    const mettre = (champ: Champ, t: string | undefined): void => {
      const net = enTexte(t ?? '');
      if (net) parts.set(champ, net);
    };
    mettre('description', f.competences?.map((c) => c.program).find(Boolean));
    mettre('objectifs', f.competences?.map((c) => c.objectives).find(Boolean));
    mettre('evaluation', f.evaluationMethod);
    mettre('manuels', f.competences?.flatMap((c) => c.bibliographicReferences ?? []).map((b) => [b.title, b.author].filter(Boolean).join(', ')).join('\n'));
    const types = ids.map((p) => `${programmes.get(p)?.typeName ?? ''} ${programmes.get(p)?.type ?? ''}`).join(' ');
    const [bac, maitrise] = [/Bologna Degree/.test(types), /Master|Advanced/.test(types)];
    const session = /^1/.test(cours.academicTerm) ? '2026-3' : '2027-1';
    return ficheDeCours(
      { universite: ID, code: cours.acronym, titreEn: enLigne(cours.name), departement: programmes.get(ids[0]!)?.name ?? null, credits: nombre(cours.credits), niveau: bac === maitrise ? 'mixte' : bac ? 'premier-cycle' : 'cycles-superieurs', offres: [{ session, sections: 1, sectionsEnAnglais: null }] },
      parts, { url: `${API}/courses/${id}?lang=en-GB`, consulteLe: copie?.consulteLe ?? copies.lire(`programme/${ids[0]}`)!.consulteLe }, 'pt',
    );
  }));
}
export const professeursIst = (copies: Copies): string[] => copies.toutes('cours/').flatMap((c) => ((JSON.parse(c.corps.toString('utf8')) as FicheIst).teachers ?? []).flatMap((t) => nomsDe(t.name)));
