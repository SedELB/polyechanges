import { useId, useState } from 'react';
import { copyText } from '../../components/ContractDraft';
import { isEmptySelection, shareUrl, type SharedSelection } from '../../logic/share/selection';
import './partage.css';

export const SHARE_LABEL = 'Copier le lien de ma sélection';
export const SHARE_HINT =
  'Le lien ne contient que le pays, le trimestre, les cours de Poly et les universités gardées : aucune donnée personnelle, ni les cours ajoutés à la main.';
export const SHARE_COPIED = 'Lien copié.';
export const SHARE_FAILED = 'Copie impossible : sélectionne le lien ci-dessous pour le copier.';
export const SHARE_FIELD_LABEL = 'Lien de ta sélection';

/**
 * « Copier le lien de ma sélection » : copie l’adresse qui rouvre la sélection dans l’outil (`toolPath`, le chemin de
 * la page de l’outil), annonce le résultat et rappelle ce que contient le lien ; si la copie échoue, le lien s’affiche
 * dans un champ à copier à la main. Rien quand la sélection est vide.
 *
 * Rend ses éléments sans enveloppe : à placer dans une rangée flexible qui passe à la ligne, où le rappel et le champ
 * prennent toute la largeur (`.results__actions`, `.choices__actions`).
 */
export function ShareLink({ selection, toolPath }: { selection: SharedSelection; toolPath: string }) {
  const id = useId();
  const [copy, setCopy] = useState<{ url: string; ok: boolean } | null>(null);

  if (isEmptySelection(selection)) return null;

  const url = shareUrl(window.location, toolPath, selection);
  // Le résultat de la copie ne vaut que pour le lien copié : il s’efface quand la sélection change.
  const outcome = copy?.url === url ? copy : null;
  const hintId = `${id}-rappel`;
  const fieldId = `${id}-lien`;

  const onCopy = async () => {
    try {
      await copyText(url);
      setCopy({ url, ok: true });
    } catch {
      setCopy({ url, ok: false });
    }
  };

  return (
    <>
      <button type="button" className="btn btn--secondary outil-lien__bouton" aria-describedby={hintId} onClick={onCopy}>
        <svg
          className="outil-lien__icone"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          focusable="false"
        >
          <path d="M8.5 11.5a3.5 3.5 0 0 0 5 0l2.5-2.5a3.5 3.5 0 0 0-5-5l-1 1" />
          <path d="M11.5 8.5a3.5 3.5 0 0 0-5 0L4 11a3.5 3.5 0 0 0 5 5l1-1" />
        </svg>
        {SHARE_LABEL}
      </button>
      <p role="status" className="outil-lien__etat" data-state={outcome ? (outcome.ok ? 'ok' : 'echec') : undefined}>
        {outcome?.ok && (
          <svg
            className="outil-lien__coche"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="m5 10.5 3.25 3.25L15 7" />
          </svg>
        )}
        {outcome ? (outcome.ok ? SHARE_COPIED : SHARE_FAILED) : null}
      </p>
      <p id={hintId} className="small outil-lien__rappel">
        {SHARE_HINT}
      </p>
      {outcome && !outcome.ok && (
        <p className="outil-lien__manuel">
          <label htmlFor={fieldId}>{SHARE_FIELD_LABEL}</label>
          <input id={fieldId} type="text" readOnly value={url} onFocus={(event) => event.currentTarget.select()} />
        </p>
      )}
    </>
  );
}
