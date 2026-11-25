import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { hrefFor, Link, matchPath, navigate, parseHash, resolveRoute, samePath, useLocation } from '.';

afterEach(() => window.history.replaceState(null, '', '/'));

describe('hrefFor', () => {
  it('donne le fragment d’une destination, avec ou sans « / » initial', () => {
    expect(hrefFor('/')).toBe('#/');
    expect(hrefFor('/universites/ntu-tw?pays=TW')).toBe('#/universites/ntu-tw?pays=TW');
    expect(hrefFor('methode')).toBe('#/methode');
  });
});

describe('parseHash', () => {
  it('lit le chemin et la requête du fragment', () => {
    const loc = parseHash('#/universites/ntu-tw?pays=TW&trimestre=hiver');
    expect(loc.path).toBe('/universites/ntu-tw');
    expect(loc.query.get('pays')).toBe('TW');
    expect(loc.query.get('trimestre')).toBe('hiver');
  });

  it('normalise : fragment vide, « / » final, « / » répétés', () => {
    expect(parseHash('').path).toBe('/');
    expect(parseHash('#').path).toBe('/');
    expect(parseHash('#/').path).toBe('/');
    expect(parseHash('#/methode/').path).toBe('/methode');
    expect(parseHash('#//a//b').path).toBe('/a/b');
    expect(parseHash('/sans-diese').path).toBe('/sans-diese');
  });

  it('un fragment qui n’est pas un chemin (ancre) donne la page d’accueil', () => {
    expect(parseHash('#contenu').path).toBe('/');
  });
});

describe('matchPath', () => {
  it('extrait et décode les paramètres', () => {
    expect(matchPath('/universites/:id', '/universites/ntu-tw')).toEqual({ id: 'ntu-tw' });
    expect(matchPath('/a/:x/b/:y', '/a/1/b/%C3%A9t%C3%A9')).toEqual({ x: '1', y: 'été' });
    expect(matchPath('/', '/')).toEqual({});
  });

  it('refuse un nombre de segments différent, un segment fixe différent ou un encodage invalide', () => {
    expect(matchPath('/universites/:id', '/universites')).toBeNull();
    expect(matchPath('/universites/:id', '/universites/a/b')).toBeNull();
    expect(matchPath('/universites/:id', '/pays/a')).toBeNull();
    expect(matchPath('/universites/:id', '/universites/%E0%A4%A')).toBeNull();
    expect(matchPath('/', '/methode')).toBeNull();
  });

  it('compare les segments fixes une fois décodés', () => {
    expect(matchPath('/méthode', '/m%C3%A9thode')).toEqual({});
  });
});

describe('resolveRoute', () => {
  const routes = [{ path: '/universites/:id' }, { path: '/universites/comparer' }, { path: '/' }];

  it('préfère un segment fixe à un paramètre, quel que soit l’ordre', () => {
    expect(resolveRoute(routes, '/universites/comparer')?.route.path).toBe('/universites/comparer');
    expect(resolveRoute(routes, '/universites/ntu-tw')).toEqual({ route: routes[0], params: { id: 'ntu-tw' } });
  });

  it('rend null pour un chemin inconnu', () => {
    expect(resolveRoute(routes, '/inconnu')).toBeNull();
  });
});

function Where() {
  const { path, query } = useLocation();
  return <p data-testid="where">{`${path}|${query.toString()}`}</p>;
}

describe('useLocation et navigate', () => {
  it('suit les changements de fragment, ceux de navigate comme ceux du navigateur', async () => {
    render(<Where />);
    expect(screen.getByTestId('where')).toHaveTextContent('/|');
    act(() => navigate('/methode?x=1'));
    expect(screen.getByTestId('where')).toHaveTextContent('/methode|x=1');
    expect(window.location.hash).toBe('#/methode?x=1');

    window.history.replaceState(null, '', '#/apropos');
    act(() => {
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(screen.getByTestId('where')).toHaveTextContent('/apropos|');
  });

  it('navigate avec replace remplace l’entrée courante de l’historique', () => {
    render(<Where />);
    const before = window.history.length;
    act(() => navigate('/a', { replace: true }));
    expect(window.history.length).toBe(before);
    expect(screen.getByTestId('where')).toHaveTextContent('/a|');
  });

  it('une destination sans « / » initial reste une page, pas une ancre', () => {
    render(<Where />);
    act(() => navigate('methode'));
    expect(window.location.hash).toBe('#/methode');
    expect(screen.getByTestId('where')).toHaveTextContent('/methode|');
  });

  it('une ancre interne (« #contenu ») ne change pas de page', () => {
    render(<Where />);
    act(() => navigate('/methode'));
    window.history.replaceState(null, '', '#contenu');
    act(() => {
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(screen.getByTestId('where')).toHaveTextContent('/methode|');
  });
});

describe('Link', () => {
  it('pointe vers le fragment et marque la page courante avec aria-current', () => {
    render(
      <>
        <Link to="/">Accueil</Link>
        <Link to="/methode">Méthode</Link>
        <Where />
      </>,
    );
    const home = screen.getByRole('link', { name: 'Accueil' });
    const method = screen.getByRole('link', { name: 'Méthode' });
    expect(home).toHaveAttribute('href', '#/');
    expect(home).toHaveAttribute('aria-current', 'page');
    expect(method).not.toHaveAttribute('aria-current');

    fireEvent.click(method);
    expect(screen.getByTestId('where')).toHaveTextContent('/methode|');
    expect(method).toHaveAttribute('aria-current', 'page');
    expect(home).not.toHaveAttribute('aria-current');
  });

  it('marque la page courante quand le navigateur encode les accents du chemin', () => {
    window.history.replaceState(null, '', '#/r%C3%A9sum%C3%A9');
    render(<Link to="/résumé">Résumé</Link>);
    expect(screen.getByRole('link')).toHaveAttribute('aria-current', 'page');
  });

  it('samePath compare les segments décodés', () => {
    expect(samePath('/r%C3%A9sum%C3%A9', '/résumé')).toBe(true);
    expect(samePath('/universites/a', '/universites')).toBe(false);
    expect(samePath('/%E0%A4%A', '/%E0%A4%A')).toBe(true);
  });

  it('la requête ne compte pas pour la page courante', () => {
    window.history.replaceState(null, '', '#/universites?pays=JP');
    render(<Link to="/universites?pays=TW">Universités de Taïwan</Link>);
    expect(screen.getByRole('link')).toHaveAttribute('aria-current', 'page');
  });

  it('un clic avec Ctrl (nouvel onglet) est laissé au navigateur', () => {
    render(
      <>
        <Link to="/methode">Méthode</Link>
        <Where />
      </>,
    );
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true });
    screen.getByRole('link').dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(screen.getByTestId('where')).toHaveTextContent('/|');
  });
});
