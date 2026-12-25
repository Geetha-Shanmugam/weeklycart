import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../config';
import { useData } from '../context/DataProvider';
import { allCategories, sortCategories } from '../lib/categories';
import type { Store } from '../lib/types';
import { useFeedback } from './Feedback';
import { Button, Notice, Sheet, SmallButton } from './ui';

// Lets the family put a store's categories in the order they walk past them.
export function ArrangeAisles({ store, onClose }: { store: Store; onClose: () => void }) {
  const { categories, products, weeks, date, saveCategoryOrder } = useData();
  const { toast } = useFeedback();
  const [order, setOrder] = useState(() => {
    const used = [
      ...products.filter((p) => p.store_id === store.id).map((p) => p.category),
      ...(weeks.find((w) => w.week_start === date)?.week_items ?? [])
        .filter((i) => i.store_name === store.name)
        .map((i) => i.category),
    ];
    return sortCategories(used, store.category_order, allCategories(categories));
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const move = (from: number, to: number) =>
    setOrder((prev) => {
      const next = [...prev];
      [next[from], next[to]] = [next[to], next[from]];
      return next;
    });

  async function save() {
    setError('');
    setBusy(true);
    // Keep the place of categories that were arranged earlier but have no items now.
    const ok = await saveCategoryOrder(store, [...order, ...store.category_order.filter((c) => !order.includes(c))]);
    setBusy(false);
    if (!ok) return setError('Could not save. Please try again.');
    toast('Order saved');
    onClose();
  }

  return (
    <Sheet title={`Arrange ${store.name}`} onClose={onClose}>
      <Text style={styles.help}>Put categories in the order you walk through this store. Your family sees the same order every week.</Text>
      <Notice kind="error" text={error} />
      <View style={{ marginBottom: 14 }}>
        {order.map((name, n) => (
          <View key={name} style={styles.row}>
            <Text style={styles.number}>{n + 1}</Text>
            <Text style={styles.name}>{name}</Text>
            <SmallButton title="↑" label={`Move ${name} up`} disabled={n === 0} onPress={() => move(n, n - 1)} />
            <SmallButton
              title="↓"
              label={`Move ${name} down`}
              disabled={n === order.length - 1}
              onPress={() => move(n, n + 1)}
            />
          </View>
        ))}
        {!order.length && <Text style={styles.help}>This store has no items yet.</Text>}
      </View>
      <Button title="Save order" onPress={() => void save()} loading={busy} disabled={!order.length} />
      <View style={{ height: 6 }} />
      <Button title="Cancel" variant="light" onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  help: { color: colors.muted, fontSize: 13, lineHeight: 18, marginBottom: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#edf0e9',
  },
  number: { width: 20, color: colors.muted, fontSize: 13 },
  name: { flex: 1, fontSize: 15, color: colors.text },
});
