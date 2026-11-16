import { useEffect } from 'react';

export const SITE_NAME = 'Polyéchanges';

/** Titre de l’onglet : « <titre de la page> · Polyéchanges ». */
export function formatDocumentTitle(title: string): string {
  return title.trim() ? `${title} · ${SITE_NAME}` : SITE_NAME;
}

/**
 * Remplace le titre de l’onglet de la page affichée, pour un titre qui dépend des données ou des paramètres
 * (« National Taiwan University · Polyéchanges »). Le site pose d’abord le titre du registre, puis celui-ci.
 */
export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = formatDocumentTitle(title);
  }, [title]);
}
