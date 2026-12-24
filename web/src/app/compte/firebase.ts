import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence, browserPopupRedirectResolver, connectAuthEmulator, createUserWithEmailAndPassword, deleteUser, EmailAuthProvider, GoogleAuthProvider, indexedDBLocalPersistence, initializeAuth,
  onAuthStateChanged, reauthenticateWithCredential, reauthenticateWithPopup, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut, type User,
} from 'firebase/auth';
import { collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, getFirestore, setDoc } from 'firebase/firestore/lite';
import type { BaseComptes, ConfigCompte, Utilisateur } from './base';

const utilisateur = (u: User | null): Utilisateur | null =>
  u && { id: u.uid, courriel: u.email ?? '', confirme: u.emailVerified, motDePasse: u.providerData.some((p) => p.providerId === EmailAuthProvider.PROVIDER_ID) };

/** Les comptes chez Firebase Authentication, et la base chez Firestore. */
export function ouvrirFirebase({ projet, emulateur }: ConfigCompte): BaseComptes {
  const app = initializeApp(projet);
  const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: browserPopupRedirectResolver });
  auth.languageCode = 'fr';
  const base = getFirestore(app);
  if (emulateur) {
    connectAuthEmulator(auth, emulateur.comptes, { disableWarnings: true });
    connectFirestoreEmulator(base, emulateur.base.hote, emulateur.base.port);
  }
  const google = new GoogleAuthProvider();
  google.setCustomParameters({ prompt: 'select_account' });
  const present = (): User => {
    if (!auth.currentUser) throw new Error('personne n’est connecté');
    return auth.currentUser;
  };
  const demandes = (id: string) => collection(base, 'comptes', id, 'demandes');

  return {
    suivre: (dire) => void onAuthStateChanged(auth, (u) => dire(utilisateur(u))),
    connecterGoogle: async () => void (await signInWithPopup(auth, google)),
    connecter: async (courriel, motDePasse) => void (await signInWithEmailAndPassword(auth, courriel, motDePasse)),
    creer: async (courriel, motDePasse) => {
      const { user } = await createUserWithEmailAndPassword(auth, courriel, motDePasse);
      await sendEmailVerification(user);
    },
    oublier: (courriel) => sendPasswordResetEmail(auth, courriel),
    renvoyerConfirmation: () => sendEmailVerification(present()),
    relire: async () => {
      const u = auth.currentUser;
      if (!u) return null;
      await u.reload();
      // La base lit la confirmation dans le jeton : l'ancien dit encore « pas confirmé ».
      if (u.emailVerified) await u.getIdToken(true);
      return utilisateur(u);
    },
    deconnecter: () => signOut(auth),
    reconfirmer: async (motDePasse) => {
      const u = present();
      if (motDePasse === null) await reauthenticateWithPopup(u, google);
      else await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email ?? '', motDePasse));
    },
    effacerCompte: () => deleteUser(present()),
    lire: async (id) => {
      const [compte, toutes] = await Promise.all([getDoc(doc(base, 'comptes', id)), getDocs(demandes(id))]);
      return { compte: compte.data(), demandes: Object.fromEntries(toutes.docs.map((d) => [d.id, d.data()])) };
    },
    ecrireCompte: (id, contenu) => (contenu ? setDoc(doc(base, 'comptes', id), contenu) : deleteDoc(doc(base, 'comptes', id))),
    ecrireDemande: (id, numero, contenu) => (contenu ? setDoc(doc(demandes(id), numero), contenu) : deleteDoc(doc(demandes(id), numero))),
  };
}
