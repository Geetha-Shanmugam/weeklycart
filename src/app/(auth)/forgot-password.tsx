import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Brand, Button, Card, Field, LinkText, Notice, Screen } from '../../components/ui';
import { colors } from '../../config';
import { useAuth } from '../../context/AuthProvider';

export default function ForgotPassword() {
  const router = useRouter();
  const { sendPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  async function submit() {
    setError('');
    setInfo('');
    const e = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(e)) return setError('Enter a valid email address.');
    setBusy(true);
    const r = await sendPasswordReset(e);
    setBusy(false);
    if (r.error) setError(r.error);
    if (r.info) setInfo(r.info);
  }

  return (
    <Screen>
      <View style={{ alignItems: 'center', marginBottom: 22 }}>
        <Brand />
      </View>
      <Card>
        <Text style={{ fontSize: 21, fontWeight: '800', color: colors.text }}>Reset your password</Text>
        <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4, marginBottom: 18 }}>
          Enter your email and we'll send you a link to choose a new password.
        </Text>
        <Notice kind="error" text={error} />
        <Notice kind="info" text={info} />
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoComplete="email"
          placeholder="name@example.com"
          onSubmitEditing={submit}
        />
        <Button title="Send reset link" onPress={submit} loading={busy} />
        <View style={{ alignItems: 'center', marginTop: 18 }}>
          <LinkText onPress={() => router.replace('/sign-in')}>Back to sign in</LinkText>
        </View>
      </Card>
    </Screen>
  );
}
