import { Section } from '../../ui';
import { HOW_ID } from './Hero';

/** Les quatre étapes de l’outil, dans l’ordre de ses écrans. */
export const STEPS: readonly { title: string; text: string }[] = [
  {
    title: 'Choisis ta destination',
    text: 'Le pays ou le territoire où tu veux partir, sur la carte ou dans la liste.',
  },
  {
    title: 'Coche tes cours de Poly',
    text: 'Les cours de ton programme que tu aimerais suivre pendant l’échange.',
  },
  {
    title: 'Compare les universités',
    text: 'Pour chacune : niveau de chaque correspondance, charge de travail, dates du trimestre et source de chaque information.',
  },
  {
    title: 'Garde jusqu’à 3 universités',
    text: 'Pour chacune, copie ou imprime l’ébauche du contrat d’études, à reporter dans le formulaire officiel.',
  },
];

/** « Comment ça marche » : les étapes de l’outil, numérotées. */
export function HowItWorks() {
  return (
    <Section id={HOW_ID} title="Comment ça marche" tone="muted">
      <p className="lead accueil-section__lead">Quatre étapes, de la destination à l’ébauche du contrat d’études.</p>
      <ol className="accueil-steps" role="list">
        {STEPS.map((step, i) => (
          <li key={step.title} className="accueil-steps__item">
            <span className="accueil-steps__num" aria-hidden="true">
              {i + 1}
            </span>
            <h3 className="accueil-steps__title">
              <span className="visually-hidden">{`Étape ${i + 1} : `}</span>
              {step.title}
            </h3>
            <p className="accueil-steps__text">{step.text}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}
