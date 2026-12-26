import type { WeekItem } from './types';

export type Trip = { key: string; store: string; number: number; at: string; items: WeekItem[] };

// Groups the finished items of one week into trips, oldest first and numbered per store.
export function weekTrips(items: WeekItem[]): Trip[] {
  const trips = new Map<string, Trip>();
  for (const i of items) {
    if (!i.trip_at) continue;
    // Live updates and normal loads may write the same time differently.
    const key = `${new Date(i.trip_at).getTime()} ${i.store_name}`;
    const trip = trips.get(key);
    if (trip) trip.items.push(i);
    else trips.set(key, { key, store: i.store_name, number: 0, at: i.trip_at, items: [i] });
  }
  const sorted = [...trips.values()].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
  const count = new Map<string, number>();
  return sorted.map((t) => {
    const number = (count.get(t.store) ?? 0) + 1;
    count.set(t.store, number);
    return { ...t, number, items: [...t.items].sort((a, b) => a.name.localeCompare(b.name)) };
  });
}
