import { describe, expect, it } from 'vitest';
import { buildCalendar, escapeText, foldLine, isIsoDay, nextDay } from './ics';

const NOW = new Date('2026-11-26T18:00:00.000Z');
const encoder = new TextEncoder();

describe('ics', () => {
  it('reconnaît les dates qui existent', () => {
    expect(isIsoDay('2027-01-04')).toBe(true);
    expect(isIsoDay('2027-04-31')).toBe(false);
    expect(isIsoDay('4 janvier')).toBe(false);
  });

  it('donne le lendemain, mois et années compris', () => {
    expect(nextDay('2027-01-18')).toBe('2027-01-19');
    expect(nextDay('2026-12-31')).toBe('2027-01-01');
    expect(nextDay('2028-02-28')).toBe('2028-02-29');
  });

  it('échappe les caractères réservés', () => {
    expect(escapeText('a, b; c\\d\ne')).toBe('a\\, b\\; c\\\\d\\ne');
  });

  it('plie les longues lignes à 75 octets sans couper un caractère', () => {
    const line = `DESCRIPTION:${'é'.repeat(100)}`;
    const folded = foldLine(line).split('\r\n');
    expect(folded.length).toBeGreaterThan(1);
    for (const part of folded) expect(encoder.encode(part).length).toBeLessThanOrEqual(75);
    expect(folded.map((p, i) => (i === 0 ? p : p.slice(1))).join('')).toBe(line);
  });

  it('écrit des événements en jours entiers, fin exclusive, lignes en CRLF', () => {
    const text = buildCalendar(
      [
        { uid: 'depot@x', start: '2027-01-04', end: '2027-01-18', summary: 'Dépôt', description: 'Source : x', url: 'https://example.org/' },
        { uid: 'jour@x', start: '2027-02-22', summary: 'Début', description: 'd' },
      ],
      NOW,
    );
    expect(text.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
    expect(text.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(text).toContain('DTSTART;VALUE=DATE:20270104\r\nDTEND;VALUE=DATE:20270119\r\n');
    expect(text).toContain('DTSTART;VALUE=DATE:20270222\r\nDTEND;VALUE=DATE:20270223\r\n');
    expect(text).toContain('DTSTAMP:20261126T180000Z');
    expect(text).toContain('URL:https://example.org/');
    expect(text.split('BEGIN:VEVENT')).toHaveLength(3);
    expect(text.replace(/\r\n/g, '')).not.toMatch(/\n/);
  });

  it('écarte un événement dont une date est invalide ou à l’envers', () => {
    const text = buildCalendar(
      [
        { uid: 'a', start: '2027-04-31', summary: 'x', description: '' },
        { uid: 'b', start: '2027-05-10', end: '2027-05-01', summary: 'y', description: '' },
      ],
      NOW,
    );
    expect(text).not.toContain('BEGIN:VEVENT');
  });
});
