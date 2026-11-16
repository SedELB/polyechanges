import { useRef } from 'react';
import { MAIN_ID } from '../../shell/SiteShell';
import type { SharedNotice } from './useSharedLink';
import './partage.css';

export const OPENED_TITLE = 'Sélection partagée ouverte';
export const IGNORED_TITLE = 'Lien non repris';
export const UNCHANGED_TEXT = 'Ta sélection n’a pas changé.';
export const RESTORE_LABEL = 'Reprendre mes universités';

/** « A », « A et B », « A, B et C ». */
function joinFr(items: readonly string[]): string {
  return items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} et ${items.at(-1)}`;
}

/** Valeurs d’un lien laissées de côté, au singulier ou au pluriel. */
export function droppedText(dropped: readonly string[]): string {
  const values = dropped.join(', ');
  return dropped.length > 1
    ? `Valeurs du lien non reprises (inconnues, non admissibles ou en trop) : ${values}.`
    : `Valeur du lien non reprise (inconnue, non admissible ou en trop) : ${values}.`;
}

/** Universités gardées remplacées par celles du lien, puis reprises. */
export function replacedText(names: readonly string[], restored: boolean): string {
  return restored
    ? `Tes universités gardées sont rétablies : ${joinFr(names)}.`
    : `Les universités gardées sont maintenant celles du lien. Les tiennes : ${joinFr(names)}.`;
}

function NoticeIcon({ warning }: { warning: boolean }) {
  return (
    <svg
      className="outil-avis__icone"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {warning ? (
        <>
          <path d="M10 2.75 18.25 17H1.75z" />
          <path d="M10 8v4M10 14.5v.01" />
        </>
      ) : (
        <>
          <circle cx="10" cy="10" r="8.25" />
          <path d="M10 9v5M10 6.25v.01" />
        </>
      )}
    </svg>
  );
}

/**
 * Avis d’un lien de partage ouvert : sélection reprise, valeurs laissées de côté, universités gardées remplacées (et
 * leur reprise). La zone annoncée (`role="status"`) est toujours présente, vide et sans place quand l’avis est fermé :
 * un lien ouvert page affichée est annoncé. Les boutons restent hors de la zone annoncée.
 */
export function SharedLinkNotice({
  notice,
  onRestore,
  onDismiss,
}: {
  notice: SharedNotice | null;
  onRestore: () => void;
  onDismiss: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const warning = notice?.kind === 'non-reprise';

  const restore = () => {
    onRestore();
    // Le bouton de reprise disparaît : le focus passe à « Fermer », dans le même avis.
    closeRef.current?.focus();
  };

  const dismiss = () => {
    onDismiss();
    // L’avis disparaît : le focus revient au début du contenu.
    document.getElementById(MAIN_ID)?.focus({ preventScroll: true });
  };

  return (
    <div className="outil-avis" data-open={notice ? '' : undefined} data-tone={warning ? 'warning' : 'info'}>
      {notice && <NoticeIcon warning={warning} />}
      <div role="status" className="outil-avis__texte">
        {notice && (
          <>
            <p className="outil-avis__titre">{notice.kind === 'ouverte' ? OPENED_TITLE : IGNORED_TITLE}</p>
            {notice.summary && <p className="outil-avis__resume">{notice.summary}</p>}
            {notice.replaced && <p>{replacedText(notice.replaced.names, notice.restored)}</p>}
            {notice.dropped.length > 0 && <p className="small">{droppedText(notice.dropped)}</p>}
            {notice.kind === 'non-reprise' && <p>{UNCHANGED_TEXT}</p>}
          </>
        )}
      </div>
      {notice && (
        <div className="outil-avis__actions">
          {notice.replaced && !notice.restored && (
            <button type="button" className="btn btn--secondary btn--sm" onClick={restore}>
              {RESTORE_LABEL}
            </button>
          )}
          <button ref={closeRef} type="button" className="btn btn--ghost btn--sm" aria-label="Fermer l’avis" onClick={dismiss}>
            Fermer
          </button>
        </div>
      )}
    </div>
  );
}
