// How much to buy. No qty means no amount was given; an empty unit means pieces.
export type Amount = { qty: number | null; unit: string };

export const NO_AMOUNT: Amount = { qty: null, unit: '' };
export const UNITS = ['', 'g', 'kg', 'lb', 'ml', 'L', 'pack', 'bunch', 'dozen'];
const PLURALS: Record<string, string> = { '': 'pieces', pack: 'packs', bunch: 'bunches' };
const MAX = 99999;

// "10 pieces", "10 g", "2 packs", or nothing.
export function formatAmount({ qty, unit }: Amount): string {
  if (qty === null) return '';
  return `${qty} ${qty > 1 ? (PLURALS[unit] ?? unit) : unit || 'piece'}`;
}

// The unit someone typed after the number, as in "2 packs".
function typedUnit(text: string): string | undefined {
  const t = text.toLowerCase();
  if (t === 'piece') return '';
  return UNITS.find((u) => u.toLowerCase() === t || PLURALS[u] === t);
}

// Reads what someone typed. A typed unit wins over the picked one. Returns null when it is not an amount.
export function parseAmount(text: string, unit: string): Amount | null {
  const t = text.trim().replace(',', '.');
  if (!t) return NO_AMOUNT;
  const [, number, word] = /^(\d+\.?\d*|\.\d+)\s*([a-z]*)$/i.exec(t) ?? [];
  const chosen = word ? typedUnit(word) : unit;
  if (!number || chosen === undefined) return null;
  const qty = Math.round(Number(number) * 1000) / 1000;
  return qty > 0 && qty <= MAX ? { qty, unit: chosen } : null;
}

export const sameAmount = (a: Amount, b: Amount) => a.qty === b.qty && a.unit === b.unit;
