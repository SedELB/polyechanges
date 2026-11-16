import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// jsdom n’implémente pas le défilement ; la coquille du site remonte en haut à chaque changement de page.
window.scrollTo = () => {};

afterEach(() => cleanup());
