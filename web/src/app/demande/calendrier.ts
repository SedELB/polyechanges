import { APRES_DEPOT, COURRIEL_CONTRATS, type DateIso, GUIDE_CONTRATS, prochainDepot, type TrimestreEchange } from '@shared/mvp';

/** Un événement en jours entiers. */
export interface Evenement {
  /** Stable : le même événement ajouté deux fois remplace le premier. */
  id: string;
  du: DateIso;
  /** Dernier jour compris. */
  au: DateIso;
  titre: string;
  description: string;
  url: string;
}

/** Les dates de la demande encore à venir, chacune avec ce que Poly en dit. */
export function evenements(t: TrimestreEchange, jour: DateIso): Evenement[] {
  const depot = prochainDepot(t.id, jour);
  const tous: (Evenement | null)[] = [
    depot && {
      id: `depot-${depot.du}`,
      du: depot.du,
      au: depot.au,
      titre: 'Échange : dépôt de la demande sur MoveON',
      description: depot.extrait,
      url: depot.source.url,
    },
    {
      id: `contrat-${t.contratAvant}`,
      du: t.contratAvant,
      au: t.contratAvant,
      titre: 'Échange : dernier jour pour le contrat signé',
      description: `${APRES_DEPOT.registrariat.extrait} (${COURRIEL_CONTRATS}).`,
      url: GUIDE_CONTRATS.url,
    },
    {
      id: `modifications-${t.modifierAvant}`,
      du: t.modifierAvant,
      au: t.modifierAvant,
      titre: 'Échange : dernier jour pour modifier le contrat',
      description: `${APRES_DEPOT.modifications.extrait}.`,
      url: GUIDE_CONTRATS.url,
    },
  ];
  return tous.filter((e) => e !== null && e.au >= jour).filter((e) => e !== null);
}

const compact = (jour: DateIso): string => jour.replaceAll('-', '');

/** Le lendemain d'un jour : la fin d'un événement iCalendar n'est pas comprise. */
export function lendemain(jour: DateIso): DateIso {
  const [a, m, j] = jour.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, j + 1)).toISOString().slice(0, 10);
}

const echapper = (t: string): string => t.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** Plie une ligne à 75 octets, sans couper un caractère (RFC 5545). */
function plier(ligne: string): string {
  const octets = new TextEncoder();
  const morceaux: string[] = [];
  let morceau = '';
  let taille = 0;
  for (const c of ligne) {
    const n = octets.encode(c).length;
    if (taille + n > (morceaux.length === 0 ? 75 : 74)) {
      morceaux.push(morceau);
      morceau = '';
      taille = 0;
    }
    morceau += c;
    taille += n;
  }
  return [...morceaux, morceau].join('\r\n ');
}

/** Le fichier iCalendar, avec un rappel une semaine avant chaque date. */
export function calendrier(liste: readonly Evenement[], maintenant: Date): string {
  const cree = maintenant.toISOString().replace(/[-:]|\.\d{3}/g, '');
  return (
    [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Polyechanges//Dossier//FR',
      'CALSCALE:GREGORIAN',
      ...liste.flatMap((e) => [
        'BEGIN:VEVENT',
        `UID:${e.id}@polyechanges`,
        `DTSTAMP:${cree}`,
        `DTSTART;VALUE=DATE:${compact(e.du)}`,
        `DTEND;VALUE=DATE:${compact(lendemain(e.au))}`,
        `SUMMARY:${echapper(e.titre)}`,
        `DESCRIPTION:${echapper(e.description)}`,
        `URL:${e.url}`,
        'TRANSP:TRANSPARENT',
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${echapper(e.titre)}`,
        'TRIGGER:-P7D',
        'END:VALARM',
        'END:VEVENT',
      ]),
      'END:VCALENDAR',
    ]
      .map(plier)
      .join('\r\n') + '\r\n'
  );
}
