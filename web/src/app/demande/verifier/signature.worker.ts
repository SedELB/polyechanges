import { champsRemplis, type Gris, type Modele } from './signature';

/** Le calage prend une à trois secondes : hors du fil de l'écran, la page reste vive. */
addEventListener('message', ({ data }: MessageEvent<{ pages: Gris[]; modele: Modele; photo: boolean }>) => {
  let mieux: ReturnType<typeof champsRemplis> = null;
  for (const page of data.pages) {
    const lu = champsRemplis(page, data.modele, data.photo);
    if (lu && (!mieux || lu.note > mieux.note)) mieux = lu;
  }
  postMessage(mieux);
});
