import type { IdFichier } from '@shared/mvp';
import { controlerLangue } from './langue';
import type { Controle, Lu } from './lu';
import { controlerPhoto } from './photo';
import { controlerReleve } from './releve';

/** Ce que les vérifications doivent savoir du plan. */
export interface Attendu {
  jour: string;
  /** Le trimestre que le relevé doit montrer, « l’automne 2026 ». */
  releve: string | null;
  matricule: string;
  /** Ce que l'université demande comme preuve de langue. */
  langue: string | null;
  /** Le contrat tel qu'il serait imprimé aujourd'hui, sans sa date (`empreinte`). */
  empreinte: string;
}

function controlerSignature(id: IdFichier, lu: Extract<Lu, { genre: 'signature' }>): Controle[] {
  const page = id === 'guide' ? 'la page 2 du guide' : 'ton contrat';
  if (!lu.reconnue)
    return [{ etat: 'attention', texte: `Je ne reconnais pas ${page}. Reprends la photo bien à plat et bien droite, ou vérifie toi-même.` }];
  if (!lu.champs) return [{ etat: 'attention', texte: `Je reconnais ${page}, mais l’image est trop brouillée pour voir la signature. Vérifie toi-même.` }];
  const { signature, date, moins15, plus15 } = lu.champs;
  const controles: Controle[] = [
    signature ? { etat: 'ok', texte: 'La signature y est.' } : { etat: 'attention', texte: 'Le champ « Signature de l’étudiant » est vide.' },
    date ? { etat: 'ok', texte: 'La date y est.' } : { etat: 'attention', texte: 'Le champ « Date » est vide.' },
  ];
  if (id === 'guide')
    controles.push(
      moins15 && plus15
        ? { etat: 'attention', texte: 'Les deux cases des 15 crédits semblent cochées : il n’en faut qu’une.' }
        : moins15 || plus15
          ? { etat: 'ok', texte: 'Une case des 15 crédits est cochée.' }
          : { etat: 'attention', texte: 'Coche une des deux cases sur les 15 crédits en équivalence.' },
    );
  return controles;
}

/** Les vérifications d'un fichier ajouté. `empreinte` : celle du contrat au moment où il a été ajouté. */
export function controler(id: IdFichier, lu: Lu, attendu: Attendu, empreinte?: string): Controle[] {
  switch (lu.genre) {
    case 'rien':
      return [];
    case 'illisible':
      return [{ etat: 'attention', texte: 'Ce fichier ne s’ouvre pas : il est abîmé ou protégé par un mot de passe.' }];
    case 'signature':
      return id === 'contrat' && empreinte !== attendu.empreinte
        ? [{ etat: 'attention', texte: 'Ton plan a changé depuis ce contrat : télécharge le nouveau et signe-le.' }, ...controlerSignature(id, lu)]
        : controlerSignature(id, lu);
    case 'texte':
      return id === 'releve'
        ? controlerReleve(lu.texte, { trimestre: attendu.releve, matricule: attendu.matricule }, lu.image)
        : id === 'langue'
          ? controlerLangue(lu.texte, attendu.langue, attendu.jour)
          : [];
    case 'photo':
      return controlerPhoto(lu);
  }
}
