import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useFeedback } from '../../components/Feedback';
import { Button, Chips, Field, Notice, Page, PageHead, Panel, Sheet, SmallButton } from '../../components/ui';
import { CATEGORIES, colors } from '../../config';
import { useData } from '../../context/DataProvider';
import { formatDate, weekStart } from '../../lib/dates';
import type { Product } from '../../lib/types';

export default function GroceriesScreen() {
  const router = useRouter();
  const { confirm, toast } = useFeedback();
  const { stores, products, date, addToWeek, deleteProduct, addStarterGroceries } = useData();
  const [search, setSearch] = useState('');
  const [storeFilter, setStoreFilter] = useState('all');
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);

  // A store or product may be deleted by someone else while it is filtered or selected.
  const store = stores.find((s) => s.id === storeFilter);
  const storeProducts = store ? products.filter((p) => p.store_id === store.id) : [];
  const visible = (store ? storeProducts : products).filter((p) =>
    p.name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const chosen = products.filter((p) => selected.has(p.id));

  const setMany = (ids: string[], on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
      return next;
    });

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    await fn();
    setBusy(false);
  }

  async function addSelected() {
    if (await addToWeek(chosen)) {
      setSelected(new Set());
      router.navigate('/');
    }
  }

  async function remove(p: Product) {
    const ok = await confirm({
      title: `Delete ${p.name}?`,
      message: 'It will disappear from your groceries and from current and planned lists. Past shopping history is kept.',
      action: 'Delete',
    });
    if (ok) await deleteProduct(p);
  }

  return (
    <Page
      footer={
        chosen.length > 0 && (
          <View style={styles.between}>
            <Text style={{ fontWeight: '700', color: colors.text }}>{chosen.length} selected</Text>
            <Button
              title={date === weekStart() ? 'Add to this week' : `Add to ${formatDate(date)}`}
              loading={busy}
              onPress={() => void run(addSelected)}
              compact
            />
          </View>
        )
      }>
      <PageHead
        title="My groceries"
        subtitle="Your saved essentials, ready to pick."
        action={<SmallButton title="＋ Add item" onPress={() => setAdding(true)} />}
      />
      {products.length === 0 ? (
        <Panel style={{ padding: 24 }}>
          <Text style={styles.emptyTitle}>No groceries yet</Text>
          <Text style={[styles.muted, { textAlign: 'center', marginBottom: 14 }]}>
            Add your own items, or start with a sample set and change it.
          </Text>
          <Button title="Add my first item" onPress={() => setAdding(true)} disabled={busy} />
          <View style={{ height: 6 }} />
          <Button title="Use starter groceries" variant="light" loading={busy} onPress={() => void run(addStarterGroceries)} />
        </Panel>
      ) : (
        <>
          <TextInput
            style={styles.search}
            placeholder="Search groceries…"
            accessibilityLabel="Search groceries"
            placeholderTextColor="#a4aea5"
            value={search}
            onChangeText={setSearch}
          />
          <Chips
            options={[{ value: 'all', label: 'All stores' }, ...stores.map((s) => ({ value: s.id, label: s.name }))]}
            value={store ? store.id : 'all'}
            onChange={setStoreFilter}
          />
          {store && (
            <Panel>
              <View style={styles.between}>
                <View style={{ flexShrink: 1 }}>
                  <Text style={{ fontWeight: '700', color: colors.text }}>{store.name}</Text>
                  <Text style={styles.muted}>{storeProducts.length} saved {storeProducts.length === 1 ? 'product' : 'products'}</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 7 }}>
                  <SmallButton title="Select all" onPress={() => setMany(storeProducts.map((p) => p.id), true)} />
                  <SmallButton title="Deselect all" onPress={() => setMany(storeProducts.map((p) => p.id), false)} />
                </View>
              </View>
            </Panel>
          )}
          <View style={styles.list}>
            {visible.map((p, n) => {
              const on = selected.has(p.id);
              return (
                <View key={p.id} style={[styles.row, n > 0 && styles.divider]}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, color: colors.text }}>{p.name}</Text>
                    <Text style={styles.muted}>
                      {stores.find((s) => s.id === p.store_id)?.name} · {p.category}
                    </Text>
                  </View>
                  <SmallButton
                    title={on ? '✓' : '＋'}
                    label={on ? `Deselect ${p.name}` : `Select ${p.name}`}
                    onPress={() => setMany([p.id], !on)}
                  />
                  <SmallButton title="✕" label={`Delete ${p.name}`} danger onPress={() => void remove(p)} />
                </View>
              );
            })}
            {!visible.length && <Text style={[styles.muted, { padding: 14 }]}>No products found.</Text>}
          </View>
        </>
      )}
      {adding && (
        <AddItem
          initialStore={store?.id}
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false);
            toast('Grocery item saved');
          }}
        />
      )}
    </Page>
  );
}

const NEW_STORE = 'new';

function AddItem({ initialStore, onClose, onSaved }: { initialStore?: string; onClose: () => void; onSaved: () => void }) {
  const { stores, products, addProduct, addStore } = useData();
  const [name, setName] = useState('');
  const [storeId, setStoreId] = useState(initialStore ?? stores[0]?.id ?? NEW_STORE);
  const [newStore, setNewStore] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    setError('');
    const n = name.trim();
    if (!n) return setError('Enter an item name.');
    if (storeId === NEW_STORE && !newStore.trim()) return setError('Enter a store name.');
    if (storeId === NEW_STORE && stores.some((s) => s.name.toLowerCase() === newStore.trim().toLowerCase()))
      return setError('This store already exists. Pick it from the list.');
    if (products.some((p) => p.store_id === storeId && p.name.toLowerCase() === n.toLowerCase()))
      return setError('That item is already saved for this store.');
    setBusy(true);
    let id = storeId;
    if (id === NEW_STORE) {
      const created = await addStore(newStore);
      if (!created) {
        setBusy(false);
        return setError('Could not save. Please try again.');
      }
      id = created.id;
      setStoreId(id); // a retry must not create the store twice
    }
    const ok = await addProduct(n, id, category);
    setBusy(false);
    if (ok) onSaved();
    else setError('Could not save. Please try again.');
  }

  return (
    <Sheet title="Add a grocery item" onClose={onClose}>
      <Notice kind="error" text={error} />
      <Field label="Item name" value={name} onChangeText={setName} autoCapitalize="sentences" placeholder="e.g. Bananas" autoFocus />
      <Text style={styles.label}>Store</Text>
      <Chips
        wrap
        options={[...stores.map((s) => ({ value: s.id, label: s.name })), { value: NEW_STORE, label: '＋ New store' }]}
        value={storeId}
        onChange={setStoreId}
      />
      {storeId === NEW_STORE && (
        <Field label="New store name" value={newStore} onChangeText={setNewStore} autoCapitalize="words" placeholder="e.g. Walmart" />
      )}
      <Text style={styles.label}>Category</Text>
      <Chips wrap options={CATEGORIES.map((c) => ({ value: c, label: c }))} value={category} onChange={setCategory} />
      <Button title="Save" onPress={() => void save()} loading={busy} />
      <View style={{ height: 6 }} />
      <Button title="Cancel" variant="light" onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  muted: { color: colors.muted, fontSize: 12, marginTop: 3 },
  label: { fontSize: 12, fontWeight: '700', color: '#617363', marginBottom: 6 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  search: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 12,
    fontSize: 16,
    color: colors.text,
    backgroundColor: '#fff',
    marginBottom: 12,
  },
  list: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#e7ebe3', borderRadius: 12, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  divider: { borderTopWidth: 1, borderTopColor: '#eff1ec' },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: colors.text, textAlign: 'center', marginBottom: 4 },
});
