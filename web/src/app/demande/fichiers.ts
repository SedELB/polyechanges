import { inject, Injectable, signal } from '@angular/core';
import type { IdFichier } from '@shared/mvp';
import { MouvementService } from '../mouvement/mouvement';
import { LecteurFichiers } from './verifier/lecteur';
import type { Controle, Lu } from './verifier/lu';

/** Un fichier ajouté par l'étudiant, et ce que le site y a lu. */
export interface FichierJoint {
  nom: string;
  taille: number;
  contenu: Blob;
  /** `null` pendant la lecture. */
  lu: Lu | null;
  /** La version du lecteur qui l'a lu (`LECTURE`). */
  lecture?: number;
  /** Les alertes que l'étudiant a vues avant de garder ce fichier quand même, une par ligne ; une nouvelle alerte se montre de nouveau. */
  confirme: string | null;
  /** Pour un contrat signé : ce que le contrat disait quand il a été ajouté. */
  empreinte?: string;
}

/** Ce que l'étudiant doit regarder lui-même, d'un seul tenant : les alertes, ou tout si rien n'a pu être vérifié. Vide si le fichier est vérifié. */
export const aRegarder = (controles: readonly Controle[]): string => {
  const alertes = controles.filter((c) => c.etat === 'attention');
  const reste = alertes.length > 0 ? alertes : controles.some((c) => c.etat === 'ok') ? [] : controles;
  return reste.map((c) => c.texte).join('\n');
};
/** L'étudiant a déjà gardé ce fichier malgré ces alertes. Une même preuve de langue sert à trois universités, qui n'alertent pas toutes pareil. */
export const dejaVu = (joint: FichierJoint, alertes: string): boolean => {
  const vues = joint.confirme?.split('\n');
  return !!vues && alertes.split('\n').every((a) => vues.includes(a));
};
/** Un fichier vérifié : au moins une chose confirmée, et aucune alerte. */
export const estVerifie = (joint: FichierJoint | undefined, controles: readonly Controle[]): boolean =>
  !!joint?.lu && joint.lu.genre !== 'illisible' && controles.some((c) => c.etat === 'ok') && aRegarder(controles) === '';
/** Vérifié, ou gardé malgré les alertes. Personne ne peut garder un fichier qui ne s'ouvre pas : Poly ne l'ouvrirait pas non plus. */
export const estBon = (joint: FichierJoint | undefined, controles: readonly Controle[]): boolean =>
  estVerifie(joint, controles) || (!!joint?.lu && joint.lu.genre !== 'illisible' && controles.length > 0 && dejaVu(joint, aRegarder(controles)));

/** Le contrat change avec l'université, et avec la demande dès la deuxième d'un compte ; les autres pièces servent à toutes. */
export type CleFichier = Exclude<IdFichier, 'contrat'> | `contrat/${string}`;
export const cleFichier = (id: IdFichier, universite: string, demande: string | null): CleFichier =>
  id !== 'contrat' ? id : demande === null || demande === '1' ? `contrat/${universite}` : `contrat/${universite}/${demande}`;
const idDe = (cle: CleFichier): IdFichier => cle.split('/')[0] as IdFichier;

export type Fichiers = Partial<Record<CleFichier, FichierJoint>>;

export const TAILLE_MAX = 20 * 1024 * 1024;
const IMAGES = ['pdf', 'jpg', 'jpeg', 'png'];
/** Les fichiers acceptés pour chaque pièce, par extension. */
export const EXTENSIONS: Record<IdFichier, readonly string[]> = {
  contrat: IMAGES, guide: IMAGES, releve: IMAGES, langue: IMAGES, projet: IMAGES,
  cv: ['pdf', 'doc', 'docx'], lettre: ['pdf', 'doc', 'docx'],
  photo: ['jpg', 'jpeg', 'png'],
};
export const extension = (nom: string): string => /\.([a-z0-9]+)$/i.exec(nom)?.[1].toLowerCase() ?? '';

/** « PDF, JPG ou PNG ». */
export function formats(id: IdFichier): string {
  const noms = EXTENSIONS[id].filter((e) => e !== 'jpeg' && e !== 'doc').map((e) => (e === 'docx' ? 'Word' : e.toUpperCase()));
  return noms.join(', ').replace(/, ([^,]*)$/, ' ou $1');
}

/** Pourquoi un fichier ne peut pas être ajouté, et quoi faire. */
export function refus(id: IdFichier, fichier: File): string | null {
  if (!EXTENSIONS[id].includes(extension(fichier.name))) return `Ce format ne va pas : choisis un fichier ${formats(id)}.`;
  if (fichier.size === 0) return 'Ce fichier est vide : choisis-en un autre.';
  if (fichier.size > TAILLE_MAX) return `Ce fichier fait ${taille(fichier.size)} : choisis-en un de moins de ${taille(TAILLE_MAX)}.`;
  return null;
}

/** « 240 Ko », « 1,8 Mo ». */
export function taille(octets: number): string {
  const mo = octets / 1024 / 1024;
  return mo >= 1 ? `${String(Math.round(mo * 10) / 10).replace('.', ',')} Mo` : `${Math.max(1, Math.round(octets / 1024))} Ko`;
}

/** À augmenter quand le site apprend à lire autre chose : les fichiers déjà ajoutés sont relus. 3 : le CV, la lettre, le projet et les cours du contrat. */
const LECTURE = 3;
/** Une lecture trop rapide ne laisserait pas voir que le site a vérifié. */
const LECTURE_MIN = 900;
const BASE = 'polyechanges';
const TABLE = 'fichiers';

const attendre = <T>(r: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });

/**
 * Les fichiers du dossier. Ils restent dans ce navigateur (IndexedDB), jamais envoyés ; sans stockage (navigation privée), ils
 * durent le temps de la visite.
 */
@Injectable({ providedIn: 'root' })
export class FichiersService {
  private readonly lecteur = inject(LecteurFichiers);
  private readonly mouvement = inject(MouvementService);
  private readonly etat = signal<Fichiers>({});
  readonly tous = this.etat.asReadonly();
  private readonly enLecture = signal<Partial<Record<CleFichier, { part: number; quoi: string }>>>({});
  /** Où en est la lecture de chaque fichier qui vient d'être ajouté. */
  readonly avances = this.enLecture.asReadonly();
  private base: Promise<IDBDatabase | null> | null = null;
  /** Les gestes s'écrivent dans l'ordre où ils sont faits. */
  private file: Promise<unknown> = Promise.resolve();
  readonly pret: Promise<void>;

  constructor() {
    this.pret = this.relire();
  }

  /** Ajoute un fichier, puis le lit ; la promesse finit quand il est lu. */
  async ajouter(id: IdFichier, cle: CleFichier, fichier: File, empreinte?: string): Promise<void> {
    const joint: FichierJoint = { nom: fichier.name, taille: fichier.size, contenu: fichier, lu: null, confirme: null, ...(empreinte !== undefined && { empreinte }) };
    this.poser(cle, joint);
    await this.lire(id, cle, joint);
  }

  /** Garde un fichier malgré ces alertes, en plus de celles déjà vues ; `null` : il est à regarder de nouveau. */
  confirmer(cle: CleFichier, alertes: string | null): void {
    const joint = this.etat()[cle];
    if (joint) this.poser(cle, { ...joint, confirme: alertes && [...new Set([...(joint.confirme?.split('\n') ?? []), ...alertes.split('\n')])].join('\n') });
  }

  retirer(cle: CleFichier): void {
    const { [cle]: _retire, ...autres } = this.etat();
    this.etat.set(autres);
    this.ecrire((t) => t.delete(cle));
  }

  /** Un plan fait sans compte entre dans la demande `numero` : ses contrats signés le suivent. */
  suivreDemande(universites: readonly string[], numero: string): void {
    for (const universite of universites) {
      const joint = this.etat()[cleFichier('contrat', universite, null)];
      const cle = cleFichier('contrat', universite, numero);
      if (joint && !this.etat()[cle]) this.poser(cle, joint);
    }
  }

  /** Remplace tout : `{}` efface le dossier, et l'ancienne valeur de `tous()` le remet. */
  remplacer(fichiers: Fichiers): void {
    this.etat.set(fichiers);
    this.ecrire((t) => {
      t.clear();
      for (const [cle, joint] of Object.entries(fichiers)) t.put(joint, cle);
    });
  }

  private poser(cle: CleFichier, joint: FichierJoint): void {
    this.etat.update((e) => ({ ...e, [cle]: joint }));
    this.ecrire((t) => t.put(joint, cle));
  }

  private async lire(id: IdFichier, cle: CleFichier, joint: FichierJoint): Promise<void> {
    this.enLecture.update((e) => ({ ...e, [cle]: { part: 0, quoi: 'Ouverture du fichier' } }));
    const [lu] = await Promise.all([
      this.lecteur.lire(id, joint.contenu, (part, quoi) => {
        // La barre ne recule jamais, même quand une page est relue dans un autre sens.
        if (this.etat()[cle]?.contenu === joint.contenu) this.enLecture.update((e) => ({ ...e, [cle]: { part: Math.max(part, e[cle]?.part ?? 0), quoi } }));
      }),
      this.mouvement.laisserVoir(LECTURE_MIN),
    ]);
    const courant = this.etat()[cle];
    // Retiré ou remplacé pendant la lecture : ce résultat ne sert plus.
    if (courant?.contenu === joint.contenu) this.poser(cle, { ...courant, lu, lecture: LECTURE });
  }

  private async relire(): Promise<void> {
    try {
      const base = await this.ouvrir();
      if (!base) return;
      const table = base.transaction(TABLE).objectStore(TABLE);
      const [cles, valeurs] = await Promise.all([attendre(table.getAllKeys()), attendre(table.getAll())]);
      const aJour = (j: FichierJoint): FichierJoint => (j.lecture === LECTURE ? j : { ...j, lu: null });
      const gardes = Object.fromEntries(cles.map((c, i) => [String(c), aJour(valeurs[i] as FichierJoint)])) as Fichiers;
      // Un fichier ajouté avant la fin de la relecture gagne sur l'ancien.
      this.etat.update((e) => ({ ...gardes, ...e }));
      for (const [cle, joint] of Object.entries(gardes) as [CleFichier, FichierJoint][]) if (!joint.lu) void this.lire(idDe(cle), cle, joint);
    } catch {
      // Stockage illisible : le dossier repart à vide.
    }
  }

  private ouvrir(): Promise<IDBDatabase | null> {
    return (this.base ??= new Promise((resolve) => {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const demande = indexedDB.open(BASE, 1);
      demande.onupgradeneeded = () => demande.result.createObjectStore(TABLE);
      demande.onsuccess = () => resolve(demande.result);
      demande.onerror = () => resolve(null);
      demande.onblocked = () => resolve(null);
    }));
  }

  private ecrire(geste: (table: IDBObjectStore) => void): void {
    this.file = this.file
      .then(() => this.ouvrir())
      .then(
        (base) =>
          base &&
          new Promise<void>((resolve) => {
            const t = base.transaction(TABLE, 'readwrite');
            t.oncomplete = t.onerror = t.onabort = () => resolve();
            geste(t.objectStore(TABLE));
          }),
      )
      .catch(() => undefined);
  }
}
