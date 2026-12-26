import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../config';
import { useData } from '../context/DataProvider';
import { parseAmount, UNITS } from '../lib/amounts';
import type { WeekItem } from '../lib/types';
import { Button, Chips, Field, Notice, Sheet } from './ui';

export const AMOUNT_ERROR = 'Enter the amount as a number, like 10 or 1.5.';

type AmountFieldsProps = {
  label: string;
  qty: string;
  unit: string;
  onQty: (qty: string) => void;
  onUnit: (unit: string) => void;
  autoFocus?: boolean;
};

export function AmountFields({ label, qty, unit, onQty, onUnit, autoFocus }: AmountFieldsProps) {
  // Keeps a unit this version of the app doesn't offer.
  const units = UNITS.includes(unit) ? UNITS : [...UNITS, unit];
  return (
    <>
      <Field
        label={label}
        value={qty}
        onChangeText={onQty}
        keyboardType="decimal-pad"
        maxLength={9}
        placeholder="e.g. 10"
        autoFocus={autoFocus}
      />
      <Chips wrap options={units.map((u) => ({ value: u, label: u || 'pieces' }))} value={unit} onChange={onUnit} />
    </>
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
  hint: { color: colors.muted, fontSize: 12, marginBottom: 14 },
});
