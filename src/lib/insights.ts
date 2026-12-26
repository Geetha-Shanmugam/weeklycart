import { addDays } from './dates';
import type { Product, Week } from './types';
import { weekTrips } from './trips';

export type Count = { name: string; count: number };
export type WeekCount = { week: string; bought: number; left: number };
export type Insights = {
  weeks: WeekCount[]; // oldest first
  bought: number;
  left: number; // never bought, in weeks that are over
  perWeek: number;
  trips: number;
  items: Count[];
  stores: (Count & { trips: number })[];
  categories: Count[];
};

const MIN_WEEKS = 4;

function count(names: string[]): Count[] {
  // "milk" and "Milk" are the same thing.
  const found = new Map<string, Count>();
  for (const name of names) {
    const key = name.trim().toLowerCase();
    const c = found.get(key);
    if (c) c.count++;
    else found.set(key, { name, count: 1 });
  }
  return [...found.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

// Sums up the last `length` weeks up to and including `thisWeek`. Planned weeks are left out.
export function shoppingInsights(all: Week[], products: Product[], thisWeek: string, length: number): Insights {
  const from = addDays(thisWeek, -7 * (length - 1));
  const weeks = all.filter((w) => w.week_start >= from && w.week_start <= thisWeek && w.week_items.length > 0);
  const first = weeks.reduce((min, w) => (w.week_start < min ? w.week_start : min), thisWeek);

  const perWeek: WeekCount[] = [];
  for (let n = length - 1; n >= 0; n--) {
    const week = addDays(thisWeek, -7 * n);
    // Weeks before the family started are left out, but keep enough of them for a readable chart.
    if (week < first && n >= Math.min(MIN_WEEKS, length)) continue;
    const items = weeks.find((w) => w.week_start === week)?.week_items ?? [];
    const bought = items.filter((i) => i.done).length;
    perWeek.push({ week, bought, left: items.length - bought });
  }

  const done = weeks.flatMap((w) => w.week_items.filter((i) => i.done));
  const trips = weeks.flatMap((w) => weekTrips(w.week_items));
  // An item renamed since then counts under its current name.
  const names = new Map(products.map((p) => [p.id, p.name]));
  const active = perWeek.filter((w) => w.week >= first).length;
  return {
    weeks: perWeek,
    bought: done.length,
    left: perWeek.reduce((sum, w) => sum + (w.week < thisWeek ? w.left : 0), 0),
    perWeek: active ? Math.round(done.length / active) : 0,
    trips: trips.length,
    items: count(done.map((i) => (i.product_id && names.get(i.product_id)) || i.name)),
    stores: count(done.map((i) => i.store_name)).map((s) => ({
      ...s,
      trips: trips.filter((t) => t.store.toLowerCase() === s.name.toLowerCase()).length,
    })),
    categories: count(done.map((i) => i.category)),
  };
}
