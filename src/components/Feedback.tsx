import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../config';
import { Button, Sheet } from './ui';

// Toasts and confirmation dialogs that work the same on web, iPhone and Android.
type Confirm = { title: string; message: string; action: string };
type FeedbackState = { toast: (text: string) => void; confirm: (c: Confirm) => Promise<boolean> };

const FeedbackContext = createContext<FeedbackState | null>(null);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [text, setText] = useState('');
  const [ask, setAsk] = useState<(Confirm & { resolve: (ok: boolean) => void }) | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const toast = useCallback((t: string) => {
    clearTimeout(timer.current);
    setText(t);
    timer.current = setTimeout(() => setText(''), 2600);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  const confirm = useCallback((c: Confirm) => new Promise<boolean>((resolve) => setAsk({ ...c, resolve })), []);
  const answer = (ok: boolean) => {
    ask?.resolve(ok);
    setAsk(null);
  };

  const value = useMemo(() => ({ toast, confirm }), [toast, confirm]);
  return (
    <FeedbackContext.Provider value={value}>
      {children}
      {ask && (
        <Sheet title={ask.title} onClose={() => answer(false)}>
          <Text style={styles.message}>{ask.message}</Text>
          <Button title={ask.action} variant="danger" onPress={() => answer(true)} />
          <View style={{ height: 6 }} />
          <Button title="Cancel" variant="light" onPress={() => answer(false)} />
        </Sheet>
      )}
      {!!text && (
        <View style={styles.wrap} pointerEvents="none">
          <Text style={styles.toast} accessibilityLiveRegion="polite">
            {text}
          </Text>
        </View>
      )}
    </FeedbackContext.Provider>
  );
}

export function useFeedback(): FeedbackState {
  const v = useContext(FeedbackContext);
  if (!v) throw new Error('useFeedback must be used inside FeedbackProvider');
  return v;
}

const styles = StyleSheet.create({
  message: { color: colors.text, fontSize: 14, lineHeight: 20, marginBottom: 16 },
  wrap: { position: 'absolute', left: 16, right: 16, bottom: 146, alignItems: 'center' },
  toast: {
    backgroundColor: '#273c2c',
    color: '#fff',
    fontSize: 13,
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: 10,
    overflow: 'hidden',
  },
});
