import { formatAmount } from './amounts';
import { addDays, weeksBetween } from './dates';
import { periodKey, type PeriodView } from './periods';
import { weekTrips } from './trips';
import type { Product, Week, WeekItem } from './types';

export type Count = { name: string; count: number };
export type ItemCount = Count & { amount: string };
export type Summary = {
  bought: number;
  left: number; // never bought, in weeks that are over
  perWeek: number;
  trips: number;
  items: ItemCount[];
  unbought: Count[];
  stores: (Count & { trips: number })[];
  categories: Count[];
};
export type Due = { product: Product; every: number; since: number };

const MIN_PURCHASES = 3;

// "milk" and "Milk" are the same thing.
const same = (name: string) => name.trim().toLowerCase();

function group(items: WeekItem[], nameOf: (i: WeekItem) => string): (Count & { items: WeekItem[] })[] {
  const found = new Map<string, Count & { items: WeekItem[] }>();
  for (const i of items) {
    const name = nameOf(i);
    const g = found.get(same(name));
    if (g) {
      g.count++;
      g.items.push(i);
    } else found.set(same(name), { name, count: 1, items: [i] });
  }
  return [...found.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

// Adds up amounts per unit, such as "8 L" or "5 pieces + 2 packs".
function totalAmount(items: WeekItem[]): string {
  const totals = new Map<string, number>();
  for (const i of items) if (i.qty !== null) totals.set(i.unit, (totals.get(i.unit) ?? 0) + i.qty);
  return [...totals].map(([unit, qty]) => formatAmount({ qty: Math.round(qty * 1000) / 1000, unit })).join(' + ');
}

// Weeks with something on them, without planned ones.
const shopped = (weeks: Week[], thisWeek: string) =>
  weeks.filter((w) => w.week_start <= thisWeek && w.week_items.length > 0);

export function firstWeek(weeks: Week[], thisWeek: string): string {
  return shopped(weeks, thisWeek).reduce((min, w) => (w.week_start < min ? w.week_start : min), thisWeek);
}

export function boughtPerPeriod(weeks: Week[], thisWeek: string, view: PeriodView): Map<string, number> {
  const totals = new Map<string, number>();
  for (const w of shopped(weeks, thisWeek)) {
    const key = periodKey(w.week_start, view);
    totals.set(key, (totals.get(key) ?? 0) + w.week_items.filter((i) => i.done).length);
  }
  return totals;
}

export function summarize(all: Week[], products: Product[], thisWeek: string, view: PeriodView, key: string): Summary {
  const weeks = shopped(all, thisWeek).filter((w) => periodKey(w.week_start, view) === key);
  const done = weeks.flatMap((w) => w.week_items.filter((i) => i.done));
  const left = weeks.filter((w) => w.week_start < thisWeek).flatMap((w) => w.week_items.filter((i) => !i.done));
  const trips = weeks.flatMap((w) => weekTrips(w.week_items));

  // Weeks without shopping count towards the average, but not those before the family started.
  let length = 0;
  for (let w = firstWeek(all, thisWeek); w <= thisWeek; w = addDays(w, 7)) if (periodKey(w, view) === key) length++;

  // An item renamed since then counts under its current name.
  const names = new Map(products.map((p) => [p.id, p.name]));
  const nameOf = (i: WeekItem) => (i.product_id && names.get(i.product_id)) || i.name;
  const plain = ({ name, count }: Count): Count => ({ name, count });
  return {
    bought: done.length,
    left: left.length,
    perWeek: length ? Math.round((done.length / length) * 10) / 10 : 0,
    trips: trips.length,
    items: group(done, nameOf).map((g) => ({ ...plain(g), amount: totalAmount(g.items) })),
    unbought: group(left, nameOf).map(plain),
    stores: group(done, (i) => i.store_name).map((g) => ({
      ...plain(g),
      trips: trips.filter((t) => same(t.store) === same(g.name)).length,
    })),
    categories: group(done, (i) => i.category).map(plain),
  };
}

// Saved groceries that are usually bought again by now and are not on this week's list.
export function dueAgain(all: Week[], products: Product[], thisWeek: string): Due[] {
  const bought = new Map<string, string[]>();
  const listed = new Set<string>();
  for (const w of shopped(all, thisWeek)) {
    for (const i of w.week_items) {
      if (!i.product_id) continue;
      if (w.week_start === thisWeek) listed.add(i.product_id);
      else if (i.done) bought.set(i.product_id, [...(bought.get(i.product_id) ?? []), w.week_start]);
    }
  }
  const due: Due[] = [];
  for (const product of products) {
    const weeks = [...new Set(bought.get(product.id))].sort();
    if (listed.has(product.id) || weeks.length < MIN_PURCHASES) continue;
    const gaps = weeks.slice(1).map((w, n) => weeksBetween(weeks[n], w)).sort((a, b) => a - b);
    const every = gaps[Math.floor(gaps.length / 2)];
    const since = weeksBetween(weeks[weeks.length - 1], thisWeek);
    // Long past its usual time, the family has probably stopped buying it.
    if (since >= every && since <= every * 3) due.push({ product, every, since });
  }
  return due.sort((a, b) => b.since / b.every - a.since / a.every || a.product.name.localeCompare(b.product.name));
}
