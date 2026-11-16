import { useLayoutEffect, useRef, useState } from 'react';
import type { SiteData } from '../../../../shared/siteData';
import { loadManual, saveManual } from '../../logic/choices';
import type { ManualEntry } from '../../logic/contract';
import { navigate, useLocation } from '../../router';
import { useToolState } from '../../toolState';
import { droppedLabels, readSharedLink, selectionSummary, universityNames } from './sharedLink';

/** Avis montré après l’ouverture d’un lien de partage. */
export interface SharedNotice {
  /** `ouverte` : la sélection du lien est appliquée ; `non-reprise` : aucune valeur du lien n’existe dans les données. */
  kind: 'ouverte' | 'non-reprise';
  /** Résumé de la sélection ouverte (`selectionSummary`). */
  summary: string | null;
  /** Valeurs du lien laissées de côté, telles qu’affichées (`droppedLabels`). */
  dropped: string[];
  /** Universités gardées avant le lien et remplacées par les siennes, avec les cours ajoutés à la main à ce moment. */
  replaced: { ids: string[]; names: string[]; manual: Record<string, ManualEntry[]> } | null;
  /** Vrai une fois ces universités reprises. */
  restored: boolean;
}

export interface SharedLinkState {
  notice: SharedNotice | null;
  /** Reprend les universités gardées que le lien a remplacées, avec leurs cours ajoutés à la main. */
  restore: () => void;
  /** Ferme l’avis. */
  dismiss: () => void;
  /** Change à chaque reprise : Mes choix, affiché de nouveau, relit alors les cours ajoutés à la main. */
  restoredCount: number;
}

/**
 * Applique le lien de partage de l’adresse de l’outil, une fois par navigation, puis remet l’adresse de la page sans
 * sa requête (sans nouvelle entrée dans l’historique) : recharger ou revenir à la page ne l’applique pas de nouveau.
 */
export function useSharedLink(query: URLSearchParams, data: SiteData): SharedLinkState {
  const { dispatch, openSelection, setChoices } = useToolState();
  const { path } = useLocation();
  const [notice, setNotice] = useState<SharedNotice | null>(null);
  const [restoredCount, setRestoredCount] = useState(0);
  // Chaque navigation donne une nouvelle requête ; le mode strict de React rejoue l’effet avec la même.
  const handled = useRef<URLSearchParams | null>(null);

  // Avant l’affichage : l’outil s’ouvre directement à l’étape du lien, sans passer par la carte.
  useLayoutEffect(() => {
    if (handled.current === query) return;
    handled.current = query;
    const link = readSharedLink(query, data);
    if (link === null) return;

    if (link.kind === 'pays') {
      dispatch({ type: 'chooseCountry', countryCode: link.countryCode });
      setNotice(null);
    } else if (link.kind === 'rien') {
      const dropped = droppedLabels(link.dropped, query, data);
      setNotice(dropped.length === 0 ? null : { kind: 'non-reprise', summary: null, dropped, replaced: null, restored: false });
    } else {
      // Lus avant que Mes choix n’oublie les ajouts des universités remplacées.
      const manual = loadManual();
      const replaced = openSelection(link.selection);
      setNotice({
        kind: 'ouverte',
        summary: selectionSummary(link.selection),
        dropped: droppedLabels(link.dropped, query, data),
        replaced: replaced.length === 0 ? null : { ids: replaced, names: universityNames(replaced, data), manual },
        restored: false,
      });
    }
    navigate(path, { replace: true });
  }, [query, data, path, dispatch, openSelection]);

  const restore = () => {
    if (!notice?.replaced || notice.restored) return;
    setChoices(notice.replaced.ids);
    // Les ajouts encore enregistrés l’emportent ; ceux que Mes choix a oubliés depuis le lien reviennent.
    saveManual({ ...notice.replaced.manual, ...loadManual() });
    setRestoredCount((count) => count + 1);
    setNotice({ ...notice, restored: true });
  };

  return { notice, restore, dismiss: () => setNotice(null), restoredCount };
}
