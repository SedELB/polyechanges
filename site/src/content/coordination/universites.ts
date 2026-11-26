import type { University } from '../../../../shared/types';

/**
 * Noms courts des universités partenaires, par identifiant : en-têtes des colonnes de la matrice et cellules du
 * tableau des correspondances. Le nom complet reste affiché en infobulle et lu par les lecteurs d’écran. Ce sont les
 * sigles ou noms d’usage des universités elles-mêmes ; le test vérifie que chaque université dont des cours sont publiés en a un.
 */
export const UNIVERSITY_SHORT_NAMES: Readonly<Record<string, string>> = {
  'cityu-hk': 'CityUHK',
  'sjtu-cn': 'SJTU',
  'tongji-cn': 'Tongji',
  'doshisha-jp': 'Doshisha',
  'sciencetokyo-jp': 'Science Tokyo',
  'nagoya-jp': 'Nagoya',
  'tohoku-jp': 'Tohoku',
  'kaist-kr': 'KAIST',
  'korea-kr': 'Korea U.',
  'postech-kr': 'POSTECH',
  'snu-kr': 'SNU',
  'ncku-tw': 'NCKU',
  'ntu-tw': 'NTU',
  'ntust-tw': 'Taiwan Tech',
  'nycu-tw': 'NYCU',
  'aalto-university-fi': 'Aalto',
  'chalmers-tekniska-hogskola-se': 'Chalmers',
  'kungliga-tekniska-hogskolan-kth-se': 'KTH',
  'lunds-universitet-se': 'Lund',
  'uppsala-universitet-se': 'Uppsala',
  'ecole-polytechnique-federale-epf-lausanne-ch': 'EPFL',
};

/**
 * Nom court d’une université : celui de la liste, sinon le nom d’usage placé entre parenthèses à la fin du nom
 * (« … (Taiwan Tech) »), sinon le nom complet.
 */
export function shortName(university: Pick<University, 'id' | 'name'>): string {
  const known = UNIVERSITY_SHORT_NAMES[university.id];
  if (known) return known;
  const alias = /\(([^()]+)\)\s*$/.exec(university.name)?.[1]?.trim();
  return alias || university.name;
}
