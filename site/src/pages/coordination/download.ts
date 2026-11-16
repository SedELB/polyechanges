/** Date du jour au format AAAA-MM-JJ, dans le fuseau du navigateur. */
export function isoDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Nom du fichier exporté : « polyechanges-correspondances-v1-2026-11-16.csv ». */
export function pairsFileName(criterionVersion: string, today: Date): string {
  const version = criterionVersion.trim().replace(/[^\w.-]+/g, '-') || 'critere';
  return `polyechanges-correspondances-${version}-${isoDay(today)}.csv`;
}

/** Délai avant de libérer l’adresse du Blob : certains navigateurs lisent le fichier après le clic. */
const REVOKE_AFTER_MS = 40_000;

/**
 * Fait télécharger un texte sous le nom donné, sans serveur : un Blob (encodé en UTF-8), un lien temporaire avec
 * l’attribut download, un clic. L’adresse du Blob est libérée un peu plus tard.
 */
export function downloadText(fileName: string, text: string, type = 'text/csv;charset=utf-8'): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.hidden = true;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), REVOKE_AFTER_MS);
  }
}
