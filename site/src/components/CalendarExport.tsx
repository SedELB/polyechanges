import { buildCalendar, type CalendarEvent } from '../logic/calendar/ics';
import { downloadText } from '../pages/coordination/download';

/**
 * Bouton qui télécharge un fichier .ics des dates données, écrit dans le navigateur (sans serveur ni compte).
 * Rien n'est affiché sans date : le fichier ne contient que des dates sourcées.
 */
export function CalendarExport({ events, fileName, label = 'Ajouter les dates à mon agenda (.ics)' }: { events: CalendarEvent[]; fileName: string; label?: string }) {
  if (events.length === 0) return null;
  const count = `${events.length} ${events.length > 1 ? 'dates sourcées' : 'date sourcée'}`;
  return (
    <button
      type="button"
      className="btn btn--secondary"
      aria-label={`${label}, ${count}`}
      onClick={() => downloadText(fileName, buildCalendar(events, new Date()), 'text/calendar;charset=utf-8')}
    >
      {label}
    </button>
  );
}
