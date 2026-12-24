import { useState } from 'react';
import { Text, View } from 'react-native';
import { Brand, Button, Card, Field, Notice, Screen } from '../../components/ui';
import { colors } from '../../config';
import { useAuth } from '../../context/AuthProvider';

export default function ResetPassword() {
  const { recovery, updatePassword, signOut } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    setError('');
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    if (password !== confirm) return setError('Passwords do not match.');
    setBusy(true);
    const r = await updatePassword(password);
    setBusy(false);
    if (r.error) setError(r.error);
    // On success the guard moves the user into the app automatically.
  }

  return (
    <Screen>
      <View style={{ alignItems: 'center', marginBottom: 22 }}>
        <Brand />
      </View>
      <Card>
        <Text style={{ fontSize: 21, fontWeight: '800', color: colors.text }}>Choose a new password</Text>
        {!recovery ? (
          <Text style={{ color: colors.muted, fontSize: 13, marginTop: 10 }}>
            This reset link is invalid or has expired. Request a new one from the sign-in page.
          </Text>
        ) : (
          <View style={{ marginTop: 16 }}>
            <Notice kind="error" text={error} />
            <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" />
            <Field
              label="Confirm new password"
              value={confirm}
              onChangeText={setConfirm}
              secureTextEntry
              autoComplete="new-password"
              onSubmitEditing={submit}
            />
            <Button title="Save password" onPress={submit} loading={busy} />
            <View style={{ height: 8 }} />
            <Button title="Cancel" variant="light" onPress={signOut} />
          </View>
        )}
      </Card>
    </Screen>
  );
}
