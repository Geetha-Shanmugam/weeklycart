import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../config';
import { useData } from '../context/DataProvider';
import { formatDate, formatShortDate, weekStart } from '../lib/dates';
import { shoppingInsights, type Count, type WeekCount } from '../lib/insights';
import { Chips, Panel } from './ui';

const RANGES = [
  { value: '4', label: '4 weeks' },
  { value: '12', label: '12 weeks' },
  { value: '26', label: '6 months' },
] as const;
const TOP = 5;
const CHART_HEIGHT = 96;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// What the open list's members bought lately, from the lists already loaded.
export function Insights() {
  const { weeks, products } = useData();
  const [range, setRange] = useState<(typeof RANGES)[number]['value']>('4');
  const thisWeek = weekStart();
  const data = shoppingInsights(weeks, products, thisWeek, Number(range));

  return (
    <View>
      <Chips options={[...RANGES]} value={range} onChange={setRange} />
      {data.bought === 0 ? (
        <Panel>
          <Text style={{ color: colors.text }}>Nothing bought in this time. Tick items as you shop and they are counted here.</Text>
        </Panel>
      ) : (
        <>
          <View style={styles.tiles}>
            <Tile label="Items bought" value={data.bought} />
            <Tile label="Average a week" value={data.perWeek} />
            <Tile label="Finished trips" value={data.trips} />
            <Tile label="Left unbought" value={data.left} />
          </View>
          <WeekChart key={range} weeks={data.weeks} thisWeek={thisWeek} />
          <Ranking title="Bought most often" rows={data.items} note={(r) => plural(r.count, 'time')} />
          <Ranking
            title="Stores"
            rows={data.stores}
            note={(r) => plural(r.count, 'item') + (r.trips ? ` · ${plural(r.trips, 'trip')}` : '')}
          />
          <Ranking title="Categories" rows={data.categories} note={(r) => plural(r.count, 'item')} />
        </>
      )}
    </View>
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

function WeekChart({ weeks, thisWeek }: { weeks: WeekCount[]; thisWeek: string }) {
  const [picked, setPicked] = useState(weeks.length - 1);
  const max = Math.max(1, ...weeks.map((w) => w.bought));
  const week = weeks[picked] ?? weeks[weeks.length - 1];
  const describe = (w: WeekCount) =>
    `${w.bought} bought` + (w.left ? `, ${w.left} ${w.week === thisWeek ? 'still to buy' : 'not bought'}` : '');
  return (
    <Panel>
      <Text style={styles.title}>Items bought each week</Text>
      <Text style={styles.muted} accessibilityLiveRegion="polite">
        {week.week === thisWeek ? 'This week' : `Week of ${formatDate(week.week)}`}: {describe(week)}
      </Text>
      <View style={styles.chart}>
        {weeks.map((w, n) => (
          <Pressable
            key={w.week}
            accessibilityRole="button"
            accessibilityLabel={`Week of ${formatDate(w.week)}: ${describe(w)}`}
            accessibilityState={{ selected: n === picked }}
            onPress={() => setPicked(n)}
            onHoverIn={() => setPicked(n)}
            style={styles.slot}>
            <View
              style={[
                styles.column,
                { height: Math.max(w.bought ? 4 : 0, (w.bought / max) * CHART_HEIGHT) },
                n !== picked && styles.unpicked,
              ]}
            />
          </Pressable>
        ))}
      </View>
      <View style={styles.axis}>
        <Text style={styles.muted}>{formatShortDate(weeks[0].week)}</Text>
        <Text style={styles.muted}>{formatShortDate(weeks[weeks.length - 1].week)}</Text>
      </View>
    </Panel>
  );
}

function Ranking<T extends Count>({ title, rows, note }: { title: string; rows: T[]; note: (row: T) => string }) {
  const [all, setAll] = useState(false);
  const max = rows[0]?.count ?? 1;
  return (
    <Panel>
      <Text style={styles.title}>{title}</Text>
      {(all ? rows : rows.slice(0, TOP)).map((r) => (
        <View key={r.name} style={{ marginTop: 10 }}>
          <View style={styles.rankHead}>
            <Text style={styles.name}>{r.name}</Text>
            <Text style={styles.muted}>{note(r)}</Text>
          </View>
          <View style={[styles.bar, { width: `${(r.count / max) * 100}%` }]} />
        </View>
      ))}
      {rows.length > TOP && (
        <Pressable accessibilityRole="button" onPress={() => setAll(!all)} hitSlop={8} style={{ marginTop: 12 }}>
          <Text style={styles.more}>{all ? 'Show less' : `Show all ${rows.length}`}</Text>
        </Pressable>
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 14, fontWeight: '700', color: colors.text },
  muted: { color: colors.muted, fontSize: 12, marginTop: 3 },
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
  chart: {
    flexDirection: 'row',
    height: CHART_HEIGHT,
    marginTop: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  slot: { flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 1 },
  column: {
    width: '100%',
    maxWidth: 24,
    backgroundColor: colors.green,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  unpicked: { opacity: 0.55 },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
  rankHead: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, alignItems: 'baseline' },
  name: { flexShrink: 1, fontSize: 14, color: colors.text },
  bar: { height: 6, backgroundColor: colors.green, borderTopRightRadius: 4, borderBottomRightRadius: 4, marginTop: 5 },
  more: { color: colors.greenDark, fontWeight: '700', fontSize: 12 },
});
