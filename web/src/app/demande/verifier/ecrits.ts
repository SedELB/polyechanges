import type { Controle } from './lu';
import { langueDe, LANGUES, NOMS_PIECES, nomme, porteLeNom, reconnaitre } from './nature';

export interface AttenduEcrit {
  nom: string;
  prenom: string;
  /** Le premier choix : la lettre s'adresse à lui. */
  premierChoix: { id: string; nom: string } | null;
  /** La langue de ses cours, si elle est publiée et qu'il n'y en a qu'une. */
  langueCours: string | null;
}

const ILLISIBLE: Controle = { etat: 'attention', texte: 'Je n’arrive pas à lire ce fichier. Ajoute-le en PDF ou en Word (.docx).' };

/** Un CV ou une lettre : est-ce bien ça, à ton nom, dans la langue que Poly demande. Pour la lettre, nomme-t-elle ton 1er choix. */
export function controlerEcrit(id: 'cv' | 'lettre', texte: string, attendu: AttenduEcrit): Controle[] {
  if (texte.trim().length < 40) return [ILLISIBLE];
  const nature = reconnaitre(texte);
  const voulu = id === 'cv' ? 'un CV' : 'une lettre de motivation';
  if (nature !== id)
    return [
      nature
        ? { etat: 'attention', texte: `C’est ${NOMS_PIECES[nature]}, pas ${voulu}.` }
        : {
            etat: 'attention',
            texte: id === 'cv' ? 'Je n’y reconnais pas un CV : aucune section « Formation » ou « Expérience ».' : 'Je n’y reconnais pas une lettre : il faut une salutation au début et à la fin.',
          },
    ];

  const controles: Controle[] = [{ etat: 'ok', texte: id === 'cv' ? 'C’est bien un CV.' : 'C’est bien une lettre.' }];
  const nom = porteLeNom(texte, attendu.nom, attendu.prenom);
  if (nom !== null) controles.push(nom ? { etat: 'ok', texte: 'Ton nom y est.' } : { etat: 'attention', texte: `Je n’y trouve pas « ${attendu.prenom} ${attendu.nom} ».` });

  const { premierChoix, langueCours } = attendu;
  if (id === 'lettre' && premierChoix)
    controles.push(
      nomme(texte, premierChoix)
        ? { etat: 'ok', texte: `Elle nomme ${premierChoix.nom}.` }
        : { etat: 'attention', texte: `Elle ne nomme pas ${premierChoix.nom}, ton 1er choix.` },
    );
  const langue = langueDe(texte);
  if (langue && langueCours)
    controles.push(
      langue === langueCours
        ? { etat: 'ok', texte: `${id === 'cv' ? 'Il' : 'Elle'} est ${LANGUES[langue]}, comme tes cours là-bas.` }
        : { etat: 'attention', texte: `${id === 'cv' ? 'Il' : 'Elle'} est ${LANGUES[langue]}, mais tes cours là-bas sont ${LANGUES[langueCours]}.` },
    );
  return controles;
}
