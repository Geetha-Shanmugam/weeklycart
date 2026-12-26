import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AmountSheet } from '../../components/Amount';
import { ArrangeAisles } from '../../components/ArrangeAisles';
import { Button, LinkText, Page, PageHead, Panel, SmallButton } from '../../components/ui';
import { colors } from '../../config';
import { useData } from '../../context/DataProvider';
import { formatAmount } from '../../lib/amounts';
import { allCategories, sortCategories } from '../../lib/categories';
import { addDays, formatDate, formatDay, weekStart, weekTitle } from '../../lib/dates';
import { weekTrips, type Trip } from '../../lib/trips';
import type { WeekItem } from '../../lib/types';

export default function WeekScreen() {
  const router = useRouter();
  const { date, setDate, week, stores, categories, copyPreviousWeek, toggleItem, removeItem, finishTrip, reopenTrip } =
    useData();
  const [copying, setCopying] = useState(false);
  const [arranging, setArranging] = useState<string | null>(null);
  const [sizing, setSizing] = useState<WeekItem | null>(null);
  const [finishing, setFinishing] = useState(false);
  const arrangingStore = stores.find((s) => s.id === arranging);
  const all = allCategories(categories);

  const items = [...(week?.week_items ?? [])].sort(
    (a, b) => a.created_at.localeCompare(b.created_at) || a.name.localeCompare(b.name),
  );
  const done = items.filter((i) => i.done).length;
  const storeNames = [...new Set([...stores.map((s) => s.name), ...items.map((i) => i.store_name)])];
  const thisWeek = weekStart();
  const trips = weekTrips(items);

  async function copy() {
    setCopying(true);
    await copyPreviousWeek();
    setCopying(false);
  }

  async function finish(ticked: typeof items) {
    setFinishing(true);
    await finishTrip(ticked);
    setFinishing(false);
  }

  return (
    <Page>
      <PageHead
        title={weekTitle(date)}
        subtitle={`Week of ${formatDate(date)}`}
        action={<SmallButton title="Copy last week" onPress={() => void copy()} disabled={copying} />}
      />
      <Panel>
        <Text style={{ color: colors.text, fontWeight: '700' }}>
          {done} of {items.length} <Text style={styles.muted}>items purchased</Text>
        </Text>
        <View style={styles.progress}>
          <View style={[styles.progressFill, { width: `${items.length ? (done / items.length) * 100 : 0}%` }]} />
        </View>
      </Panel>
      <View style={styles.actions}>
        <SmallButton title="＋ Add groceries" onPress={() => router.navigate('/groceries')} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <SmallButton title="←" label="Previous week" onPress={() => setDate(addDays(date, -7))} />
          <SmallButton title={date === thisWeek ? 'Plan next week →' : '→'} label="Next week" onPress={() => setDate(addDays(date, 7))} />
        </View>
      </View>
      {date !== thisWeek && (
        <View style={{ marginBottom: 14 }}>
          <LinkText onPress={() => setDate(thisWeek)}>Back to this week</LinkText>
        </View>
      )}

      {storeNames.map((name) => {
        const storeItems = items.filter((i) => i.store_name === name);
        if (!storeItems.length) return null;
        const rows = storeItems.filter((i) => !i.trip_at);
        const ticked = rows.filter((i) => i.done);
        const storeTrips = trips.filter((t) => t.store === name);
        // The store itself is missing when it was deleted after this list was made.
        const store = stores.find((s) => s.name === name);
        const groups = sortCategories(rows.map((i) => i.category), store?.category_order ?? [], all);
        return (
          <View key={name} style={{ marginBottom: 18 }}>
            <View style={styles.storeHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.storeName}>▣ {name}</Text>
                <Text style={styles.muted}>
                  {rows.length ? `${ticked.length}/${rows.length} purchased` : 'Nothing left to buy'}
                </Text>
              </View>
              {store && <SmallButton title="↑↓ Arrange" label={`Arrange ${name}`} onPress={() => setArranging(store.id)} />}
            </View>
            {rows.length > 0 && (
              <View style={styles.list}>
                {groups.map((category) => (
                  <View key={category}>
                    <Text accessibilityRole="header" style={styles.category}>
                      {category}
                    </Text>
                    {rows
                      .filter((i) => i.category === category)
                      .map((i) => (
                        <View key={i.id} style={styles.row}>
                          <Pressable
                            accessibilityRole="checkbox"
                            accessibilityLabel={i.name}
                            accessibilityState={{ checked: i.done }}
                            aria-checked={i.done}
                            onPress={() => void toggleItem(i)}
                            style={styles.rowMain}>
                            <View style={[styles.box, i.done && styles.boxOn]}>
                              {i.done && <Text style={styles.tick}>✓</Text>}
                            </View>
                            <Text style={[styles.name, i.done && styles.nameDone]}>{i.name}</Text>
                          </Pressable>
                          <AmountButton item={i} onPress={() => setSizing(i)} />
                          <SmallButton title="✕" label={`Remove ${i.name} from this list`} danger onPress={() => void removeItem(i)} />
                        </View>
                      ))}
                  </View>
                ))}
              </View>
            )}
            {date === thisWeek && ticked.length > 0 && (
              <View style={styles.finish}>
                <Text style={[styles.muted, { flex: 1 }]}>
                  Done shopping here? Bought items move to Trip {storeTrips.length + 1}.
                </Text>
                <SmallButton
                  title="Finish trip"
                  label={`Finish trip to ${name}`}
                  disabled={finishing}
                  onPress={() => void finish(ticked)}
                />
              </View>
            )}
            {storeTrips.map((t) => (
              <TripRow key={t.key} trip={t} onReopen={date === thisWeek ? () => void reopenTrip(t) : undefined} />
            ))}
          </View>
        );
      })}

      {!items.length && (
        <Panel style={{ padding: 28 }}>
          <Text style={styles.emptyTitle}>Your list is waiting</Text>
          <Text style={[styles.muted, { textAlign: 'center', marginBottom: 14 }]}>Select groceries from your saved items.</Text>
          <Button title="Browse groceries" onPress={() => router.navigate('/groceries')} />
        </Panel>
      )}
      {sizing && <AmountSheet item={sizing} onClose={() => setSizing(null)} />}
      {arrangingStore && <ArrangeAisles store={arrangingStore} onClose={() => setArranging(null)} />}
    </Page>
  );
}

function AmountButton({ item, onPress }: { item: WeekItem; onPress: () => void }) {
  const amount = formatAmount(item);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={amount ? `Amount of ${item.name}: ${amount}` : `Set the amount of ${item.name}`}
      onPress={onPress}
      hitSlop={8}
      style={styles.amount}>
      <Text style={amount ? styles.amountText : styles.muted}>{amount || '＋ Amount'}</Text>
    </Pressable>
  );
}

function TripRow({ trip, onReopen }: { trip: Trip; onReopen?: () => void }) {
  const [open, setOpen] = useState(false);
  const count = `${trip.items.length} ${trip.items.length === 1 ? 'item' : 'items'}`;
  return (
    <View style={styles.trip}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${trip.store} trip ${trip.number}, ${count}`}
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
        onPress={() => setOpen(!open)}
        style={styles.tripHead}>
        <Text style={styles.tripTitle}>
          ✓ Trip {trip.number} · {formatDay(trip.at)}
        </Text>
        <Text style={styles.muted}>
          {count} {open ? '▴' : '▾'}
        </Text>
      </Pressable>
      {open && (
        <View style={styles.tripBody}>
          {trip.items.map((i) => (
            <Text key={i.id} style={styles.tripItem}>
              {[i.name, formatAmount(i)].filter(Boolean).join('  ')}
            </Text>
          ))}
          {onReopen && (
            <View style={{ alignSelf: 'flex-start', marginTop: 8 }}>
              <SmallButton title="Reopen trip" label={`Reopen ${trip.store} trip ${trip.number}`} onPress={onReopen} />
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  amount: { paddingVertical: 8, paddingHorizontal: 10 },
  amountText: { fontSize: 14, fontWeight: '700', color: colors.text },
  finish: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8, paddingHorizontal: 4 },
  trip: { backgroundColor: '#e9efe6', borderRadius: 12, marginTop: 8 },
  tripHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 13 },
  tripTitle: { fontSize: 13, fontWeight: '700', color: colors.text },
  tripBody: { paddingHorizontal: 13, paddingBottom: 13 },
  tripItem: { fontSize: 14, color: colors.text, paddingVertical: 4 },
  muted: { color: colors.muted, fontSize: 12, fontWeight: '400' },
  progress: { height: 6, backgroundColor: '#edf0e9', borderRadius: 8, marginTop: 10, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#72a777' },
  actions: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginBottom: 16 },
  storeHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  storeName: { fontSize: 14, fontWeight: '700', color: colors.text },
  list: { backgroundColor: '#fff', borderRadius: 12, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingRight: 12, borderTopWidth: 1, borderTopColor: '#eff1ec' },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 13 },
  box: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#b9c5b8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: colors.green, borderColor: colors.green },
  tick: { color: '#fff', fontWeight: '800', fontSize: 13 },
  name: { flex: 1, fontSize: 15, color: colors.text },
  nameDone: { textDecorationLine: 'line-through', color: '#9aa49a' },
  category: {
    fontSize: 11,
    fontWeight: '700',
    color: '#5f7a62',
    backgroundColor: '#f2f5ef',
    paddingVertical: 6,
    paddingHorizontal: 13,
  },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: colors.text, textAlign: 'center', marginBottom: 6 },
});
