import { Link } from '../../router';
import { Section } from '../../ui';

export const AUDIENCES_ID = 'publics';

interface Audience {
  key: string;
  title: string;
  text: string;
  links: readonly { to: string; label: string }[];
}

/** Les trois publics du site et les pages qui leur sont destinées. */
export const AUDIENCES: readonly Audience[] = [
  {
    key: 'etudiants',
    title: 'Étudiantes et étudiants',
    text: 'Repère les cours qui ont des chances d’être reconnus avant de choisir tes universités, puis prépare l’ébauche de ton contrat d’études.',
    links: [
      { to: '/outil', label: 'Trouver mes équivalences' },
      { to: '/guide', label: 'Lire le guide de l’échange' },
    ],
  },
  {
    key: 'coordination',
    title: 'Personnes coordonnatrices',
    text: 'Les correspondances proposées, par cours de Poly et par université, avec leur niveau et la source de chaque cours, pour préparer l’étude des contrats d’études.',
    links: [{ to: '/coordination', label: 'Ouvrir l’espace coordination' }],
  },
  {
    key: 'poly',
    title: 'Polytechnique Montréal',
    text: 'Le projet, sa méthode, ses limites et la provenance des données, présentés pour le personnel des échanges internationaux.',
    links: [{ to: '/presentation', label: 'Lire la présentation' }],
  },
];

/** Trois cartes, une par public, avec les pages qui lui servent. */
export function Audiences() {
  return (
    <Section id={AUDIENCES_ID} title="À qui s’adresse Polyéchanges" tone="muted">
      <ul className="accueil-audiences" role="list">
        {AUDIENCES.map((audience) => (
          <li key={audience.key} className="accueil-audiences__item card" data-audience={audience.key}>
            <h3 className="accueil-audiences__title">{audience.title}</h3>
            <p className="accueil-audiences__text">{audience.text}</p>
            <ul className="accueil-audiences__links" role="list">
              {audience.links.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className="link-arrow">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </Section>
  );
}
