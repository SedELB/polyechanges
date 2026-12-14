import { provideHttpClient, withFetch } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withHashLocation } from '@angular/router';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Routage par hash : un rechargement de page marche aussi sur GitHub Pages (site statique, sans réécriture d'URL).
    provideRouter(routes, withHashLocation()),
    provideHttpClient(withFetch()),
  ],
};
