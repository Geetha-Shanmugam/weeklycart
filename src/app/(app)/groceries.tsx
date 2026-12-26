import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { AMOUNT_ERROR, AmountFields } from '../../components/Amount';
import { ArrangeAisles } from '../../components/ArrangeAisles';
import { useFeedback } from '../../components/Feedback';
import { Button, Chips, Field, Notice, Page, PageHead, Panel, Sheet, SmallButton } from '../../components/ui';
import { colors } from '../../config';
import { useData } from '../../context/DataProvider';
import { formatAmount, parseAmount } from '../../lib/amounts';
import { allCategories } from '../../lib/categories';
import { findDuplicate } from '../../lib/duplicates';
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
  const [editing, setEditing] = useState<Product | null>(null);
  const [arranging, setArranging] = useState(false);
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

  const closeForm = () => {
    setAdding(false);
    setEditing(null);
  };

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
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
                  <SmallButton title="↑↓ Arrange" label={`Arrange ${store.name}`} onPress={() => setArranging(true)} />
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
                  <Pressable
                    style={{ flex: 1 }}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${p.name}`}
                    onPress={() => setEditing(p)}>
                    <Text style={{ fontSize: 15, color: colors.text }}>{p.name}</Text>
                    <Text style={styles.muted}>
                      {[stores.find((s) => s.id === p.store_id)?.name, p.category, formatAmount(p)].filter(Boolean).join(' · ')} ·{' '}
                      <Text style={{ color: colors.green }}>Edit</Text>
                    </Text>
                  </Pressable>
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
      {(adding || editing) && (
        <ItemForm
          product={editing ?? undefined}
          initialStore={store?.id}
          onClose={closeForm}
          onSaved={() => {
            closeForm();
            toast('Grocery item saved');
          }}
        />
      )}
      {arranging && store && <ArrangeAisles store={store} onClose={() => setArranging(false)} />}
    </Page>
  );
}

const NEW_STORE = 'new';

const NEW_CATEGORY = 'new category';

type ItemFormProps = { product?: Product; initialStore?: string; onClose: () => void; onSaved: () => void };

// Adds a grocery item, or edits `product`.
function ItemForm({ product, initialStore, onClose, onSaved }: ItemFormProps) {
  const { stores, products, categories, addProduct, updateProduct, addStore, addCategory } = useData();
  const all = allCategories(categories);
  const [name, setName] = useState(product?.name ?? '');
  const [storeId, setStoreId] = useState(product?.store_id ?? initialStore ?? stores[0]?.id ?? NEW_STORE);
  const [newStore, setNewStore] = useState('');
  const [category, setCategory] = useState(product?.category ?? all[0]);
  const [newCategory, setNewCategory] = useState('');
  const [qty, setQty] = useState(product?.qty ? String(product.qty) : '');
  const [unit, setUnit] = useState(product?.unit ?? '');
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    setError('');
    const n = name.trim();
    if (!n) return setError('Enter an item name.');
    if (storeId === NEW_STORE && !newStore.trim()) return setError('Enter a store name.');
    if (storeId === NEW_STORE && stores.some((s) => s.name.toLowerCase() === newStore.trim().toLowerCase()))
      return setError('This store already exists. Pick it from the list.');
    const wanted = newCategory.trim();
    if (category === NEW_CATEGORY && !wanted) return setError('Enter a category name.');
    if (category === NEW_CATEGORY && all.some((c) => c.toLowerCase() === wanted.toLowerCase()))
      return setError('This category already exists. Pick it from the list.');
    const amount = parseAmount(qty, unit);
    if (!amount) return setError(AMOUNT_ERROR);
    // Changing only the category or amount of an existing item needs no check.
    if (!product || product.name !== n || product.store_id !== storeId) {
      const found = findDuplicate(n, storeId, products.filter((p) => p.id !== product?.id));
      const where = stores.find((x) => x.id === found?.product.store_id)?.name ?? 'another store';
      if (found?.kind === 'same') return setError(`${found.product.name} is already saved for ${where}.`);
      const question = found ? `You already have ${found.product.name} in ${where}. Save this one too?` : '';
      if (question && question !== warning) return setWarning(question);
    }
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
    let cat = category;
    if (cat === NEW_CATEGORY) {
      const created = await addCategory(wanted);
      if (!created) {
        setBusy(false);
        return setError('Could not save. Please try again.');
      }
      cat = created.name;
      setCategory(cat);
    }
    const ok = product ? await updateProduct(product, n, id, cat, amount) : await addProduct(n, id, cat, amount);
    setBusy(false);
    if (ok) onSaved();
    else setError('Could not save. Please try again.');
  }

  return (
    <Sheet title={product ? `Edit ${product.name}` : 'Add a grocery item'} onClose={onClose}>
      <Notice kind="error" text={error} />
      <Field label="Item name" value={name} onChangeText={(t) => {
          setName(t);
          setWarning('');
        }} autoCapitalize="sentences" placeholder="e.g. Bananas" autoFocus={!product} />
      <Text style={styles.label}>Store</Text>
      <Chips
        wrap
        options={[...stores.map((s) => ({ value: s.id, label: s.name })), { value: NEW_STORE, label: '＋ New store' }]}
        value={storeId}
        onChange={(id) => {
          setStoreId(id);
          setWarning('');
        }}
      />
      {storeId === NEW_STORE && (
        <Field label="New store name" value={newStore} onChangeText={setNewStore} autoCapitalize="words" placeholder="e.g. Walmart" />
      )}
      <Text style={styles.label}>Category</Text>
      <Chips
        wrap
        options={[...all.map((c) => ({ value: c, label: c })), { value: NEW_CATEGORY, label: '＋ New category' }]}
        value={category}
        onChange={setCategory}
      />
      {category === NEW_CATEGORY && (
        <Field
          label="New category name"
          value={newCategory}
          onChangeText={setNewCategory}
          autoCapitalize="sentences"
          maxLength={40}
          placeholder="e.g. Snacks"
        />
      )}
      <AmountFields label="Usual amount (optional)" qty={qty} unit={unit} onQty={setQty} onUnit={setUnit} />
      <Notice kind="info" text={error ? '' : warning} />
      <Button title={warning ? 'Save anyway' : 'Save'} onPress={() => void save()} loading={busy} />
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
