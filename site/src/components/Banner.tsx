/**
 * Mention non officielle : une rangée discrète en tête de l’en-tête du site (shell/SiteHeader), donc toujours visible.
 */
export function Banner() {
  return (
    <div className="banner">
      <p className="banner__inner container">
        <span className="banner__tag">Projet étudiant non officiel</span>
      </p>
    </div>
  );
}
