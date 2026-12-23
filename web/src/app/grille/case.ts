import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { type SectionPlacee, titreSection } from './disposition';

/** Une case à remplir de la grille : ce qu'on y met, ce qui est déjà choisi, et le bouton qui ouvre ses cours. */
@Component({
  selector: 'app-case',
  template: `
    @let p = place();
    <button
      type="button"
      [class.ouverte]="ouverte()"
      [class.pleine]="pleine()"
      [attr.data-case]="p.cle"
      [attr.aria-expanded]="ouverte()"
      [attr.title]="p.section.libelle"
      (click)="ouvrir.emit(p.cle)"
    >
      <span class="titre">{{ titre() }}</span>
      <span class="bas">
        @if (autre()) {
          <span class="action">Autre orientation</span>
        } @else {
          <span [class.alerte]="p.section.credits !== null && p.poses > p.section.credits">{{ credits() }}</span>
          <span class="action">{{ pleine() ? 'Changer' : 'Choisir' }}</span>
        }
      </span>
    </button>
  `,
  styles: `
    :host {
      display: block;
    }

    button {
      display: grid;
      align-content: space-between;
      width: 100%;
      height: 100%;
      min-height: var(--cible);
      padding: var(--e2) var(--e3);
      border: 1px dashed var(--contour);
      border-radius: var(--r-bloc);
      background: var(--surface);
      color: var(--secondaire);
      font-size: var(--t-petit);
      line-height: 1.25;
      text-align: left;
      cursor: pointer;
      transition: border-color var(--d-court) var(--entree);
    }

    button:hover {
      border-color: var(--primaire);
    }

    .pleine {
      border-style: solid;
      border-color: var(--ligne);
    }

    .ouverte {
      border-style: solid;
      border-color: var(--primaire);
      box-shadow: inset 0 0 0 1px var(--primaire);
    }

    .titre {
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 3;
      overflow: hidden;
      color: var(--encre);
      font-weight: 600;
    }

    .bas {
      display: flex;
      justify-content: space-between;
      gap: var(--e2);
    }

    .action {
      color: var(--primaire);
      font-weight: 600;
      text-decoration: underline;
      text-underline-offset: 3px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CaseARemplir {
  readonly place = input.required<SectionPlacee>();
  readonly ouverte = input(false);
  /** Une autre orientation est commencée : cette case ne sert pas. */
  readonly autre = input(false);
  readonly ouvrir = output<string>();

  protected readonly titre = computed(() => titreSection(this.place().section));
  protected readonly pleine = computed(() => {
    const { section, poses } = this.place();
    return section.credits !== null && poses >= section.credits;
  });
  protected readonly credits = computed(() => {
    const { section, poses } = this.place();
    if (section.credits === null) return 'Crédits : Non disponible';
    return poses > 0 ? `${poses} cr. sur ${section.credits}` : `${section.credits} cr.`;
  });
}
