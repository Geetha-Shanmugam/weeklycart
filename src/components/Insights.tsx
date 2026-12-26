import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../config';
import { useData } from '../context/DataProvider';
import { weekStart } from '../lib/dates';
import { boughtPerPeriod, dueAgain, firstWeek, summarize, type Count, type Due } from '../lib/insights';
import { describePeriod, periodKey, periodPage, previousKey, type Period, type PeriodView } from '../lib/periods';
import type { Product } from '../lib/types';
import { Chips, Panel, SmallButton } from './ui';

const VIEWS: { value: PeriodView; label: string }[] = [
  { value: 'week', label: 'Weekly' },
  { value: 'month', label: 'Monthly' },
  { value: 'quarter', label: 'Quarterly' },
  { value: 'half', label: 'Half-yearly' },
  { value: 'year', label: 'Yearly' },
];
const TOP = 5;
const CHART_HEIGHT = 110;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// What the open list's members bought, from the lists already loaded.
export function Insights() {
  const { weeks, products } = useData();
  const thisWeek = weekStart();
  const [view, setView] = useState<PeriodView>('month');
  const [picked, setPicked] = useState<string | null>(null);

  const now = periodKey(thisWeek, view);
  const key = picked ?? now;
  const page = periodPage(key, view, thisWeek);
  const totals = boughtPerPeriod(weeks, thisWeek, view);
  const data = summarize(weeks, products, thisWeek, view, key);
  const hasEarlier = periodKey(firstWeek(weeks, thisWeek), view) <= page.back;

  const before = describePeriod(previousKey(key, view), view);
  const beforeTotal = totals.get(before.key);
  const change = data.bought - (beforeTotal ?? 0);
  let compare = '';
  // A period still under way is not measured against a full one.
  if (beforeTotal !== undefined && key === now) compare = `So far. ${before.title}: ${beforeTotal} in total.`;
  else if (beforeTotal !== undefined)
    compare = change === 0 ? `Same as ${before.title}` : `${Math.abs(change)} ${change > 0 ? 'more' : 'fewer'} than ${before.title}`;

  return (
    <View>
      <BuyAgain due={dueAgain(weeks, products, thisWeek)} thisWeek={thisWeek} />
      <Chips
        wrap
        options={VIEWS}
        value={view}
        onChange={(v) => {
          setView(v);
          setPicked(null);
        }}
      />
      <Panel>
        <View style={styles.pager}>
          <SmallButton title="←" label="Earlier" disabled={!hasEarlier} onPress={() => setPicked(page.back)} />
          <Text style={styles.title}>{page.title}</Text>
          <SmallButton title="→" label="Later" disabled={!page.forward} onPress={() => setPicked(page.forward)} />
        </View>
        <Columns periods={page.periods} totals={totals} selected={key} now={now} onPick={setPicked} />
      </Panel>

      <Text accessibilityRole="header" style={styles.section}>
        {describePeriod(key, view).title}
      </Text>
      {!!compare && <Text style={[styles.muted, { marginTop: -6, marginBottom: 10 }]}>{compare}</Text>}
      {data.bought === 0 && data.unbought.length === 0 ? (
        <Panel>
          <Text style={{ color: colors.text }}>Nothing bought in this time. Tick items as you shop and they are counted here.</Text>
        </Panel>
      ) : (
        <>
          <View style={styles.tiles}>
            <Tile label="Items bought" value={data.bought} />
            {view === 'week' ? (
              <Tile label="Stores" value={data.stores.length} />
            ) : (
              <Tile label="Average a week" value={data.perWeek} />
            )}
            <Tile label="Finished trips" value={data.trips} />
            <Tile label="Left unbought" value={data.left} />
          </View>
          <Ranking
            key={`items ${key}`}
            title="Bought most often"
            rows={data.items}
            note={(r) => plural(r.count, 'time') + (r.amount ? ` · ${r.amount}` : '')}
          />
          <Ranking
            key={`stores ${key}`}
            title="Stores"
            rows={data.stores}
            note={(r) => plural(r.count, 'item') + (r.trips ? ` · ${plural(r.trips, 'trip')}` : '')}
          />
          <Ranking key={`categories ${key}`} title="Categories" rows={data.categories} note={(r) => plural(r.count, 'item')} />
          <Ranking
            key={`unbought ${key}`}
            title="On the list but not bought"
            rows={data.unbought}
            note={(r) => plural(r.count, 'time')}
          />
        </>
      )}
      {view !== 'week' && (
        <Text style={[styles.muted, { textAlign: 'center' }]}>
          Each week counts in the {view === 'year' ? 'year' : 'month'} that has most of its days.
        </Text>
      )}
    </View>
  );
}

// Regular groceries that are probably running out, with a button to put them on this week's list.
function BuyAgain({ due, thisWeek }: { due: Due[]; thisWeek: string }) {
  const { stores, addToWeek } = useData();
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!due.length) return null;

  async function add(products: Product[]) {
    setBusy(true);
    await addToWeek(products, thisWeek);
    setBusy(false);
  }

  return (
    <Panel>
      <View style={styles.pager}>
        <Text style={styles.title}>Time to buy again?</Text>
        {due.length > 1 && (
          <SmallButton title={`Add all ${due.length}`} disabled={busy} onPress={() => void add(due.map((d) => d.product))} />
        )}
      </View>
      {(all ? due : due.slice(0, TOP)).map(({ product, every, since }) => (
        <View key={product.id} style={styles.due}>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{product.name}</Text>
            <Text style={styles.muted}>
              {stores.find((s) => s.id === product.store_id)?.name} · Usually every {every === 1 ? 'week' : `${every} weeks`} · Last
              bought {since === 1 ? 'last week' : `${since} weeks ago`}
            </Text>
          </View>
          <SmallButton title="＋ Add" label={`Add ${product.name} to this week`} disabled={busy} onPress={() => void add([product])} />
        </View>
      ))}
      <ShowAll count={due.length} open={all} onPress={() => setAll(!all)} />
    </Panel>
  );
}

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.tile} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

type ColumnsProps = {
  periods: Period[];
  totals: Map<string, number>;
  selected: string;
  now: string;
  onPick: (key: string) => void;
};

function Columns({ periods, totals, selected, now, onPick }: ColumnsProps) {
  const max = Math.max(1, ...periods.map((p) => totals.get(p.key) ?? 0));
  return (
    <>
      <Text style={styles.muted}>Items bought. Tap a column to see its details.</Text>
      <View style={styles.chart}>
        {periods.map((p) => {
          const bought = totals.get(p.key) ?? 0;
          const on = p.key === selected;
          const future = p.key > now;
          return (
            <Pressable
              key={p.key}
              accessibilityRole="button"
              accessibilityLabel={`${p.title}: ${bought} bought`}
              accessibilityState={{ selected: on, disabled: future }}
              disabled={future}
              onPress={() => onPick(p.key)}
              style={styles.slot}>
              <Text style={styles.cap}>{on && bought > 0 ? bought : ' '}</Text>
              <View style={styles.track}>
                <View
                  style={[styles.column, { height: bought ? Math.max(4, (bought / max) * CHART_HEIGHT) : 0 }, !on && styles.unpicked]}
                />
              </View>
              <Text numberOfLines={1} style={[styles.tick, on && styles.tickOn, future && { opacity: 0.45 }]}>
                {p.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

function Ranking<T extends Count>({ title, rows, note }: { title: string; rows: T[]; note: (row: T) => string }) {
  const [all, setAll] = useState(false);
  if (!rows.length) return null;
  const max = rows[0].count;
  return (
    <Panel>
      <Text style={styles.title}>{title}</Text>
      {(all ? rows : rows.slice(0, TOP)).map((r) => (
        <View key={r.name} style={{ marginTop: 10 }}>
          <View style={styles.rankHead}>
            <Text style={styles.name}>{r.name}</Text>
            <Text style={styles.note}>{note(r)}</Text>
          </View>
          <View style={[styles.bar, { width: `${(r.count / max) * 100}%` }]} />
        </View>
      ))}
      <ShowAll count={rows.length} open={all} onPress={() => setAll(!all)} />
    </Panel>
  );
}

function ShowAll({ count, open, onPress }: { count: number; open: boolean; onPress: () => void }) {
  if (count <= TOP) return null;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} style={{ marginTop: 12 }}>
      <Text style={styles.more}>{open ? 'Show less' : `Show all ${count}`}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { fontSize: 17, fontWeight: '800', color: colors.text, marginTop: 6, marginBottom: 10 },
  title: { fontSize: 14, fontWeight: '700', color: colors.text },
  muted: { color: colors.muted, fontSize: 12, marginTop: 3 },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 6 },
  due: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginBottom: 12 },
  tile: {
    flexGrow: 1,
    flexBasis: '45%',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: '#e8ece4',
    borderRadius: 12,
    padding: 12,
  },
  value: { fontSize: 24, fontWeight: '800', color: colors.text, marginTop: 2 },
  chart: { flexDirection: 'row', marginTop: 8 },
  slot: { flex: 1, alignItems: 'center' },
  cap: { fontSize: 12, fontWeight: '700', color: colors.text, marginBottom: 3 },
  track: {
    width: '100%',
    height: CHART_HEIGHT,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: 1,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  column: {
    width: '100%',
    maxWidth: 24,
    backgroundColor: colors.green,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  unpicked: { opacity: 0.5 },
  tick: { fontSize: 10, color: colors.muted, marginTop: 5 },
  tickOn: { color: colors.text, fontWeight: '700' },
  rankHead: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, alignItems: 'baseline' },
  name: { flexShrink: 1, fontSize: 14, color: colors.text },
  note: { flexShrink: 1, color: colors.muted, fontSize: 12, textAlign: 'right' },
  bar: { height: 6, backgroundColor: colors.green, borderTopRightRadius: 4, borderBottomRightRadius: 4, marginTop: 5 },
  more: { color: colors.greenDark, fontWeight: '700', fontSize: 12 },
});
