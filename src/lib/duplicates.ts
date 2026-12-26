import type { Product } from './types';

// Ignores capitals, punctuation and extra spaces: "Greek  Yogurt" is "greek yogurt".
const plain = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim() || name.trim().toLowerCase();

// Also ignores a simple plural: "Eggs" is "egg", "Tomatoes" is "tomato", "Berries" is "berry".
const singular = (name: string) =>
  plain(name)
    .split(' ')
    .map((w) => (w.length > 3 && !w.endsWith('ss') ? w.replace(/ies$/, 'y').replace(/(o|x|ch|sh)es$/, '$1').replace(/s$/, '') : w))
    .join(' ');

// `same`: this item is already saved for this store. `similar`: it is probably the same thing,
// but someone may want both, such as milk from two stores.
export function findDuplicate(
  name: string,
  storeId: string,
  products: Product[],
): { kind: 'same' | 'similar'; product: Product } | null {
  const same = products.find((p) => p.store_id === storeId && plain(p.name) === plain(name));
  if (same) return { kind: 'same', product: same };
  const alike = products.filter((p) => singular(p.name) === singular(name));
  const similar = alike.find((p) => p.store_id === storeId) ?? alike[0];
  return similar ? { kind: 'similar', product: similar } : null;
}
