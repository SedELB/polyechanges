import type { IdFichier } from '@shared/mvp';
import { controlerEcrit } from './ecrits';
import { controlerLangue } from './langue';
import type { Controle, Lu } from './lu';
import { controlerPhoto } from './photo';
import { controlerReleve } from './releve';

/** Ce que les vérifications doivent savoir du plan. */
export interface Attendu {
  jour: string;
  /** Le trimestre que le relevé doit montrer, « l’automne 2026 ». */
  releve: string | null;
  nom: string;
  prenom: string;
  matricule: string;
  /** Ce que l'université demande comme preuve de langue. */
  langue: string | null;
  /** La langue des cours là-bas, si elle est publiée et qu'il n'y en a qu'une. */
  langueCours: string | null;
  premierChoix: { id: string; nom: string } | null;
  /** L'université du contrat, et les sigles de ses cours. */
  universite: string;
  sigles: readonly string[];
  /** Le contrat tel qu'il serait imprimé aujourd'hui, sans sa date (`empreinte`). */
  empreinte: string;
}

type Signature = Extract<Lu, { genre: 'signature' }>;
const PAGES: Partial<Record<IdFichier, string>> = { contrat: 'le contrat d’études de Poly', guide: 'la page 2 du guide', projet: 'le formulaire de projet intégrateur' };

function controlerSignature(id: IdFichier, lu: Signature): Controle[] {
  const page = PAGES[id];
  if (!lu.reconnue) return [{ etat: 'attention', texte: `Je n’y reconnais pas ${page}. Si c’est lui, reprends la photo bien à plat.` }];
  if (!lu.champs) return [{ etat: 'attention', texte: `C’est bien ${page}, mais l’image est trop brouillée pour voir la signature.` }];
  const { signature, date, moins15, plus15, professeur, dateProfesseur } = lu.champs;
  const controles: Controle[] = [
    signature ? { etat: 'ok', texte: 'Ta signature y est.' } : { etat: 'attention', texte: 'Il manque ta signature.' },
    date ? { etat: 'ok', texte: 'La date y est.' } : { etat: 'attention', texte: 'Il manque la date.' },
  ];
  if (id === 'guide')
    controles.push(
      moins15 && plus15
        ? { etat: 'attention', texte: 'Les deux cases des 15 crédits semblent cochées : il n’en faut qu’une.' }
        : moins15 || plus15
          ? { etat: 'ok', texte: 'Une case des 15 crédits est cochée.' }
          : { etat: 'attention', texte: 'Coche une des deux cases sur les 15 crédits.' },
    );
  if (id === 'projet')
    controles.push(
      professeur && dateProfesseur
        ? { etat: 'ok', texte: 'La signature du professeur et sa date y sont.' }
        : { etat: 'attention', texte: professeur ? 'Il manque la date du professeur.' : 'Il manque la signature du professeur.' },
    );
  return controles;
}

/** Sur une image, un O se lit 0 et un I se lit 1 : les deux côtés s'écrivent pareil. */
const serrer = (t: string): string => t.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/[OQD]/g, '0').replace(/[IL|]/g, '1').replace(/S/g, '5').replace(/B/g, '8').replace(/Z/g, '2').replace(/G/g, '6');

/** Le contrat signé parle-t-il des cours du plan ? Rien à dire si l'image se lit trop mal. */
function controlerCours(texte: string, { sigles, universite }: Attendu): Controle[] {
  const t = serrer(texte);
  const cherches = [...new Set(sigles)].filter((s) => serrer(s).length >= 4);
  if (cherches.length === 0 || t.length < 200) return [];
  const absents = cherches.filter((s) => !t.includes(serrer(s)));
  if (absents.length === 0) return [{ etat: 'ok', texte: cherches.length > 1 ? `Tes ${cherches.length} cours pour ${universite} y sont.` : `Ton cours pour ${universite} y est.` }];
  return absents.length === cherches.length
    ? [{ etat: 'attention', texte: `Je n’y trouve aucun de tes cours pour ${universite}. Est-ce le bon contrat ?` }]
    : [{ etat: 'info', texte: `Je n’arrive pas à y lire ${absents.join(', ')}.` }];
}

/** Les vérifications d'un fichier ajouté. `empreinte` : celle du contrat au moment où il a été ajouté. */
export function controler(id: IdFichier, lu: Lu, attendu: Attendu, empreinte?: string): Controle[] {
  switch (lu.genre) {
    case 'illisible':
      return [{ etat: 'attention', texte: 'Ce fichier ne s’ouvre pas : il est abîmé ou protégé par un mot de passe.' }];
    case 'signature':
      if (id !== 'contrat' || !lu.reconnue) return controlerSignature(id, lu);
      return [
        ...(empreinte !== attendu.empreinte ? [{ etat: 'attention' as const, texte: 'Ton plan a changé depuis ce contrat : télécharge le nouveau et signe-le.' }] : []),
        ...controlerSignature(id, lu),
        ...(empreinte === attendu.empreinte ? controlerCours(lu.texte ?? '', attendu) : []),
      ];
    case 'texte':
      if (id === 'cv' || id === 'lettre') return controlerEcrit(id, lu.texte, attendu);
      return id === 'langue'
        ? controlerLangue(lu.texte, { ...attendu, demande: attendu.langue }, lu.image)
        : controlerReleve(lu.texte, { ...attendu, trimestre: attendu.releve }, lu.image);
    case 'photo':
      return controlerPhoto(lu);
  }
}
