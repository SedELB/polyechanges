import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Source } from '@shared/mvp';
import { SourceLien } from '../commun/source';

const PRATIQUES: Source = { url: 'https://firebase.google.com/support/privacy', consulteLe: '2026-12-24' };

/** Ce que le compte garde, où, et comment tout effacer. */
@Component({
  selector: 'app-confidentialite',
  imports: [RouterLink, SourceLien],
  template: `
    <div class="page">
      <div class="banniere">
        <div>
          <h1>Ce qui est gardé</h1>
        </div>
      </div>
      <div class="cartes cascade">
        <section class="carte" aria-labelledby="sans">
          <h2 id="sans">Sans compte</h2>
          <p>Rien n’est envoyé. Ton plan et tes fichiers restent dans ce navigateur.</p>
        </section>
        <section class="carte" aria-labelledby="compte">
          <h2 id="compte">Dans ton compte</h2>
          <dl>
            <div>
              <dt>Sur toi</dt>
              <dd>Nom, prénom, matricule, courriel, programme, année d’admission, concentration et cours déjà faits.</dd>
            </div>
            <div>
              <dt>Pour chaque demande</dt>
              <dd>Le trimestre, tes choix d’universités, tes cours, tes réponses du contrat et l’étape où tu en es.</dd>
            </div>
          </dl>
        </section>
        <section class="carte" aria-labelledby="fichiers">
          <h2 id="fichiers">Jamais envoyé, même avec un compte</h2>
          <p>
            Relevé de notes, CV, lettre, photo, preuve de langue et contrat signé. Sur un autre appareil, il faut les ajouter à nouveau.
          </p>
        </section>
        <section class="carte" aria-labelledby="lieu">
          <h2 id="lieu">Où, et qui peut le voir</h2>
          <p>Tes demandes sont à Montréal, dans une base de données de Google (Firestore).</p>
          <p>
            Ta connexion (courriel, mot de passe chiffré, adresse IP) passe par un autre service de Google, Firebase Authentication, qui fonctionne
            seulement aux États-Unis. <app-source [source]="pratiques" libelle="Ce que Google en dit" />
          </p>
          <p>
            Aucun autre étudiant ne peut lire ton compte. Les personnes qui gèrent le site voient la base, mais pas ton mot de passe.
          </p>
        </section>
        <section class="carte" aria-labelledby="effacer">
          <h2 id="effacer">Tout effacer</h2>
          <p>
            « Supprimer mon compte », dans <a routerLink="/moi">Mes informations</a>, efface tes demandes et ton compte tout de suite. Google retire
            ensuite ses copies de sauvegarde de ta connexion, en 180 jours au plus.
          </p>
        </section>
      </div>
    </div>
  `,
  styles: `
    .page {
      display: grid;
      gap: var(--e6);
      padding-block: 0 var(--e7);
    }

    .cartes {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--e5);
    }

    .carte,
    dl {
      display: grid;
      gap: var(--e3);
      align-content: start;
    }

    @media (min-width: 64em) {
      .cartes {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .carte:last-child:nth-child(odd) {
        grid-column: 1 / -1;
      }
    }

    dd {
      max-width: 75ch;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Confidentialite {
  protected readonly pratiques = PRATIQUES;
}
