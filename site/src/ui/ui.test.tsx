import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { expectNoForbiddenWords } from '../test/forbiddenWords';
import { Callout, LevelBadge, PageHeader, Section, Stat } from '.';

describe('PageHeader', () => {
  it('rend le seul h1, avec la rubrique, l’introduction et les actions', () => {
    render(
      <PageHeader eyebrow="Méthode" title="Comment les cours sont comparés" lead="Trois étapes, chacune avec sa source.">
        <a href="#/">Commencer</a>
      </PageHeader>,
    );
    const headings = screen.getAllByRole('heading', { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent('Comment les cours sont comparés');
    expect(screen.getByText('Méthode')).toHaveClass('eyebrow');
    expect(screen.getByText('Trois étapes, chacune avec sa source.')).toHaveClass('lead');
    expect(screen.getByRole('link', { name: 'Commencer' })).toBeInTheDocument();
    expectNoForbiddenWords(document.body);
  });

  it('sans rubrique ni introduction, n’affiche que le titre', () => {
    const { container } = render(<PageHeader title="Page introuvable" />);
    expect(container.querySelector('.eyebrow')).toBeNull();
    expect(container.querySelector('.lead')).toBeNull();
    expect(container.querySelector('.page-header__actions')).toBeNull();
  });
});

describe('Section', () => {
  it('nomme la région par son titre (h2) et garde son identifiant', () => {
    const { container } = render(
      <Section id="faq" title="Questions fréquentes" tone="muted">
        <p>Contenu</p>
      </Section>,
    );
    const region = screen.getByRole('region', { name: 'Questions fréquentes' });
    expect(region).toHaveAttribute('id', 'faq');
    expect(region).toHaveClass('section', 'section--muted');
    expect(screen.getByRole('heading', { level: 2, name: 'Questions fréquentes' })).toBeInTheDocument();
    expect(container.querySelector('.container')).toContainElement(screen.getByText('Contenu'));
  });

  it('sans titre, n’est pas une région nommée ; « narrow » rétrécit la colonne', () => {
    const { container } = render(
      <Section narrow>
        <p>Texte</p>
      </Section>,
    );
    const section = container.querySelector('section')!;
    expect(section).not.toHaveAttribute('aria-labelledby');
    expect(section).toHaveClass('section');
    expect(section).not.toHaveClass('section--muted');
    expect(section.querySelector('.container')).toHaveClass('container--narrow');
  });
});

describe('Stat', () => {
  it('affiche la valeur, le libellé et la précision', () => {
    render(<Stat value="15" label="universités partenaires" hint="en Asie" />);
    expect(screen.getByText('15')).toHaveClass('stat__value');
    expect(screen.getByText('universités partenaires')).toHaveClass('stat__label');
    expect(screen.getByText('en Asie')).toHaveClass('stat__hint');
  });
});

describe('Callout', () => {
  it('porte son ton, son titre et son contenu ; l’icône est décorative', () => {
    const { container } = render(
      <Callout tone="warning" title="À vérifier">
        <p>Les niveaux sont calculés automatiquement.</p>
      </Callout>,
    );
    const callout = container.querySelector('.callout')!;
    expect(callout).toHaveAttribute('data-tone', 'warning');
    expect(screen.getByText('À vérifier')).toHaveClass('callout__title');
    expect(screen.getByText('Les niveaux sont calculés automatiquement.')).toBeInTheDocument();
    expect(callout.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});

describe('LevelBadge', () => {
  it('écrit élevée, moyenne ou faible et garde le niveau pour la couleur', () => {
    render(
      <>
        <LevelBadge level="elevee" />
        <LevelBadge level="moyenne" />
        <LevelBadge level="faible" />
      </>,
    );
    expect(screen.getByText('élevée')).toHaveAttribute('data-level', 'elevee');
    expect(screen.getByText('moyenne')).toHaveAttribute('data-level', 'moyenne');
    expect(screen.getByText('faible')).toHaveClass('badge', 'badge--level');
  });
});
