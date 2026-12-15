import type { ComponentFixture } from '@angular/core/testing';

/** Laisse les promesses des lectures se résoudre, puis attend l'affichage (tests seulement). */
export async function stabiliser(fixture: ComponentFixture<unknown>): Promise<void> {
  await new Promise((r) => setTimeout(r, 0));
  await fixture.whenStable();
}
