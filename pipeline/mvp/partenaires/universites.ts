import { readFileSync } from 'node:fs';
import { z } from 'zod';
import type { FicheMoveOn, ProgrammesOfferts, Source, TexteSource, Universite } from '../../../shared/mvp/index.js';
import { splitPrograms } from '../../partners/moveOnDashboard.js';

/**
 * Universités partenaires, depuis data/mvp/partenaires.json (faits déjà sourcés : MoveOn pour les textes de la
 * fiche, Wikipédia pour les coordonnées). Les textes MoveOn sont repris tels quels, chacun avec sa propre source.
 * Rien de nominatif : ni contact d'échange ni commentaires libres ne sont repris.
 */
const provenance = z.object({ url: z.string().url(), retrievedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T/) });

const schema = z.array(
  z.object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    name: z.string().min(1),
    countryCode: z.string().regex(/^[A-Z]{2}$/),
    lat: z.number().nullable(),
    lng: z.number().nullable(),
    exchange: z
      .object({
        places: z.string().nullable(),
        applications: z.string().nullable(),
        gpa: z.string().nullable(),
        languageRequirements: z.string().nullable(),
        programs: z.string().nullable(),
      })
      .nullable(),
    provenance: z.record(z.string(), provenance),
  }),
);

type Brute = z.infer<typeof schema>[number];

const source = (p: z.infer<typeof provenance>): Source => ({ url: p.url, consulteLe: p.retrievedAt });

function texte(u: Brute, champ: 'places' | 'applications' | 'gpa' | 'languageRequirements' | 'programs'): TexteSource | null {
  const valeur = u.exchange?.[champ] ?? null;
  if (valeur === null) return null;
  const p = u.provenance[`exchange.${champ}`];
  if (!p) throw new Error(`${u.id} : texte MoveOn « ${champ} » sans source`);
  return { texte: valeur, source: source(p) };
}

/** MoveOn sépare les programmes par « || ». */
function programmes(u: Brute): ProgrammesOfferts | null {
  const liste = texte(u, 'programs');
  return liste && { noms: splitPrograms(liste.texte), source: liste.source };
}

/** MoveOn écrit « 0.0 / 0.0 » quand il n'a pas de position : ce n'est pas un lieu. */
function coordonnees(u: Brute): Universite['coordonnees'] {
  const p = u.provenance['coordinates'];
  if (u.lat === null || u.lng === null || !p || (u.lat === 0 && u.lng === 0)) return null;
  return { lat: u.lat, lng: u.lng, source: source(p) };
}

export function versUniversites(json: unknown): Universite[] {
  const toutes = schema.parse(json);
  if (new Set(toutes.map((u) => u.id)).size !== toutes.length) throw new Error('Une université est présente deux fois');
  return toutes.map((u) => {
    const moveOn: FicheMoveOn = {
      programmes: programmes(u),
      places: texte(u, 'places'),
      gpa: texte(u, 'gpa'),
      tests: texte(u, 'languageRequirements'),
      candidats: texte(u, 'applications'),
    };
    return { id: u.id, nom: u.name, pays: u.countryCode, coordonnees: coordonnees(u), moveOn };
  });
}

export function lireUniversites(chemin: string): Universite[] {
  return versUniversites(JSON.parse(readFileSync(chemin, 'utf8')));
}
