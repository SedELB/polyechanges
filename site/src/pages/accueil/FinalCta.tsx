import { Link } from '../../router';

export const FINAL_CTA_TITLE_ID = 'accueil-commencer-titre';

/** Bande d’appel à l’action, en bas de l’accueil. */
export function FinalCta() {
  return (
    <section className="accueil-cta" aria-labelledby={FINAL_CTA_TITLE_ID}>
      <div className="container accueil-cta__inner">
        <div className="accueil-cta__text">
          <h2 id={FINAL_CTA_TITLE_ID} className="accueil-cta__title">
            Commence par choisir ta destination
          </h2>
          <p className="accueil-cta__lead">
            Quatre étapes, sans inscription. Tu peux revenir quand tu veux : tes choix restent dans ton navigateur.
          </p>
        </div>
        <div className="accueil-cta__actions">
          <Link to="/outil" className="btn btn--lg">
            Trouver mes équivalences
          </Link>
          <Link to="/guide" className="btn btn--secondary btn--lg">
            Lire le guide de l’échange
          </Link>
        </div>
      </div>
    </section>
  );
}
