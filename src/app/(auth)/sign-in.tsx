import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Brand, Button, Card, Field, LinkText, Notice, Screen } from '../../components/ui';
import { APP_TAGLINE, colors } from '../../config';
import { useAuth } from '../../context/AuthProvider';
import { readPendingInvite } from '../../lib/invites';

export default function SignIn() {
  const router = useRouter();
  const { signIn, signInWithGoogle } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [invited, setInvited] = useState(false);

  useEffect(() => {
    void readPendingInvite().then((t) => setInvited(!!t));
  }, []);

  async function submit() {
    setError('');
    const e = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(e)) return setError('Enter a valid email address.');
    if (!password) return setError('Enter your password.');
    setBusy(true);
    const r = await signIn(e, password);
    setBusy(false);
    if (r.error) setError(r.error);
  }

  async function google() {
    setError('');
    setBusy(true);
    const r = await signInWithGoogle();
    setBusy(false);
    if (r.error) setError(r.error);
  }

  return (
    <Screen>
      <View style={{ alignItems: 'center', marginBottom: 22 }}>
        <Brand />
        <Text style={{ color: colors.muted, fontSize: 12, marginTop: 6 }}>{APP_TAGLINE}</Text>
      </View>
      <Card>
        <Text style={{ fontSize: 21, fontWeight: '800', color: colors.text }}>Welcome back</Text>
        <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4, marginBottom: 18 }}>
          Sign in to see your family's shopping list.
        </Text>
        <Notice
          kind="info"
          text={invited ? "You've been invited to a family. Use the email address the invitation was sent to." : ''}
        />
        <Notice kind="error" text={error} />
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoComplete="email"
          placeholder="name@example.com"
        />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
          placeholder="Your password"
          onSubmitEditing={submit}
        />
        <View style={{ alignItems: 'flex-end', marginBottom: 12, marginTop: -6 }}>
          <LinkText onPress={() => router.push('/forgot-password')}>Forgot password?</LinkText>
        </View>
        <Button title="Sign in" onPress={submit} loading={busy} />
        <View style={{ height: 10 }} />
        <Button title="Continue with Google" variant="outline" onPress={google} disabled={busy} />
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 18 }}>
          <Text style={{ color: colors.muted, fontSize: 13 }}>New here?</Text>
          <LinkText onPress={() => router.push('/sign-up')}>Create an account</LinkText>
        </View>
      </Card>
    </Screen>
  );
}
