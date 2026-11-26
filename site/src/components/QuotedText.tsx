/**
 * Texte d’une source citée tel quel, entre guillemets, avec l’adresse de la source dans `data-cited-from`.
 * C’est le seul endroit où peut apparaître un mot que le site n’écrit jamais lui-même (« approuvé »…) : par exemple un
 * commentaire de Poly publié dans MoveOn (décision du 26 nov. 2026). Voir `test/forbiddenWords.ts`.
 */
export function QuotedText({ text, source, className }: { text: string; source: string; className?: string }) {
  return (
    <span className={className} data-cited-from={source}>
      {`« ${text} »`}
    </span>
  );
}
