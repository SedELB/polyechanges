import type { Controle, Lu } from './lu';

/** Poly demande « 1 ½ par 2 pouces environ » : trois de large pour quatre de haut. */
const FORMAT = 1.5 / 2;
const ECART = 0.1;
/** Sous 150 points par pouce, une photo de 2 pouces s'imprime floue. */
const HAUTEUR_MIN = 300;
/** Un visage plus petit que ça n'est plus « clairement visible ». */
const VISAGE_MIN = 0.25;

export function controlerPhoto({ largeur, hauteur, visages }: Extract<Lu, { genre: 'photo' }>): Controle[] {
  const controles: Controle[] = [];
  if (visages === null) controles.push({ etat: 'info', texte: 'Vérifie toi-même que ton visage est bien visible.' });
  else if (visages.length === 0) controles.push({ etat: 'attention', texte: 'Je ne trouve pas de visage de face. Prends une photo bien éclairée, sans rien devant.' });
  else if (visages.length > 1) controles.push({ etat: 'attention', texte: `Je vois ${visages.length} visages : il ne faut que le tien.` });
  else if (visages[0] < VISAGE_MIN) controles.push({ etat: 'attention', texte: 'Ton visage est trop petit : recadre plus près.' });
  else controles.push({ etat: 'ok', texte: 'Ton visage est bien visible.' });

  const format = largeur / hauteur;
  controles.push(
    Math.abs(format - FORMAT) <= ECART
      ? { etat: 'ok', texte: 'Le format est bon.' }
      : { etat: 'attention', texte: `Elle est trop ${format > FORMAT ? 'large' : 'étroite'} : recadre-la en 3 de large pour 4 de haut.` },
  );
  if (hauteur < HAUTEUR_MIN) controles.push({ etat: 'attention', texte: `Elle est trop petite (${largeur} × ${hauteur} pixels) : prends-la d’au moins ${HAUTEUR_MIN} pixels de haut.` });
  return controles;
}
