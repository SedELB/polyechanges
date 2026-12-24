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
      <h1>Ce qui est gardé</h1>
      <section aria-labelledby="sans">
        <h2 id="sans">Sans compte</h2>
        <p>Rien de ce que tu choisis ou écris n’est envoyé. Ton plan et tes fichiers restent dans ce navigateur.</p>
      </section>
      <section aria-labelledby="compte">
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
      <section aria-labelledby="fichiers">
        <h2 id="fichiers">Jamais envoyé, même avec un compte</h2>
        <p>
          Relevé de notes, CV, lettre, photo, preuve de langue et contrat signé. Ils restent dans le navigateur où tu les as ajoutés : sur un autre
          appareil, il faut les ajouter à nouveau.
        </p>
      </section>
      <section aria-labelledby="lieu">
        <h2 id="lieu">Où, et qui peut le voir</h2>
        <p>Tes demandes sont à Montréal, dans une base de données de Google (Firestore).</p>
        <p>
          Ta connexion (courriel, mot de passe chiffré, adresse IP) passe par un autre service de Google, Firebase Authentication, qui fonctionne
          seulement aux États-Unis. <app-source [source]="pratiques" libelle="Ce que Google en dit" />
        </p>
        <p>
          Aucun autre étudiant ne peut lire ton compte. Les personnes qui gèrent le site ont accès à la base pour l’entretenir, mais pas à ton mot de
          passe.
        </p>
      </section>
      <section aria-labelledby="effacer">
        <h2 id="effacer">Tout effacer</h2>
        <p>
          « Supprimer mon compte », en bas de <a routerLink="/demandes">Mes demandes</a>, efface tes demandes et ton compte tout de suite. Google retire
          ensuite ses copies de sauvegarde de ta connexion, en 180 jours au plus.
        </p>
      </section>
    </div>
  `,
  styles: `
    .page {
      display: grid;
      gap: var(--e6);
      padding-block: var(--e5) var(--e7);
    }

    section,
    dl {
      display: grid;
      gap: var(--e2);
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
