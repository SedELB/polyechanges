import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import type { IdFichier } from '@shared/mvp';
import { Icone } from '../commun/icone';
import { MessagesService } from '../commun/messages';
import { aRegarder, type CleFichier, type FichierJoint, EXTENSIONS, FichiersService, formats, refus, taille } from './fichiers';
import type { Controle } from './verifier/lu';

let numero = 0;

/** L'endroit où l'on met un fichier du dossier, puis ce que le site y a vérifié. */
@Component({
  selector: 'app-depot-fichier',
  imports: [Icone],
  template: `
    @let f = joint();
    <div
      class="zone"
      [class.survol]="survol()"
      [class.pleine]="f"
      (dragover)="$event.preventDefault(); survol.set(true)"
      (dragleave)="survol.set(false)"
      (drop)="deposer($event)"
    >
      <div class="tete">
        <div class="texte">
          <strong [id]="base + '-nom'">{{ libelle() }}</strong>
          <span class="petit secondaire fichier">{{ f ? f.nom + ', ' + taille(f.taille) : formats() }}</span>
        </div>
        <div class="gestes">
          <label class="bouton" [class.principal]="!f">
            <input
              #choix
              type="file"
              class="visuellement-cache"
              [accept]="accepte()"
              [attr.aria-describedby]="erreur() ? base + '-erreur' : null"
              (change)="ajouter(choix.files?.[0]); choix.value = ''"
            />
            {{ f ? 'Changer' : 'Ajouter' }}<span class="visuellement-cache">&nbsp;: {{ libelle() }}</span>
          </label>
          @if (f) {
            <button type="button" class="bouton" (click)="ouvrir()">Voir<span class="visuellement-cache">&nbsp;: {{ f.nom }}</span></button>
            <button type="button" class="bouton" (click)="retirer()">Retirer<span class="visuellement-cache">&nbsp;: {{ f.nom }}</span></button>
          }
        </div>
      </div>
      @if (erreur(); as e) {
        <p class="petit erreur" [id]="base + '-erreur'" role="alert">{{ e }}</p>
      }
      @if (f && !f.lu) {
        <div
          class="avance"
          role="progressbar"
          aria-valuemin="0"
          aria-valuemax="100"
          [attr.aria-label]="'Vérification : ' + libelle()"
          [attr.aria-valuenow]="pourcent()"
          [style.--part]="avance().part"
        ></div>
      }
      <div role="status" class="statut">
        @if (f && !f.lu) {
          <p class="secondaire">{{ avance().quoi }}…</p>
        }
        @if (f && controles().length > 0) {
          <ul class="controles valide-anime" [attr.aria-labelledby]="base + '-nom'">
            @for (c of controles(); track c.texte) {
              <li class="avec-icone" [class]="c.etat" [style.--i]="$index">
                <app-icone [nom]="c.etat === 'ok' ? 'valide' : c.etat === 'info' ? 'aide' : 'alerte'" [taille]="20" />{{ c.texte }}
              </li>
            }
          </ul>
        }
      </div>
      @if (f && f.lu?.genre !== 'illisible' && aConfirmer()) {
        <label class="coche garde" [style.--i]="controles().length"
          ><input type="checkbox" [checked]="f.confirme === aConfirmer()" (change)="garder($any($event.target).checked)" />Garder quand même</label
        >
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
      max-width: 40rem;
    }

    .zone {
      display: grid;
      gap: var(--e3);
      padding: var(--e4);
      border: 2px dashed var(--contour);
      border-radius: var(--r-bloc);
      background: var(--surface);
      transition:
        border-color var(--d-court) var(--entree),
        background var(--d-court) var(--entree),
        box-shadow var(--d-moyen) var(--entree),
        scale var(--d-ressort) var(--ressort);
    }

    .pleine {
      border-style: solid;
      border-color: var(--ligne);
      box-shadow: var(--o-pose);
    }

    /* Un fichier passe au-dessus : la zone s'ouvre pour le recevoir. */
    .survol {
      border-style: solid;
      border-color: var(--primaire);
      background: color-mix(in srgb, var(--primaire) 10%, var(--surface));
      box-shadow: 0 0 0 0.3125rem color-mix(in srgb, var(--primaire) 18%, transparent);
      scale: 1.015;
    }

    /* La ligne se remplit au rythme de la lecture ; un reflet y passe tant qu'elle travaille. */
    .avance {
      --part: 0;

      position: relative;
      height: var(--e2);
      border-radius: var(--r-coche);
      background: color-mix(in srgb, var(--primaire) 16%, transparent);
      overflow: hidden;
    }

    .avance::before,
    .avance::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: inherit;
    }

    .avance::before {
      background: var(--primaire);
      transform-origin: left;
      scale: var(--part) 1;
      transition: scale var(--d-ressort) var(--arrivee);
    }

    .avance::after {
      background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--surface) 60%, transparent), transparent);
      animation: reflet var(--d-attente) linear infinite;
    }

    @keyframes reflet {
      from {
        translate: -100% 0;
      }

      to {
        translate: 100% 0;
      }
    }

    .tete,
    .gestes {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--e2);
    }

    .texte {
      flex: 1 1 12rem;
      display: grid;
      min-width: 0;
    }

    .fichier {
      overflow-wrap: anywhere;
    }

    label.bouton {
      cursor: pointer;
    }

    label.bouton:focus-within {
      outline: 3px solid var(--primaire);
      outline-offset: 2px;
    }

    /* La zone annoncée reste dans la page, sans prendre de place quand elle est vide. */
    .statut:empty {
      margin-top: calc(-1 * var(--e3));
    }

    .controles {
      display: grid;
      gap: var(--e2);
    }

    /* Ce que le site a trouvé se dit une ligne à la fois, puis la question. */
    .controles li,
    .garde {
      --i: 0;

      animation: monte var(--d-ressort) calc(var(--i) * 8 * var(--pas)) var(--arrivee) backwards;
    }

    .ok app-icone {
      color: var(--succes);
    }

    .attention app-icone {
      color: var(--alerte);
    }

    .info app-icone {
      color: var(--secondaire);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DepotFichier {
  protected readonly fichiers = inject(FichiersService);
  private readonly messages = inject(MessagesService);
  private readonly choix = viewChild.required<ElementRef<HTMLInputElement>>('choix');

  readonly id = input.required<IdFichier>();
  readonly cle = input.required<CleFichier>();
  readonly libelle = input.required<string>();
  readonly controles = input.required<Controle[]>();
  /** Pour un contrat : ce qu'il dit aujourd'hui, à garder avec le fichier signé. */
  readonly contrat = input<Pick<FichierJoint, 'empreinte' | 'retenus'>>();
  /** Un fichier vient d'être lu, ou gardé quand même malgré ses alertes. */
  readonly fini = output<'lu' | 'garde'>();

  protected readonly base = `depot-${numero++}`;
  protected readonly taille = taille;
  protected readonly survol = signal(false);
  protected readonly erreur = signal<string | null>(null);
  protected readonly joint = computed(() => this.fichiers.tous()[this.cle()]);
  protected readonly avance = computed(() => this.fichiers.avances()[this.cle()] ?? { part: 0, quoi: 'Vérification' });
  protected readonly pourcent = computed(() => Math.round(this.avance().part * 100));
  protected readonly formats = computed(() => formats(this.id()));
  protected readonly accepte = computed(() => EXTENSIONS[this.id()].map((e) => `.${e}`).join(','));
  protected readonly aConfirmer = computed(() => aRegarder(this.controles()));

  protected deposer(e: DragEvent): void {
    e.preventDefault();
    this.survol.set(false);
    this.ajouter(e.dataTransfer?.files[0]);
  }

  protected ajouter(fichier: File | undefined): void {
    if (!fichier) return;
    const probleme = refus(this.id(), fichier);
    this.erreur.set(probleme && (this.joint() ? `${probleme} Ton fichier d’avant est resté.` : probleme));
    if (!probleme) void this.fichiers.ajouter(this.id(), this.cle(), fichier, this.contrat()).then(() => this.fini.emit('lu'));
  }

  protected garder(oui: boolean): void {
    this.fichiers.confirmer(this.cle(), oui ? this.aConfirmer() : null);
    if (oui) this.fini.emit('garde');
  }

  protected ouvrir(): void {
    const f = this.joint();
    if (!f) return;
    const url = URL.createObjectURL(f.contenu);
    window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  protected retirer(): void {
    const avant = this.fichiers.tous();
    this.fichiers.retirer(this.cle());
    this.messages.dire('Fichier retiré', () => this.fichiers.remplacer(avant));
    this.choix().nativeElement.focus();
  }
}
