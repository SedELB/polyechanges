/** Universiti Malaya : les guides officiels de cinq facultés, lus dans le corpus. */
import { coursDuCatalogue, estUnCours } from '../catalogue.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'universiti-malaya-um-my',
  page: 'https://engine.um.edu.my/doc/Final%20Buku%20Panduan%202025_updated%2018042026.pdf',
  catalogue: { annees: '2023 à 2026' },
  sessions: [],
  regle: null,
  portee: 'Les guides officiels des facultés de génie, de sciences, d’informatique et de gestion, de 2023-2024 à 2025-2026. Chaque cours donne le guide qui le décrit ; le lien principal est celui du génie.',
  manque: 'Les guides ne disent ni la session, ni si le cours est ouvert aux étudiants en échange. Les pages du bureau international n’ont pas répondu le 28 décembre 2026 : aucune règle n’a pu être lue.',
  collecter: async (acces) => coursDuCatalogue(acces, 'universiti-malaya-um-my'),
  ouvert: estUnCours,
};
export default lecteur;
