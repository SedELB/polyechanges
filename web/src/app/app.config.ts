import { provideHttpClient, withFetch } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withHashLocation, withViewTransitions } from '@angular/router';
import { routes } from './app.routes';
import { PASSAGE } from './mouvement/passage';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Routage par hash : un rechargement de page marche aussi sur GitHub Pages (site statique, sans réécriture d'URL).
    provideRouter(routes, withHashLocation(), withViewTransitions(PASSAGE)),
    provideHttpClient(withFetch()),
  ],
};
