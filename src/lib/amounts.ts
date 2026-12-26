// How much to buy. No qty means no amount was given; an empty unit means pieces.
export type Amount = { qty: number | null; unit: string };

export const NO_AMOUNT: Amount = { qty: null, unit: '' };
export const UNITS = ['', 'g', 'kg', 'lb', 'ml', 'L', 'pack', 'bunch', 'dozen'];
const PLURALS: Record<string, string> = { pack: 'packs', bunch: 'bunches' };
const MAX = 99999;

// "× 10", "10 g", "2 packs", or nothing.
export function formatAmount({ qty, unit }: Amount): string {
  if (qty === null) return '';
  if (!unit) return `× ${qty}`;
  return `${qty} ${qty > 1 ? (PLURALS[unit] ?? unit) : unit}`;
}

// Reads what someone typed. Returns null when it is not a usable number.
export function parseAmount(text: string, unit: string): Amount | null {
  const t = text.trim().replace(',', '.');
  if (!t) return NO_AMOUNT;
  if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  const qty = Math.round(Number(t) * 1000) / 1000;
  return qty > 0 && qty <= MAX ? { qty, unit } : null;
}

export const sameAmount = (a: Amount, b: Amount) => a.qty === b.qty && a.unit === b.unit;
