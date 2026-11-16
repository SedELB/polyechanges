import type { ReactNode } from 'react';
import { CALIBRATION_PAIRS, FROZEN_CRITERION } from '../../content/accueil/methode';
import { formatDay } from '../../logic/format';
import { Link } from '../../router';
import { Section } from '../../ui';
import { FrozenIcon, PersonIcon, SourceIcon } from './icons';

export const TRUST_ID = 'confiance';

interface Reason {
  key: string;
  icon: ReactNode;
  title: string;
  text: ReactNode;
  link?: { to: string; label: string };
}

const REASONS: readonly Reason[] = [
  {
    key: 'sources',
    icon: <SourceIcon className="accueil-reasons__icon" />,
    title: 'Chaque cours cite sa source',
    text: 'Le lien de la page d’où il a été lu, la date de collecte et la ligne de la copie conservée : tu peux tout vérifier par toi-même.',
  },
  {
    key: 'methode',
    icon: <FrozenIcon className="accueil-reasons__icon" />,
    title: 'Une méthode publique, calibrée et gelée',
    text: `Le critère de comparaison a été calibré sur ${CALIBRATION_PAIRS} paires de cours jugées à l’aveugle, puis gelé le ${formatDay(FROZEN_CRITERION.frozenAt)} (version ${FROZEN_CRITERION.version}) : il ne change pas d’une recherche à l’autre.`,
    link: { to: '/methode', label: 'Lire la méthode' },
  },
  {
    key: 'decision',
    icon: <PersonIcon className="accueil-reasons__icon" />,
    title: 'La décision reste humaine',
    text: 'Les niveaux sont calculés automatiquement et indiquent une équivalence probable. La personne coordonnatrice des échanges du département décide, à partir de ton contrat d’études.',
  },
];

/** « Pourquoi s’y fier » : sources citées, méthode gelée, décision humaine. */
export function WhyTrust() {
  return (
    <Section id={TRUST_ID} title="Pourquoi s’y fier">
      <ul className="accueil-reasons" role="list">
        {REASONS.map((reason) => (
          <li key={reason.key} className="accueil-reasons__item">
            <span className="accueil-reasons__badge">{reason.icon}</span>
            <h3 className="accueil-reasons__title">{reason.title}</h3>
            <p className="accueil-reasons__text">{reason.text}</p>
            {reason.link && (
              <Link to={reason.link.to} className="link-arrow accueil-reasons__link">
                {reason.link.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}
