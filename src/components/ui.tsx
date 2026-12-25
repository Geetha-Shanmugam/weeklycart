import { ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { APP_NAME, colors } from '../config';

export function Screen({ children }: { children: ReactNode }) {
  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.screenContent}
        keyboardShouldPersistTaps="handled">
        <View style={styles.column}>{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Card({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor="#a4aea5"
        style={styles.input}
        autoCapitalize="none"
        {...props}
      />
    </View>
  );
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'light' | 'outline' | 'danger';
  compact?: boolean;
};

export function Button({ title, onPress, loading, disabled, variant = 'primary', compact }: ButtonProps) {
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={off}
      style={({ pressed }) => [
        styles.btn,
        compact && { marginTop: 0, paddingHorizontal: 18 },
        variant === 'light' && styles.btnLight,
        variant === 'outline' && styles.btnOutline,
        variant === 'danger' && styles.btnDanger,
        off && { opacity: 0.6 },
        pressed && { opacity: 0.85 },
      ]}>
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? '#fff' : colors.green} />
      ) : (
        <Text
          style={[
            styles.btnText,
            variant === 'light' && { color: colors.greenDark },
            variant === 'outline' && { color: colors.text },
            variant === 'danger' && { color: colors.danger },
          ]}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}

export function LinkText({ children, onPress }: { children: ReactNode; onPress: () => void }) {
  return (
    <Text accessibilityRole="link" onPress={onPress} style={styles.link}>
      {children}
    </Text>
  );
}

export function Notice({ kind, text }: { kind: 'error' | 'info'; text: string }) {
  if (!text) return null;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.notice, kind === 'error' ? styles.noticeError : styles.noticeInfo]}>
      <Text style={{ color: kind === 'error' ? colors.danger : colors.greenDark, fontSize: 13 }}>
        {text}
      </Text>
    </View>
  );
}

export function Brand({ size = 28 }: { size?: number }) {
  return (
    <Text style={{ fontSize: size, fontWeight: '800', color: colors.text, letterSpacing: -1 }}>
      {APP_NAME}
    </Text>
  );
}

// A signed-in tab page: content from the top, in a readable column.
export function Page({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <View style={styles.flex}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.pageContent} keyboardShouldPersistTaps="handled">
        <View style={styles.pageColumn}>{children}</View>
      </ScrollView>
      {footer && (
        <View style={styles.footer}>
          <View style={styles.pageColumn}>{footer}</View>
        </View>
      )}
    </View>
  );
}

export function PageHead({ title, subtitle, action }: { title: string; subtitle: string; action?: ReactNode }) {
  return (
    <View style={styles.pageHead}>
      <View style={{ flex: 1 }}>
        <Text accessibilityRole="header" style={styles.h2}>
          {title}
        </Text>
        <Text style={styles.muted}>{subtitle}</Text>
      </View>
      {action}
    </View>
  );
}

export function Panel({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.panel, style]}>{children}</View>;
}

// Bottom sheet used for forms and confirmations.
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <ScrollView style={styles.sheet} contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
          <Text accessibilityRole="header" style={[styles.h2, { fontSize: 18, marginBottom: 14 }]}>
            {title}
          </Text>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Chips<T extends string>({
  options,
  value,
  onChange,
  wrap,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  wrap?: boolean;
}) {
  const chips = options.map((o) => (
    <Pressable
      key={o.value}
      accessibilityRole="button"
      accessibilityState={{ selected: o.value === value }}
      onPress={() => onChange(o.value)}
      style={[styles.chip, o.value === value && styles.chipOn]}>
      <Text style={[styles.chipText, o.value === value && { color: colors.greenDark, fontWeight: '700' }]}>{o.label}</Text>
    </Pressable>
  ));
  if (wrap) return <View style={[styles.chips, { flexWrap: 'wrap' }]}>{chips}</View>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={styles.chips}>
      {chips}
    </ScrollView>
  );
}

export function SmallButton({
  title,
  label,
  onPress,
  danger,
  disabled,
}: {
  title: string;
  label?: string;
  onPress: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      style={({ pressed }) => [styles.small, danger && styles.btnDanger, (pressed || disabled) && { opacity: 0.6 }]}>
      <Text style={{ color: danger ? colors.danger : colors.greenDark, fontWeight: '700', fontSize: 12 }}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pageContent: { padding: 18, paddingBottom: 32 },
  pageColumn: { width: '100%', maxWidth: 620, alignSelf: 'center' },
  pageHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8, marginBottom: 14 },
  h2: { fontSize: 21, fontWeight: '800', color: colors.text },
  muted: { color: colors.muted, fontSize: 12, marginTop: 4 },
  panel: {
    backgroundColor: colors.card,
    borderColor: '#e8ece4',
    borderWidth: 1,
    borderRadius: 14,
    padding: 15,
    marginBottom: 12,
  },
  footer: { padding: 12, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: '#e8ece4' },
  backdrop: { flex: 1, backgroundColor: '#1c2a2080', justifyContent: 'flex-end', alignItems: 'center', padding: 12 },
  sheet: { width: '100%', maxWidth: 440, maxHeight: '88%', flexGrow: 0, backgroundColor: '#fff', borderRadius: 18 },
  chips: { flexDirection: 'row', gap: 7, marginBottom: 12 },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 22,
    backgroundColor: '#fff',
    paddingVertical: 8,
    paddingHorizontal: 13,
  },
  chipOn: { backgroundColor: '#e5f0e1', borderColor: '#cfe2c8' },
  chipText: { fontSize: 12, color: '#66776a' },
  small: { backgroundColor: colors.greenSoft, borderRadius: 9, paddingVertical: 9, paddingHorizontal: 12, alignItems: 'center' },
  flex: { flex: 1, backgroundColor: colors.bg },
  screen: { flex: 1, backgroundColor: colors.bg },
  screenContent: { flexGrow: 1, padding: 20, justifyContent: 'center' },
  column: { width: '100%', maxWidth: 440, alignSelf: 'center' },
  card: {
    backgroundColor: colors.card,
    borderColor: '#e8ece4',
    borderWidth: 1,
    borderRadius: 16,
    padding: 22,
  },
  field: { marginBottom: 14 },
  label: { fontSize: 12, fontWeight: '700', color: '#617363', marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#e4e9e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
    backgroundColor: '#fff',
  },
  btn: {
    backgroundColor: colors.green,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4,
  },
  btnLight: { backgroundColor: colors.greenSoft },
  btnOutline: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#dfe5db' },
  btnDanger: { backgroundColor: colors.dangerSoft },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  link: { color: colors.green, fontWeight: '700', fontSize: 13 },
  notice: { borderRadius: 10, padding: 12, marginBottom: 14 },
  noticeError: { backgroundColor: colors.dangerSoft },
  noticeInfo: { backgroundColor: colors.greenSoft },
});
