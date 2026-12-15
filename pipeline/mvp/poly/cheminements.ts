import * as cheerio from 'cheerio';
import type { Cohorte } from '../../../shared/mvp/index.js';
import { identifiant, texte } from '../commun.js';

/** Un lien de grille publié sur la page du programme : la concentration et l'adresse du PDF. */
export interface LienGrille {
  concentrationId: string;
  /** Nom tel que publié (texte du lien). */
  nom: string;
  /** Adresse absolue du PDF (espaces encodés). */
  url: string;
}

/** Une ligne « Année d'admission … » du tableau des cheminements et ses liens. */
export interface CohortePubliee {
  /** Ex. « A2026-H2027 ». */
  id: string;
  /** Ex. « Année d'admission A2026-H2027 ». */
  libelle: string;
  grilles: LienGrille[];
}

const COHORTE = /^Année d'admission (A\d{4}-H\d{4})$/;

/**
 * Lit le tableau de la section « Cheminement (selon l'année d'admission) » d'une page de programme de Poly : une ligne
 * « Année d'admission A…-H… », puis une ligne de liens (un par concentration). Les cohortes gardent l'ordre de la page
 * (la plus récente d'abord).
 */
export function lireCheminements(html: string, urlPage: string): CohortePubliee[] {
  const $ = cheerio.load(html);
  const section = $('.field-name-field-cheminement');
  if (section.length !== 1) throw new Error('Section « Cheminement » introuvable sur la page du programme');
  const cohortes: CohortePubliee[] = [];
  let courante: CohortePubliee | null = null;
  section.find('table tr').each((_, tr) => {
    const ligne = $(tr);
    const titre = COHORTE.exec(texte(ligne.text()));
    if (titre) {
      courante = { id: titre[1], libelle: texte(ligne.text()), grilles: [] };
      cohortes.push(courante);
      return;
    }
    const liens = ligne.find('a[href]');
    if (liens.length === 0) return;
    if (courante === null) throw new Error('Liens de grilles avant toute « Année d\'admission »');
    const cible: CohortePubliee = courante;
    liens.each((_i, a) => {
      const nom = texte($(a).text());
      const href = $(a).attr('href') ?? '';
      if (!/\.pdf(\?|$)/i.test(href)) return;
      const lien: LienGrille = { concentrationId: identifiant(nom), nom, url: new URL(href, urlPage).href };
      if (cible.grilles.some((g) => g.concentrationId === lien.concentrationId)) {
        throw new Error(`Concentration en double pour ${cible.id} : ${nom}`);
      }
      cible.grilles.push(lien);
    });
  });
  if (cohortes.length === 0) throw new Error('Aucune « Année d\'admission » dans la section « Cheminement »');
  return cohortes;
}

/** Les `n` cohortes les plus récentes (premières lignes du tableau). */
export function dernieresCohortes(cohortes: CohortePubliee[], n: number): CohortePubliee[] {
  return cohortes.slice(0, n);
}

/** Les cohortes au format du contrat : concentrations telles que publiées, source = la page du programme. */
export function versCohortes(cohortes: CohortePubliee[], page: { url: string; consulteLe: string }): Cohorte[] {
  return cohortes.map((c) => ({
    id: c.id,
    libelle: c.libelle,
    concentrations: c.grilles.map((g) => ({ id: g.concentrationId, nom: g.nom })),
    source: { url: page.url, consulteLe: page.consulteLe },
  }));
}
