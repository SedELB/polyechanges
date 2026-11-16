import { Link } from '../router';
import { PageHeader } from '../ui';

export const NOT_FOUND_TITLE = 'Page introuvable';

/** Page d’une adresse inconnue, avec un lien vers l’accueil. */
export function NotFound() {
  return (
    <>
      <PageHeader
        title={NOT_FOUND_TITLE}
        lead="Cette adresse ne correspond à aucune page de Polyéchanges : le lien est peut-être incomplet ou ancien."
      />
      <div className="container section">
        <Link to="/" className="btn">
          Revenir à l’accueil
        </Link>
      </div>
    </>
  );
}
