import type { ReactNode } from 'react';
import { JUDGED_PAIRS } from '../../content/methode/calibration';
import { Section } from '../../ui';
import { integer } from './format';
import { SECTIONS } from './sections';

/** Icône décorative d'un point clé (trait de la couleur du texte, 24 × 24). */
function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      className="methode-point__icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

const POINTS: { key: string; icon: ReactNode; title: string; text: string }[] = [
  {
    key: 'calcul',
    icon: (
      <Icon>
        <path d="M4.5 16.5a7.5 7.5 0 1 1 15 0" />
        <path d="m12 16.5 3.75-4.5" />
        <path d="M3.5 19.5h17" />
      </Icon>
    ),
    title: 'Des niveaux calculés, jamais vérifiés un à un',
    text: `Chaque niveau (élevée, moyenne ou faible) sort du même calcul automatique, appliqué à toutes les paires de cours. Aucun niveau affiché n’a été vérifié par une personne : ${integer(JUDGED_PAIRS)} paires jugées à l’aveugle ont servi à mesurer la fiabilité du calcul.`,
  },
  {
    key: 'source',
    icon: (
      <Icon>
        <path d="M14 3.5H7a1.5 1.5 0 0 0-1.5 1.5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8z" />
        <path d="M14 3.5V8h4.5" />
        <path d="M8.75 12.5h6.5M8.75 16h4" />
      </Icon>
    ),
    title: 'Chaque information cite sa source',
    text: 'Les faits sur les universités et les cours d’accueil renvoient à la page d’origine, avec la date de la copie et l’extrait ou la ligne d’où ils viennent.',
  },
  {
    key: 'decision',
    icon: (
      <Icon>
        <circle cx="12" cy="7.5" r="3.25" />
        <path d="M5.5 20a6.5 6.5 0 0 1 13 0" />
      </Icon>
    ),
    title: 'La personne coordonnatrice décide',
    text: 'Un niveau aide à préparer le contrat d’études ; ce n’est pas une décision. La personne coordonnatrice des échanges du département décide de chaque équivalence.',
  },
];

/** Section 1 : les trois choses à retenir. */
export function EnBref() {
  return (
    <Section id={SECTIONS.bref.id} title={SECTIONS.bref.title}>
      <ul className="methode-points" role="list">
        {POINTS.map((p) => (
          <li key={p.key} className="card methode-point">
            {p.icon}
            <h3 className="methode-point__title">{p.title}</h3>
            <p className="methode-point__text">{p.text}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}
