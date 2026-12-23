import type { Exigence } from '@shared/mvp';
import type { Mode } from '../parcours/parcours';
import { type Avertissement, type ExigenceManquante, texteExigence } from './regles';

export const NOM_MODE: Record<Mode, string> = { complete: 'Déjà complété', echange: 'À faire en échange' };

const phrase = (nom: string, exigences: readonly Exigence[]): string =>
  exigences.length > 0 ? `${nom} : ${exigences.map(texteExigence).join(' et ')}` : '';

/** Préalables et corequis en toutes lettres ; vide si le cours n'en a pas. */
export function phraseExigences(cours: { prealables: readonly Exigence[]; corequis: readonly Exigence[] }): string {
  return [phrase('Préalable', cours.prealables), phrase('Corequis', cours.corequis)].filter(Boolean).join('. ');
}

/** Un préalable doit être « Déjà complété » ; un corequis aussi pour un cours déjà complété, sinon coché. */
function texteManquante(m: ExigenceManquante, mode: Mode): string {
  if (m.exigence.type === 'credits') return `préalable de ${m.exigence.credits} crédits « Déjà complétés » pas atteint`;
  const nom = texteExigence(m.exigence);
  if (m.genre === 'prealable') return `préalable ${nom} pas « Déjà complété »`;
  return mode === 'complete' ? `corequis ${nom} pas « Déjà complété »` : `corequis ${nom} pas coché aussi`;
}

export function texteAvertissement(a: Avertissement): string {
  return a.manquantes.map((m) => texteManquante(m, a.mode)).join(' ; ');
}
