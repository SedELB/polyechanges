import type { UniversityStatus } from '../../logic/universities/stats';

/** Catalogue dont les cours n’ont pas pu être comparés. */
export type MissingCatalog = Exclude<UniversityStatus, 'ok'>;

/** Pastille de l’état du catalogue, mêmes mots que l’outil. */
export const CATALOG_STATUS_LABEL: Record<MissingCatalog, string> = {
  catalogue_non_public: 'Catalogue non public',
  catalogue_non_lu: 'Catalogue non lu cette année',
};

/** Ce que l’état du catalogue veut dire pour les cours de l’université. */
export const CATALOG_STATUS_NOTE: Record<MissingCatalog, string> = {
  catalogue_non_public:
    'Le catalogue des cours de cette université n’est pas public : ses cours n’ont pas pu être répertoriés ni comparés.',
  catalogue_non_lu:
    'Les pages du catalogue de cette université n’ont pas été lues cette année : la liste de ses cours n’est pas connue, ce qui ne veut pas dire qu’aucun cours ne correspond.',
};
