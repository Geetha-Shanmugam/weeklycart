import { ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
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
};

export function Button({ title, onPress, loading, disabled, variant = 'primary' }: ButtonProps) {
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={off}
      style={({ pressed }) => [
        styles.btn,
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

const styles = StyleSheet.create({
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
