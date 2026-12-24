import type { ChoixGrille, Profil, Retenus } from '../parcours/parcours';

/**
 * Un plan dans une adresse : la grille, les cours en échange, l'université et les cours retenus. Ni coordonnées, ni cours
 * déjà complétés. Il est écrit après le « # » : le serveur du site ne le reçoit jamais.
 */
export interface Plan {
  profil: { programme: string; cohorte: string; concentration: string };
  aFaireEnEchange: string[];
  auChoix: Record<string, string[]>;
  orientation: string | null;
  universite: string;
  retenus: Retenus;
}

/** Le plan de l'étudiant, ou `null` s'il n'est pas encore assez avancé pour être montré. */
export function planDe(profil: Profil, choix: ChoixGrille, universite: string | null, retenus: Retenus): Plan | null {
  const { programme, cohorte, concentration } = profil;
  if (!programme || !cohorte || !concentration || !universite) return null;
  const enEchange = new Set(choix.aFaireEnEchange);
  const auChoix = Object.entries(choix.auChoix ?? {})
    .map(([c, l]) => [c, l.map((s) => (enEchange.has(s) ? s : ''))] as const)
    .filter(([, l]) => l.some(Boolean));
  return {
    profil: { programme, cohorte, concentration },
    aFaireEnEchange: [...enEchange],
    auChoix: Object.fromEntries(auChoix),
    orientation: choix.orientation ?? null,
    universite,
    retenus: Object.fromEntries(Object.entries(retenus).filter(([s]) => enEchange.has(s))),
  };
}

/** Texte → base64 d'adresse (sans « + », « / » ni « = »). */
export function coder(plan: Plan): string {
  const octets = new TextEncoder().encode(JSON.stringify(plan));
  return btoa(String.fromCharCode(...octets)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

/** Ces textes servent d'adresses de fichiers : lettres, chiffres, point, tiret. */
const NOM = /^[\p{L}\p{N}][\p{L}\p{N}._-]{0,150}$/u;
const estNom = (v: unknown): v is string => typeof v === 'string' && NOM.test(v) && !v.includes('..');
const estTexte = (v: unknown): v is string => typeof v === 'string' && v.length <= 200;
const estListe = (v: unknown): v is string[] => Array.isArray(v) && v.length <= 60 && v.every(estTexte);
const estTable = <T>(v: unknown, valeur: (x: unknown) => x is T): v is Record<string, T> =>
  !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length <= 60 && Object.values(v).every(valeur);

/** Relit un plan ; `null` si le lien est abîmé ou ne vient pas du site. */
export function decoder(code: string): Plan | null {
  try {
    const octets = Uint8Array.from(atob(code.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
    const o = JSON.parse(new TextDecoder().decode(octets)) as Record<string, unknown> | null;
    const p = o?.['profil'] as Record<string, unknown> | undefined;
    if (!o || !p || !estNom(p['programme']) || !estNom(p['cohorte']) || !estNom(p['concentration']) || !estNom(o['universite'])) return null;
    const { aFaireEnEchange, auChoix, orientation, retenus, universite } = o;
    if (!estListe(aFaireEnEchange) || !estTable(auChoix, estListe) || !estTable(retenus, estTexte)) return null;
    return {
      profil: { programme: p['programme'], cohorte: p['cohorte'], concentration: p['concentration'] },
      aFaireEnEchange,
      auChoix,
      orientation: estTexte(orientation) ? orientation : null,
      universite: universite as string,
      retenus,
    };
  } catch {
    return null;
  }
}
