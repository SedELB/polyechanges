import type { NomIcone } from '../commun/icone';

export interface Etape {
  chemin: string;
  titre: string;
  /** Libellé de la barre du bas, sur téléphone. */
  court: string;
  icone: NomIcone;
  /** Ce qu'on y fait, pour l'accueil. */
  but: string;
}

/** Les six étapes du parcours, dans l'ordre. */
export const ETAPES: readonly Etape[] = [
  { chemin: 'profil', titre: 'Profil', court: 'Profil', icone: 'profil', but: 'Ton année d’admission et ta concentration' },
  { chemin: 'grille', titre: 'Grille', court: 'Grille', icone: 'grille', but: 'Les cours faits, et ceux à faire en échange' },
  { chemin: 'universite', titre: 'Université', court: 'Université', icone: 'universite', but: 'Places, GPA et tests demandés' },
  { chemin: 'correspondance', titre: 'Correspondance', court: 'Cours', icone: 'cours', but: 'Les cours qui ressemblent aux tiens' },
  { chemin: 'bilan', titre: 'Bilan', court: 'Bilan', icone: 'bilan', but: 'Ton plan, avec ses sources' },
  { chemin: 'dossier', titre: 'Dossier', court: 'Dossier', icone: 'dossier', but: 'Ton contrat d’études rempli, et quoi joindre' },
];
