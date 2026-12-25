import { InjectionToken } from '@angular/core';
import type { FirebaseOptions } from 'firebase/app';
import { CONFIG } from './config';
import { REGLE_MOT_DE_PASSE } from './mot-de-passe';

export interface ConfigCompte {
  /** Publique par nature : ce sont les règles de la base (`firestore.rules`) qui protègent les données. */
  projet: FirebaseOptions;
  /** Les services simulés sur l'ordinateur, pour essayer sans toucher au vrai projet. */
  emulateur?: { comptes: string; base: { hote: string; port: number } };
}

export interface Utilisateur {
  id: string;
  courriel: string;
  /** Vrai quand la personne a prouvé que ce courriel est à elle. */
  confirme: boolean;
  /** Connecté par courriel et mot de passe, pas par Google. */
  motDePasse: boolean;
}

/** Les comptes et la base, sans rien dire de Firebase : les tests en donnent une fausse. */
export interface BaseComptes {
  /** Appelle `dire` maintenant, puis à chaque connexion ou déconnexion. */
  suivre(dire: (u: Utilisateur | null) => void): void;
  connecterGoogle(): Promise<void>;
  connecter(courriel: string, motDePasse: string): Promise<void>;
  /** Crée le compte et envoie le courriel de confirmation. */
  creer(courriel: string, motDePasse: string): Promise<void>;
  oublier(courriel: string): Promise<void>;
  renvoyerConfirmation(): Promise<void>;
  /** Relit le compte : la confirmation se fait dans un autre onglet. */
  relire(): Promise<Utilisateur | null>;
  deconnecter(): Promise<void>;
  /** Redemande qui est là : obligatoire avant d'effacer un compte. */
  reconfirmer(motDePasse: string | null): Promise<void>;
  effacerCompte(): Promise<void>;

  lire(id: string): Promise<{ compte: unknown; demandes: Record<string, unknown> }>;
  /** Écrit un document, ou l'efface (`null`). */
  ecrireCompte(id: string, contenu: object | null): Promise<void>;
  ecrireDemande(id: string, numero: string, contenu: object | null): Promise<void>;
}

/** Ouvre la base au premier besoin ; `null` si le site n'a pas de projet Firebase. */
export const OUVRIR_BASE = new InjectionToken<(() => Promise<BaseComptes>) | null>('base des comptes', {
  providedIn: 'root',
  factory: () => {
    const config = CONFIG;
    // Firebase ne se télécharge que pour quelqu'un qui se connecte.
    return config && (() => import('./firebase').then((m) => m.ouvrirFirebase(config)));
  },
});

const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'Courriel ou mot de passe incorrect.',
  'auth/wrong-password': 'Courriel ou mot de passe incorrect.',
  'auth/user-not-found': 'Courriel ou mot de passe incorrect.',
  'auth/email-already-in-use': 'Ce courriel a déjà un compte : connecte-toi, ou choisis « Mot de passe oublié ? ».',
  'auth/weak-password': 'Ce mot de passe est trop facile à deviner. Choisis-en un plus long.',
  'auth/password-does-not-meet-requirements': `Ce mot de passe ne suit pas la règle. ${REGLE_MOT_DE_PASSE}`,
  'auth/invalid-email': 'Ce courriel n’a pas la bonne forme. Exemple : prenom.nom@polymtl.ca.',
  'auth/too-many-requests': 'Trop d’essais. Attends quelques minutes, puis réessaie.',
  'auth/user-disabled': 'Ce compte est fermé.',
  'auth/network-request-failed': 'Pas de connexion Internet. Vérifie-la, puis réessaie.',
  'auth/popup-blocked': 'Ton navigateur a bloqué la fenêtre de Google. Permets-la pour ce site, puis réessaie.',
  'auth/user-mismatch': 'Ce n’est pas le même compte Google. Choisis celui de ce compte.',
};
/** La personne a fermé la fenêtre de Google elle-même : rien à lui dire. */
const VOULU = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled'];

/** Ce qui n'a pas marché, et quoi faire ; `null` s'il n'y a rien à dire. */
export function messageErreur(erreur: unknown): string | null {
  const code = (erreur as { code?: unknown } | null)?.code;
  if (typeof code !== 'string') return 'La connexion n’a pas marché. Vérifie Internet, puis réessaie.';
  // Le code dit à la personne qui gère le site ce qui cloche (domaine pas autorisé, Google pas activé…).
  return VOULU.includes(code) ? null : (MESSAGES[code] ?? `La connexion n’a pas marché. Réessaie dans un instant. (${code})`);
}
