import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import type { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withHashLocation } from '@angular/router';
import { CLE_ETAPE } from '../app/parcours/guide';
import { CLE_CHOIX, CLE_PROFIL, CLE_RETENUS, CLE_UNIVERSITE } from '../app/parcours/parcours';
import { FICHIERS_EXEMPLE, servir } from './servir';

/** Le profil des données d'exemple. */
export const CLE_EXEMPLE = 'EXA/A2000-H2001/exemple';

export interface Depart {
  /** `false` : aucun profil gardé. */
  profil?: boolean;
  dejaCompletes?: string[];
  aFaireEnEchange?: string[];
  auChoix?: Record<string, string[]>;
  universite?: string;
  retenus?: Record<string, string>;
  /** Cours retenus dans d'autres universités. */
  ailleurs?: Record<string, Record<string, string>>;
  /** La dernière étape ouverte. */
  etape?: string;
  fichiers?: Record<string, unknown>;
  /** Paramètres de l'adresse (`cours=…`, `fiche=…`). */
  adresse?: string;
}

/** Monte un écran seul, avec des choix déjà gardés et les fichiers d'exemple. */
export async function monter<T>(ecran: Type<T>, depart: Depart = {}) {
  localStorage.clear();
  if (depart.profil !== false)
    localStorage.setItem(CLE_PROFIL, JSON.stringify({ programme: 'EXA', cohorte: 'A2000-H2001', concentration: 'exemple' }));
  localStorage.setItem(
    CLE_CHOIX,
    JSON.stringify({ [CLE_EXEMPLE]: { dejaCompletes: depart.dejaCompletes ?? [], aFaireEnEchange: depart.aFaireEnEchange ?? [], auChoix: depart.auChoix } }),
  );
  if (depart.universite) localStorage.setItem(CLE_UNIVERSITE, depart.universite);
  const retenus = { ...(depart.retenus && { [depart.universite ?? '']: depart.retenus }), ...depart.ailleurs };
  localStorage.setItem(CLE_RETENUS, JSON.stringify(Object.fromEntries(Object.entries(retenus).map(([id, r]) => [`${CLE_EXEMPLE}/${id}`, r]))));
  if (depart.etape) localStorage.setItem(CLE_ETAPE, depart.etape);

  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: '**', component: ecran }], withHashLocation()),
      provideHttpClient(),
      provideHttpClientTesting(),
    ],
  });
  await TestBed.inject(Router).navigateByUrl(`/?${depart.adresse ?? ''}`);
  const fixture = TestBed.createComponent(ecran);
  const http = TestBed.inject(HttpTestingController);
  const fichiers = depart.fichiers ?? FICHIERS_EXEMPLE;
  const attendre = () => servir(http, fixture, fichiers);
  await attendre();
  const element = fixture.nativeElement as HTMLElement;
  return {
    fixture,
    element,
    fichiers,
    attendre,
    /** Clique, puis attend l'affichage. */
    cliquer: async (cible: HTMLElement | null | undefined) => {
      if (!cible) throw new Error('élément absent');
      cible.click();
      await attendre();
    },
    bouton: (libelle: string) => [...element.querySelectorAll<HTMLElement>('button, a')].find((b) => texte(b).includes(libelle)) ?? null,
  };
}

/** Le texte d'un élément : ses morceaux séparés par une espace, espaces réduites (insécables comprises). */
export function texte(e: Element | null | undefined): string {
  if (!e) return '';
  const morceaux: string[] = [];
  const visite = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
  while (visite.nextNode()) morceaux.push(visite.currentNode.textContent ?? '');
  return morceaux.join(' ').replace(/\s+/g, ' ').trim();
}
