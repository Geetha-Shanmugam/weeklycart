import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Insights } from '../../components/Insights';
import { Chips, Page, PageHead, Panel } from '../../components/ui';
import { colors } from '../../config';
import { useData } from '../../context/DataProvider';
import { formatDate, formatDay } from '../../lib/dates';
import { weekTrips } from '../../lib/trips';

export default function HistoryScreen() {
  const router = useRouter();
  const { weeks, setDate } = useData();
  const [view, setView] = useState<'insights' | 'lists'>('insights');
  const used = weeks.filter((w) => w.week_items.length > 0);

  return (
    <Page>
      <PageHead title="Shopping history" subtitle="Your weeks, all in one place." />
      {used.length > 0 && (
        <Chips
          options={[
            { value: 'insights', label: 'Insights' },
            { value: 'lists', label: 'Past lists' },
          ]}
          value={view}
          onChange={setView}
        />
      )}
      {used.length > 0 && view === 'insights' && <Insights />}
      {view === 'lists' && used.map((w) => (
        <Pressable
          key={w.id}
          accessibilityRole="button"
          onPress={() => {
            setDate(w.week_start);
            router.navigate('/');
          }}
          style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '700', color: colors.text }}>▦ Week of {formatDate(w.week_start)}</Text>
            <Text style={styles.muted}>
              {w.week_items.length} {w.week_items.length === 1 ? 'item' : 'items'} · {w.week_items.filter((i) => i.done).length}{' '}
              purchased
            </Text>
            {weekTrips(w.week_items).map((t) => (
              <Text key={t.key} style={styles.muted}>
                ✓ {t.store} · Trip {t.number} · {formatDay(t.at)} · {t.items.length} {t.items.length === 1 ? 'item' : 'items'}
              </Text>
            ))}
          </View>
          <Text style={{ fontWeight: '700', color: colors.text }}>→</Text>
        </Pressable>
      ))}
      {!used.length && (
        <Panel>
          <Text style={{ color: colors.text }}>No history yet. Your shopping weeks will appear here.</Text>
        </Panel>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e8ece4',
    borderRadius: 12,
    marginBottom: 9,
  },
  muted: { color: colors.muted, fontSize: 12, marginTop: 5 },
});
