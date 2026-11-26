import type { HostCourseOut, MatchOut } from '../../../shared/siteData';
import type { PolyCourse, University } from '../../../shared/types';
import { LEVEL_LABEL } from './format';

/** Dépôt public du projet, où les erreurs se signalent par une issue. */
export const ISSUES_URL = 'https://github.com/SedELB/polyechanges/issues/new';

/**
 * Adresse d'une issue GitHub pré-remplie pour signaler une erreur sur une paire : université, cours de Poly, cours
 * d'accueil, niveau calculé et version du critère. Rien d'autre : ni nom, ni courriel, ni sélection de l'étudiant.
 * La personne relit et complète l'issue sur GitHub avant de l'envoyer.
 */
export function pairReportUrl(input: {
  university: Pick<University, 'id' | 'name'>;
  poly: Pick<PolyCourse, 'sigle' | 'title'>;
  course: Pick<HostCourseOut, 'code' | 'title' | 'sourceUrl'>;
  match: Pick<MatchOut, 'level' | 'contentScore'>;
  criterionVersion: string;
}): string {
  const { university, poly, course, match, criterionVersion } = input;
  const title = `Erreur sur la paire ${poly.sigle} ↔ ${course.code} (${university.name})`;
  const body = [
    '## Paire',
    `- Université : ${university.name} (\`${university.id}\`)`,
    `- Cours de Poly : ${poly.sigle}, ${poly.title}`,
    `- Cours d’accueil : ${course.code}, ${course.title}`,
    `- Page du cours : ${course.sourceUrl}`,
    `- Niveau calculé : ${LEVEL_LABEL[match.level]} (contenu couvert à ${Math.round(match.contentScore * 100)} %)`,
    `- Critère : ${criterionVersion}`,
    '',
    '## Ce qui est faux',
    '<!-- Décris l’erreur et, si possible, donne la page qui le montre. N’écris pas de données personnelles. -->',
    '',
  ].join('\n');
  const params = new URLSearchParams({ title, body });
  return `${ISSUES_URL}?${params.toString()}`;
}
