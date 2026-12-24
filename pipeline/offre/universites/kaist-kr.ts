import type { UniversiteOffre } from '../lecteur.js';
import { ouvertEchangeKaist, PAGE_KAIST } from '../kaist.js';

/** Lue par sa propre commande, `npm run offre-kaist` : la page demande la liste en coréen, puis en anglais. */
const kaist: UniversiteOffre = {
  universite: 'kaist-kr',
  page: PAGE_KAIST,
  regle: null,
  portee: '',
  manque: '',
  ouvert: ouvertEchangeKaist,
};
export default kaist;
