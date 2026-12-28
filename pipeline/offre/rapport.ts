/** `data/offre/README.md` : le tableau et une section par université, écrits à partir des lecteurs et des données. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { FICHIERS, type Universite } from '../../shared/mvp/index.js';
import { DOSSIER_SORTIE } from '../mvp/config.js';
import { DOSSIER_OFFRE, type FichierOffre, lireOffre, type Preuve, universitesOffre } from './modele.js';
import { UNIVERSITES } from './universites/index.js';

export const RAPPORT = join(DOSSIER_OFFRE, 'README.md');

/** Les universités dont aucune liste complète n'a pu être lue, avec ce qui a été essayé. */
const impossibles = z.array(z.strictObject({ universite: z.string().min(1), adresses: z.array(z.url()).min(1), consulteLe: z.iso.date(), raison: z.string().min(1) }));
export type Impossible = z.infer<typeof impossibles>[number];
export function lireImpossibles(): Impossible[] {
  const chemin = join(DOSSIER_OFFRE, 'impossibles.json');
  return existsSync(chemin) ? impossibles.parse(JSON.parse(readFileSync(chemin, 'utf8'))) : [];
}

const nomDe = new Map((JSON.parse(readFileSync(join(DOSSIER_SORTIE, FICHIERS.universites()), 'utf8')) as Universite[]).map((u) => [u.id, u.nom]));
const mille = (n: number): string => n.toLocaleString('fr-CA').replace(/\s/g, ' ');
const jour = (iso: string): string => new Date(iso).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Toronto' });
export const nomSession = (s: string): string =>
  s.endsWith('-1') ? `printemps ${s.slice(0, 4)}` : s.endsWith('-3') ? `automne ${s.slice(0, 4)}` : `année ${s}`;
const citer = (p: Preuve): string => `« ${p.texte} » ([page officielle](${p.url}), lue le ${jour(p.consulteLe)}).`;

function section(id: string, offre: FichierOffre): string {
  const u = UNIVERSITES[id]!;
  return [
    `### ${nomDe.get(id) ?? id}`,
    offre.catalogue
      ? `${u.portee} [Catalogue officiel](${offre.source.url})${offre.catalogue.annees ? ` : ${offre.catalogue.annees}` : ''} ; lu le ${jour(offre.source.consulteLe)}.`
      : `${u.portee} [Liste officielle](${offre.source.url}) : ${offre.sessions.map(nomSession).join(', ')} ; lue le ${jour(offre.source.consulteLe)}.`,
    `- **Qui peut les prendre :** ${[
      ...(offre.catalogue ? ['non confirmé, et le site le dit : aucune liste des cours ouverts aux échanges n’a pu être lue.'] : []),
      ...(offre.regle ? [citer(offre.regle)] : offre.catalogue ? [] : ["aucune règle publiée n'a été trouvée : seuls les cours de bac sont proposés."]),
    ].join(' ')}`,
    ...(offre.langue ? [`- **Langue :** ${citer(offre.langue)}`] : []),
    `- **Ce qui manque :** ${u.manque}`,
  ].join('\n');
}

/** Les morceaux écrits par la commande ; le reste du fichier s'écrit à la main. */
export function blocs(): Record<string, string> {
  const ids = universitesOffre();
  const lues = ids.map((id) => ({ id, offre: lireOffre(id)! }));
  const non = lireImpossibles();
  return {
    tableau: [
      '| Université | Fichier | Cours | Proposés sur le site |',
      '|---|---|---:|---:|',
      ...lues.map(({ id, offre }) => `| ${nomDe.get(id) ?? id} | \`${id}.json\` | ${mille(offre.cours.length)} | ${mille(offre.cours.filter(UNIVERSITES[id]!.ouvert).length)}${offre.catalogue ? ', non confirmés' : ''} |`),
    ].join('\n'),
    // KAIST a sa propre section, écrite à la main.
    universites: lues.filter(({ id }) => id !== 'kaist-kr').map(({ id, offre }) => section(id, offre)).join('\n\n'),
    impossibles: non.length
      ? ['| Université | Ce qui bloque | Adresses essayées |', '|---|---|---|', ...non.map((x) => `| ${nomDe.get(x.universite) ?? x.universite} | ${x.raison} (${jour(`${x.consulteLe}T12:00:00Z`)}) | ${x.adresses.map((a) => `<${a}>`).join(' ')} |`)].join('\n')
      : 'Aucune pour l’instant.',
  };
}

export function rapportAJour(texte: string): string {
  return Object.entries(blocs()).reduce((t, [nom, contenu]) => {
    const [debut, fin] = [`<!-- ${nom} : écrit par npm run offre -->`, `<!-- fin ${nom} -->`];
    const [i, j] = [t.indexOf(debut), t.indexOf(fin)];
    if (i < 0 || j < i) throw new Error(`${RAPPORT} : il manque les repères de « ${nom} »`);
    return `${t.slice(0, i + debut.length)}\n${contenu}\n${t.slice(j)}`;
  }, texte);
}
