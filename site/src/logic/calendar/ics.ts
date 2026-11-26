/**
 * Fichier iCalendar (RFC 5545) d'événements en jours entiers, écrit dans le navigateur.
 * Aucun fuseau : une date AAAA-MM-JJ reste le même jour dans tout agenda.
 */

export interface CalendarEvent {
  /** Identifiant stable : le même événement exporté deux fois remplace le premier dans l'agenda. */
  uid: string;
  /** Premier jour, AAAA-MM-JJ. */
  start: string;
  /** Dernier jour compris, AAAA-MM-JJ ; absent pour un seul jour. */
  end?: string;
  summary: string;
  description: string;
  /** Page source du fait. */
  url?: string;
}

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Vrai pour une date AAAA-MM-JJ qui existe (pas de 31 avril). */
export function isIsoDay(value: string): boolean {
  const m = ISO_DAY.exec(value);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]);
}

const compact = (iso: string) => iso.replaceAll('-', '');

/** Lendemain d'une date AAAA-MM-JJ (fin exclusive d'un événement en jours entiers). */
export function nextDay(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}

/** Texte d'une propriété : barre oblique inverse, point-virgule, virgule et saut de ligne échappés. */
export function escapeText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

const encoder = new TextEncoder();

/** Plie une ligne en morceaux de 75 octets au plus (espace de tête comprise), sans couper un caractère. */
export function foldLine(line: string): string {
  const parts: string[] = [];
  let current = '';
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    const limit = parts.length === 0 ? 75 : 74;
    if (size + bytes > limit) {
      parts.push(current);
      current = '';
      size = 0;
    }
    current += char;
    size += bytes;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

const stamp = (now: Date) => now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/** Le fichier .ics, lignes terminées par CRLF ; un événement dont une date n'est pas valide est écarté. */
export function buildCalendar(events: readonly CalendarEvent[], now: Date, name = 'Polyéchanges'): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//polyechanges//dates sourcees//FR',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${escapeText(name)}`,
  ];
  for (const e of events) {
    const last = e.end ?? e.start;
    if (!isIsoDay(e.start) || !isIsoDay(last) || last < e.start) continue;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.uid}`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART;VALUE=DATE:${compact(e.start)}`,
      `DTEND;VALUE=DATE:${compact(nextDay(last))}`,
      `SUMMARY:${escapeText(e.summary)}`,
      `DESCRIPTION:${escapeText(e.description)}`,
      ...(e.url ? [`URL:${e.url}`] : []),
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}
