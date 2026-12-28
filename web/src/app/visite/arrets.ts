/** Un arrêt de la visite : ce qu'on montre, et une phrase courte. */
export interface Arret {
  /** Le premier élément visible qui répond à ce sélecteur ; sans lui, l'arrêt est sauté. */
  cible: string;
  texte: string;
}

/** Les écrans qui ont une visite. Une phrase par arrêt, rien de plus. */
export const VISITES: Readonly<Record<string, readonly Arret[]>> = {
  '/grille': [
    { cible: '.modes', texte: 'Deux questions : ce que tu as déjà fait, puis ce que tu feras en échange.' },
    { cible: '.toile [data-sigle], app-trimestres [data-sigle]', texte: 'Touche un cours pour le cocher : ses préalables suivent.' },
    { cible: 'app-case button', texte: 'Ici, c’est toi qui choisis le cours.' },
    { cible: '.vers-charge', texte: 'Remplis cette ligne pour ouvrir l’étape suivante.' },
    { cible: 'app-suite .principal', texte: 'Ce bouton mène toujours à la suite.' },
  ],
  '/universite': [
    { cible: 'app-mes-choix', texte: 'Tes trois choix, en ordre de préférence.' },
    { cible: 'app-globe', texte: 'Fais tourner le globe et touche une université.' },
    { cible: '.col-liste .liste', texte: 'Ou choisis dans la liste : les meilleures pour toi sont en haut.' },
    { cible: '.fiche .actions', texte: 'Choisis-la : elle prend la place suivante, en haut.' },
  ],
  '/correspondance': [
    { cible: '.ligne', texte: 'Tes cours à faire en échange. Un rond plein : c’est réglé.' },
    { cible: 'app-paire .trajet', texte: 'Ton cours en haut, celui qui lui ressemble en bas.' },
    { cible: 'app-paire .actions .bouton', texte: 'Retiens-le. Le bouton du bas mène au cours suivant.' },
  ],
  '/dossier': [
    { cible: '.arrets', texte: 'Les pièces à réunir. La ligne se remplit quand elles sont prêtes.' },
    { cible: 'app-suite .principal', texte: 'Ce bouton ouvre toujours ce qui manque.' },
  ],
};
