import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../config';
import { useData } from '../context/DataProvider';
import { formatAmount, parseAmount, UNITS, type Amount } from '../lib/amounts';
import type { WeekItem } from '../lib/types';
import { Button, Chips, Field, Notice, Sheet } from './ui';

export const AMOUNT_ERROR = 'Enter the amount as a number, like 10 or 1.5, and pick a unit.';

type AmountFieldsProps = {
  label: string;
  qty: string;
  unit: string;
  onQty: (qty: string) => void;
  onUnit: (unit: string) => void;
  autoFocus?: boolean;
};

export function AmountFields({ label, qty, unit, onQty, onUnit, autoFocus }: AmountFieldsProps) {
  const amount = parseAmount(qty, unit);
  // Keeps a unit this version of the app doesn't offer.
  const units = UNITS.includes(unit) ? UNITS : [...UNITS, unit];
  return (
    <>
      <Field
        label={label}
        value={qty}
        onChangeText={onQty}
        keyboardType="decimal-pad"
        maxLength={16}
        placeholder="e.g. 10"
        autoFocus={autoFocus}
      />
      <Text style={styles.label}>Unit</Text>
      <Chips
        wrap
        options={units.map((u) => ({ value: u, label: u || 'pieces' }))}
        value={amount?.qty ? amount.unit : unit}
        onChange={(u) => {
          onUnit(u);
          // Drops a unit typed after the number, so the picked one counts.
          onQty(qty.replace(/\s*[a-z]+\s*$/i, ''));
        }}
      />
      {!!amount?.qty && (
        <Text style={styles.preview} accessibilityLiveRegion="polite">
          Your list will show: <Text style={{ fontWeight: '700' }}>{formatAmount(amount)}</Text>
        </Text>
      )}
    </>
  );
}

export function AmountBadge({ amount }: { amount: Amount }) {
  const text = formatAmount(amount);
  if (!text) return null;
  return (
    <View style={styles.badge}>
      <Text style={styles.badgeText}>{text}</Text>
    </View>
  );
}

// The amount on a weekly list. Tapping it changes it.
export function AmountButton({ item, onPress }: { item: WeekItem; onPress: () => void }) {
  const amount = formatAmount(item);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={amount ? `Amount of ${item.name}: ${amount}` : `Set the amount of ${item.name}`}
      onPress={onPress}
      hitSlop={8}
      style={{ paddingVertical: 8, paddingHorizontal: 8 }}>
      {amount ? <AmountBadge amount={item} /> : <Text style={styles.add}>＋ Amount</Text>}
    </Pressable>
  );
}

// Changes how much of an item to buy on one list.
export function AmountSheet({ item, onClose }: { item: WeekItem; onClose: () => void }) {
  const { setAmount } = useData();
  const [qty, setQty] = useState(item.qty === null ? '' : String(item.qty));
  const [unit, setUnit] = useState(item.unit);
  const [error, setError] = useState('');

  function save() {
    const amount = parseAmount(qty, unit);
    if (!amount) return setError(AMOUNT_ERROR);
    void setAmount(item, amount);
    onClose();
  }

  return (
    <Sheet title={item.name} onClose={onClose}>
      <Notice kind="error" text={error} />
      <AmountFields label="How much?" qty={qty} unit={unit} onQty={setQty} onUnit={setUnit} autoFocus />
      <Text style={styles.hint}>This changes only this list. Set a usual amount in Groceries.</Text>
      <Button title="Save amount" onPress={save} />
      <View style={{ height: 6 }} />
      <Button title="Cancel" variant="light" onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 12, fontWeight: '700', color: '#617363', marginBottom: 6 },
  preview: { fontSize: 14, color: colors.text, marginBottom: 14 },
  badge: { backgroundColor: colors.greenSoft, borderRadius: 8, paddingVertical: 5, paddingHorizontal: 9 },
  badgeText: { fontSize: 15, fontWeight: '700', color: colors.text },
  add: { color: colors.muted, fontSize: 12 },
  hint: { color: colors.muted, fontSize: 12, marginBottom: 14 },
});
