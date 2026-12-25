import { CATEGORIES } from '../config';

export const OTHER = 'Other';

// Every category a family can use: the defaults, then its own, with "Other" last.
export function allCategories(custom: { name: string }[]): string[] {
  return [...CATEGORIES.filter((c) => c !== OTHER), ...custom.map((c) => c.name), OTHER];
}

// Puts `names` in a store's saved order. Names never arranged there follow in the usual order.
export function sortCategories(names: Iterable<string>, saved: string[], all: string[]): string[] {
  const rank = (name: string) => {
    const s = saved.indexOf(name);
    if (s >= 0) return s;
    const a = all.indexOf(name);
    return saved.length + (a >= 0 ? a : all.length);
  };
  return [...new Set(names)].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}
