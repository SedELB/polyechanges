import type { MouseEvent } from 'react';
import { Link, navigate } from '../../router';
import { goToSection, SECTION_ORDER, sectionPath } from './sections';

/**
 * Sommaire de la page. Chaque lien a sa propre adresse (« #/methode?section=… », à partager ou à ouvrir dans un nouvel
 * onglet) ; un clic simple garde la page, fait défiler jusqu'à la section et place le focus sur son titre.
 */
export function Toc() {
  const follow = (id: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(sectionPath(id), { replace: true });
    goToSection(id, true);
  };
  return (
    <nav className="methode-toc" aria-labelledby="methode-toc-titre">
      <p id="methode-toc-titre" className="methode-toc__title">
        Sur cette page
      </p>
      <ol className="methode-toc__list">
        {SECTION_ORDER.map((s, i) => (
          <li key={s.id}>
            <Link to={sectionPath(s.id)} className="methode-toc__link" aria-current={undefined} onClick={follow(s.id)}>
              <span className="methode-toc__number" aria-hidden="true">
                {i + 1}
              </span>
              {s.short}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}
