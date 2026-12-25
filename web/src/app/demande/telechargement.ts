import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { MessagesService } from '../commun/messages';
import type { Contrat } from './contrat';
import { type DossierDeChoix, DossiersService } from './dossiers';
import { extension } from './fichiers';
import type { PieceAEmpaqueter } from './paquet';

const FORMULAIRE_VIERGE = 'documents/contrat-etudes-hors-quebec.pdf';

/** Les documents que le site fabrique, et le ZIP du dossier entier : à la page du dossier comme à l'accueil, une fois tout prêt. */
@Injectable({ providedIn: 'root' })
export class TelechargementService {
  private readonly dossiers = inject(DossiersService);
  private readonly messages = inject(MessagesService);
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);

  readonly occupe = signal(false);

  /** Le contrat ou le tableau d'un choix ; vrai quand il est téléchargé. */
  pour(quoi: 'contrat' | 'tableau', d: DossierDeChoix): Promise<boolean> {
    return this.enCours(async () => {
      const nom = quoi === 'tableau' ? 'tableau-descriptif' : 'contrat-etudes';
      this.enregistrer(await this.pdf(quoi, d.contrat), `${nom}-${d.id}-${d.contrat.trimestre.id}.pdf`);
      this.messages.dire(quoi === 'tableau' ? 'Tableau téléchargé' : 'Contrat téléchargé : signe-le, puis ajoute-le ici');
    });
  }

  /** Les dossiers de tous les choix dans un seul ZIP ; vrai quand il est téléchargé. */
  async tout(): Promise<boolean> {
    const tous = this.dossiers.tous();
    if (!tous || !this.dossiers.complet()) return false;
    return this.enCours(async () => {
      const { empaqueter, nommer } = await import('./paquet');
      const plusieurs = tous.length > 1;
      // Un contrat et un tableau par choix ; les autres pièces, une seule fois.
      const pieces = new Map<string, PieceAEmpaqueter>();
      for (const d of tous) {
        const pour = plusieurs ? { pour: d.id } : {};
        for (const { id, cle, joint } of d.pieces.flatMap((p) => p.fichiers))
          if (joint) pieces.set(cle, { id, extension: extension(joint.nom), contenu: joint.contenu, ...(id === 'contrat' && pour) });
        pieces.set(`tableau/${d.id}`, { id: 'tableau', extension: 'pdf', contenu: await this.pdf('tableau', d.contrat), ...pour });
      }
      const paquet = nommer([...pieces.values()]);
      const nom = `dossier-echange-${plusieurs ? '' : `${tous[0].id}-`}${tous[0].contrat.trimestre.id}.zip`;
      this.enregistrer(new Blob([await empaqueter(paquet)], { type: 'application/zip' }), nom);
      this.messages.dire(`Dossier téléchargé : ${paquet.length} fichiers dans ton ZIP`);
    });
  }

  enregistrer(contenu: Blob, nom: string): void {
    const url = URL.createObjectURL(contenu);
    const lien = this.document.createElement('a');
    lien.href = url;
    lien.download = nom;
    lien.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  private async enCours(faire: () => Promise<void>): Promise<boolean> {
    if (this.occupe()) return false;
    this.occupe.set(true);
    try {
      await faire();
      return true;
    } catch {
      this.messages.dire('Le fichier n’a pas pu être fait. Vérifie ta connexion, puis réessaie.');
      return false;
    } finally {
      this.occupe.set(false);
    }
  }

  /** La bibliothèque PDF et le formulaire vierge ne se chargent qu'ici. */
  private async pdf(quoi: 'contrat' | 'tableau', c: Contrat): Promise<Blob> {
    const { remplirContrat, tableauDescriptif } = await import('./pdf');
    const contenu =
      quoi === 'tableau'
        ? await tableauDescriptif(c)
        : await remplirContrat(await firstValueFrom(this.http.get(FORMULAIRE_VIERGE, { responseType: 'arraybuffer' })), c);
    return new Blob([contenu], { type: 'application/pdf' });
  }
}
