import { WEEK_STARTS_ON } from '../config';

// Weeks are stored as plain YYYY-MM-DD dates in the user's own time zone.
function toISO(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// Noon avoids daylight-saving changes moving the date.
function parse(iso: string): Date {
  return new Date(`${iso}T12:00:00`);
}

export function weekStart(d: Date = new Date()): string {
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
  day.setDate(day.getDate() - ((day.getDay() - WEEK_STARTS_ON + 7) % 7));
  return toISO(day);
}

export function addDays(iso: string, days: number): string {
  const d = parse(iso);
  d.setDate(d.getDate() + days);
  return toISO(d);
}

export function weeksBetween(from: string, to: string): number {
  return Math.round((parse(to).getTime() - parse(from).getTime()) / (7 * 24 * 60 * 60 * 1000));
}

export function formatDate(iso: string): string {
  return parse(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatShortDate(iso: string): string {
  return parse(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

// The day something happened, in the viewer's time zone, from a full timestamp.
export function formatDay(timestamp: string): string {
  return new Date(timestamp).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

export function weekTitle(iso: string): string {
  const now = weekStart();
  if (iso === now) return "This week's list";
  if (iso === addDays(now, 7)) return "Next week's list";
  if (iso === addDays(now, -7)) return "Last week's list";
  return 'Weekly list';
}
