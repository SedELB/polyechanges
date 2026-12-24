// Les règles de sécurité de la base, attaquées dans l'émulateur de Firebase (npm run regles). Aucun vrai projet n'est touché.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { deleteApp, initializeApp } from 'firebase/app';
import { collection, collectionGroup, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, getFirestore, setDoc, setLogLevel, updateDoc } from 'firebase/firestore/lite';

const [hote, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8085').split(':');
// Chaque refus est attendu : inutile de l'écrire au journal.
setLogLevel('silent');
const applis = [];
/** La base vue par quelqu'un : `null` pour un visiteur sans compte. */
function base(qui) {
  const app = initializeApp({ projectId: 'demo-polyechanges', apiKey: 'demo' }, `essai-${applis.length}`);
  applis.push(app);
  const b = getFirestore(app);
  connectFirestoreEmulator(b, hote, Number(port), qui ? { mockUserToken: qui } : undefined);
  return b;
}
const refuse = (promesse) => assert.rejects(promesse, (e) => e.code === 'permission-denied');

const COMPTE = { nom: 'Tremblay', prenom: 'Camille', matricule: '1234567', courriel: 'camille@exemple.ca', sigleProgramme: '', programme: 'LOG', cohorte: null, concentration: null, faits: '{}', modifieLe: 1 };
const DEMANDE = { trimestre: 'automne-2027', choix: ['kaist-kr', 'tum-de'], etape: 'preparation', prise: null, deposeLe: null, plan: '{}', creeLe: 1, modifieLe: 1 };

describe('règles de la base', () => {
  let camille, alex, sansConfirmer, visiteur;
  before(async () => {
    camille = base({ sub: 'camille', email: 'camille@exemple.ca', email_verified: true });
    alex = base({ sub: 'alex', email: 'alex@exemple.ca', email_verified: true });
    sansConfirmer = base({ sub: 'nouveau', email: 'nouveau@exemple.ca', email_verified: false });
    visiteur = base(null);
    await setDoc(doc(camille, 'comptes/camille'), COMPTE);
    await setDoc(doc(camille, 'comptes/camille/demandes/1'), DEMANDE);
  });
  after(() => Promise.all(applis.map((a) => deleteApp(a))));

  it('chacun lit, change et efface ce qui est à lui', async () => {
    assert.equal((await getDoc(doc(camille, 'comptes/camille'))).data().nom, 'Tremblay');
    assert.equal((await getDocs(collection(camille, 'comptes/camille/demandes'))).size, 1);
    await setDoc(doc(camille, 'comptes/camille/demandes/10'), { ...DEMANDE, etape: 'place', prise: 'tum-de', deposeLe: '2027-01-10' });
    await deleteDoc(doc(camille, 'comptes/camille/demandes/10'));
  });

  it('personne ne lit ni ne change les données d’un autre', async () => {
    for (const intrus of [alex, visiteur, sansConfirmer]) {
      await refuse(getDoc(doc(intrus, 'comptes/camille')));
      await refuse(getDoc(doc(intrus, 'comptes/camille/demandes/1')));
      await refuse(getDocs(collection(intrus, 'comptes/camille/demandes')));
      await refuse(setDoc(doc(intrus, 'comptes/camille'), COMPTE));
      await refuse(updateDoc(doc(intrus, 'comptes/camille/demandes/1'), { etape: 'refusee' }));
      await refuse(deleteDoc(doc(intrus, 'comptes/camille/demandes/1')));
    }
  });

  it('personne ne fait la liste des comptes ni des demandes, même avec un compte', async () => {
    for (const b of [camille, alex, visiteur]) {
      await refuse(getDocs(collection(b, 'comptes')));
      await refuse(getDocs(collectionGroup(b, 'demandes')));
    }
  });

  it('un courriel pas confirmé n’écrit rien, même chez lui', async () => {
    await refuse(setDoc(doc(sansConfirmer, 'comptes/nouveau'), COMPTE));
    await refuse(setDoc(doc(sansConfirmer, 'comptes/nouveau/demandes/1'), DEMANDE));
  });

  it('un compte ne garde que ses champs, à la bonne taille', async () => {
    const ici = doc(camille, 'comptes/camille');
    const { nom: _sans, ...incomplet } = COMPTE;
    for (const mauvais of [incomplet, { ...COMPTE, admin: true }, { ...COMPTE, nom: 'x'.repeat(201) }, { ...COMPTE, matricule: 1234567 }, { ...COMPTE, faits: 'x'.repeat(50_001) }, { ...COMPTE, faits: {} }])
      await refuse(setDoc(ici, mauvais));
    await setDoc(ici, COMPTE);
  });

  it('une demande a trois choix au plus, une étape connue et une taille limitée', async () => {
    const ici = doc(camille, 'comptes/camille/demandes/1');
    for (const mauvais of [
      { ...DEMANDE, choix: ['a', 'b', 'c', 'd'] }, { ...DEMANDE, choix: [1] }, { ...DEMANDE, choix: ['a', 'b', 'x'.repeat(201)] }, { ...DEMANDE, choix: 'kaist-kr' }, { ...DEMANDE, etape: 'acceptee' },
      { ...DEMANDE, plan: 'x'.repeat(100_001) }, { ...DEMANDE, fichier: 'x' }, { ...DEMANDE, modifieLe: 'hier' },
    ])
      await refuse(setDoc(ici, mauvais));
    await setDoc(ici, { ...DEMANDE, choix: ['a', 'b', 'c'] });
  });

  it('dix demandes au plus, et rien ailleurs dans la base', async () => {
    for (const numero of ['0', '11', '01', 'abc', '1a']) await refuse(setDoc(doc(camille, `comptes/camille/demandes/${numero}`), DEMANDE));
    await refuse(setDoc(doc(camille, 'comptes/camille/fichiers/1'), { a: 1 }));
    await refuse(setDoc(doc(camille, 'autre/1'), { a: 1 }));
    await refuse(getDoc(doc(camille, 'autre/1')));
  });
});
