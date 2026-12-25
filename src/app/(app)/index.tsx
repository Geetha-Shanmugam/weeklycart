import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, LinkText, Page, PageHead, Panel, SmallButton } from '../../components/ui';
import { colors } from '../../config';
import { useData } from '../../context/DataProvider';
import { addDays, formatDate, weekStart, weekTitle } from '../../lib/dates';

export default function WeekScreen() {
  const router = useRouter();
  const { date, setDate, week, stores, copyPreviousWeek, toggleItem, removeItem } = useData();
  const [copying, setCopying] = useState(false);

  const items = [...(week?.week_items ?? [])].sort(
    (a, b) => a.created_at.localeCompare(b.created_at) || a.name.localeCompare(b.name),
  );
  const done = items.filter((i) => i.done).length;
  const storeNames = [...new Set([...stores.map((s) => s.name), ...items.map((i) => i.store_name)])];
  const thisWeek = weekStart();

  async function copy() {
    setCopying(true);
    await copyPreviousWeek();
    setCopying(false);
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

      {storeNames.map((store) => {
        const rows = items.filter((i) => i.store_name === store);
        if (!rows.length) return null;
        return (
          <View key={store} style={{ marginBottom: 18 }}>
            <View style={styles.storeHead}>
              <Text style={styles.storeName}>▣ {store}</Text>
              <Text style={styles.muted}>
                {rows.filter((i) => i.done).length}/{rows.length} purchased
              </Text>
            </View>
            <View style={styles.list}>
              {rows.map((i, n) => (
                <View key={i.id} style={[styles.row, n > 0 && styles.divider]}>
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityLabel={i.name}
                    accessibilityState={{ checked: i.done }}
                    aria-checked={i.done}
                    onPress={() => void toggleItem(i)}
                    style={styles.rowMain}>
                    <View style={[styles.box, i.done && styles.boxOn]}>{i.done && <Text style={styles.tick}>✓</Text>}</View>
                    <Text style={[styles.name, i.done && styles.nameDone]}>{i.name}</Text>
                    <Text style={styles.tag}>{i.category}</Text>
                  </Pressable>
                  <SmallButton title="✕" label={`Remove ${i.name} from this list`} danger onPress={() => void removeItem(i)} />
                </View>
              ))}
            </View>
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
    </Page>
  );
}

const styles = StyleSheet.create({
  muted: { color: colors.muted, fontSize: 12, fontWeight: '400' },
  progress: { height: 6, backgroundColor: '#edf0e9', borderRadius: 8, marginTop: 10, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#72a777' },
  actions: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginBottom: 16 },
  storeHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  storeName: { fontSize: 14, fontWeight: '700', color: colors.text },
  list: { backgroundColor: '#fff', borderRadius: 12, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingRight: 12 },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 13 },
  divider: { borderTopWidth: 1, borderTopColor: '#eff1ec' },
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
  tag: { fontSize: 10, color: '#75836f', backgroundColor: '#f2f5ef', paddingVertical: 5, paddingHorizontal: 8, borderRadius: 20, overflow: 'hidden' },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: colors.text, textAlign: 'center', marginBottom: 6 },
});
