import { type ISODate, addDays } from '../engine/dates.ts';
import type { Plan } from '../engine/cycle.ts';
import type { AppData, Lang } from '../data/types.ts';
import { t } from '../i18n/strings.ts';

const stamp = (d: ISODate) => `${d.replace(/-/g, '')}T090000Z`;
const date = (d: ISODate) => d.replace(/-/g, '');

/** Keep commas, semicolons and newlines from breaking the file. */
const esc = (v: string) => v.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

export interface IcsEvent {
  uid: string;
  start: ISODate;
  end: ISODate;
  summary: string;
  description?: string;
}

export function buildIcs(events: IcsEvent[], today: ISODate): string {
  const out: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Ajaza//Ajaza//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];
  for (const e of events) {
    out.push('BEGIN:VEVENT');
    out.push(`UID:${e.uid}@ajaza`);
    out.push(`DTSTAMP:${stamp(today)}`);
    out.push(`DTSTART;VALUE=DATE:${date(e.start)}`);
    // DTEND is exclusive for all-day events, so the last day stays inside the event.
    out.push(`DTEND;VALUE=DATE:${date(addDays(e.end, 1))}`);
    out.push(`SUMMARY:${esc(e.summary)}`);
    if (e.description) out.push(`DESCRIPTION:${esc(e.description)}`);
    out.push('TRANSP:TRANSPARENT');
    out.push('END:VEVENT');
  }
  out.push('END:VCALENDAR');
  return out.join('\r\n') + '\r\n';
}

/** Every period in the plan plus every pass, ready for the phone calendar. */
export function planIcs(data: AppData, plan: Plan, lang: Lang, today: ISODate): string {
  const events: IcsEvent[] = plan.periods.map((p, i) => ({
    uid: `p${i}-${p.start}`,
    start: p.start,
    end: p.end!,
    summary: p.name ?? `${t(lang, p.kind)} ${i + 1}`,
    description: `${t(lang, p.kind)} · ${t(lang, 'appName')}`,
  }));
  for (const p of data.passes) {
    events.push({ uid: `x-${p.start}`, start: p.start, end: p.end, summary: p.label ?? t(lang, 'passTitle') });
  }
  return buildIcs(events, today);
}
