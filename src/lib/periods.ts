import { addDays, formatDate, formatShortDate } from './dates';

export type PeriodView = 'week' | 'month' | 'quarter' | 'half' | 'year';
export type Period = { key: string; label: string; title: string };

const WEEKS_SHOWN = 8;
const pad = (n: number) => String(n).padStart(2, '0');
const monthName = (month: number, style: 'short' | 'long') =>
  new Date(2024, month, 15).toLocaleDateString(undefined, { month: style });

// A week belongs whole to the month, quarter and year that most of its days fall in.
function yearMonth(week: string): [year: number, month: number] {
  const [y, m] = addDays(week, 3).split('-').map(Number);
  return [y, m - 1];
}

// Keys sort by time within a view: 2026-12-20, 2026-12, 2026-4, 2026-2, 2026.
export function periodKey(week: string, view: PeriodView): string {
  if (view === 'week') return week;
  const [year, month] = yearMonth(week);
  if (view === 'month') return `${year}-${pad(month + 1)}`;
  if (view === 'quarter') return `${year}-${Math.floor(month / 3) + 1}`;
  if (view === 'half') return `${year}-${month < 6 ? 1 : 2}`;
  return String(year);
}

const PARTS = { month: 12, quarter: 4, half: 2 };

export function describePeriod(key: string, view: PeriodView): Period {
  if (view === 'week') return { key, label: formatShortDate(key), title: `Week of ${formatDate(key)}` };
  const [year, part] = key.split('-');
  if (view === 'year') return { key, label: year, title: year };
  const n = Number(part) - 1;
  if (view === 'month') return { key, label: monthName(n, 'short'), title: `${monthName(n, 'long')} ${year}` };
  const size = 12 / PARTS[view];
  const span = `${monthName(n * size, 'short')} – ${monthName(n * size + size - 1, 'short')}`;
  if (view === 'half') return { key, label: span, title: `${span} ${year}` };
  return { key, label: `Q${part}`, title: `Q${part} ${year} (${span})` };
}

export function previousKey(key: string, view: PeriodView): string {
  if (view === 'week') return addDays(key, -7);
  const [year, part] = key.split('-').map(Number);
  if (view === 'year') return String(year - 1);
  const text = (n: number) => (view === 'month' ? pad(n) : String(n));
  return part > 1 ? `${year}-${text(part - 1)}` : `${year - 1}-${text(PARTS[view])}`;
}

export type PeriodPage = { title: string; periods: Period[]; back: string; forward: string | null };

// The periods charted together with `key`: a year's months, quarters or halves, eight weeks, or two years.
// `back` and `forward` are the periods to open when moving to the neighbouring pages.
export function periodPage(key: string, view: PeriodView, thisWeek: string): PeriodPage {
  const now = periodKey(thisWeek, view);
  if (view === 'week') {
    let last = thisWeek;
    while (addDays(last, -7 * WEEKS_SHOWN) >= key) last = addDays(last, -7 * WEEKS_SHOWN);
    const keys = Array.from({ length: WEEKS_SHOWN }, (_, n) => addDays(last, -7 * (WEEKS_SHOWN - 1 - n)));
    return {
      title: `${formatShortDate(keys[0])} – ${formatShortDate(addDays(last, 6))}`,
      periods: keys.map((k) => describePeriod(k, view)),
      back: addDays(keys[0], -7),
      forward: last === thisWeek ? null : addDays(last, 7 * WEEKS_SHOWN),
    };
  }
  if (view === 'year') {
    const keys = [previousKey(now, view), now];
    return { title: keys.join(' – '), periods: keys.map((k) => describePeriod(k, view)), back: previousKey(keys[0], view), forward: null };
  }
  const year = Number(key.slice(0, 4));
  const keyOf = (y: number, n: number) => `${y}-${view === 'month' ? pad(n) : n}`;
  const next = keyOf(year + 1, PARTS[view]);
  return {
    title: String(year),
    periods: Array.from({ length: PARTS[view] }, (_, n) => describePeriod(keyOf(year, n + 1), view)),
    back: keyOf(year - 1, PARTS[view]),
    forward: year >= Number(now.slice(0, 4)) ? null : next > now ? now : next,
  };
}
