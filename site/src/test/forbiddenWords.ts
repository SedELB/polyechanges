const FORBIDDEN = /approuv|équivalent officiel|equivalent officiel/i;

/**
 * Citation admise : élément `QuotedText` (attribut `data-cited-from` = adresse http(s) de la source) dont le texte est
 * entre guillemets « … ». Seul un texte cité tel quel depuis une source (commentaire de Poly dans MoveOn, extrait d’une
 * source) peut contenir un mot interdit ; le site ne l’écrit jamais lui-même.
 */
function isSourcedQuote(el: Element): boolean {
  const source = el.getAttribute('data-cited-from') ?? '';
  const text = (el.textContent ?? '').trim();
  return /^https?:\/\/\S+$/.test(source) && text.startsWith('«') && text.endsWith('»');
}

/**
 * Échoue si le texte visible contient un des mots que le site ne doit jamais employer. Exception étroite : le texte
 * d’une citation sourcée et entre guillemets (`isSourcedQuote`) ; partout ailleurs le mot reste interdit.
 */
export function expectNoForbiddenWords(container: HTMLElement): void {
  const clone = container.cloneNode(true) as HTMLElement;
  for (const el of clone.querySelectorAll('[data-cited-from]')) {
    if (isSourcedQuote(el)) el.remove();
  }
  const text = clone.textContent ?? '';
  const found = FORBIDDEN.exec(text);
  if (found) throw new Error(`Texte interdit dans l'interface : « ${found[0]} »`);
}
