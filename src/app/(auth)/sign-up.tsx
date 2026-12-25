import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Brand, Button, Card, Field, LinkText, Notice, Screen } from '../../components/ui';
import { colors, DEFAULT_FAMILY_NAME } from '../../config';
import { useAuth } from '../../context/AuthProvider';
import { readPendingInvite } from '../../lib/invites';

export default function SignUp() {
  const router = useRouter();
  const { signUp, signInWithGoogle } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [family, setFamily] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [invited, setInvited] = useState(false);

  useEffect(() => {
    void readPendingInvite().then((t) => setInvited(!!t));
  }, []);
  const [info, setInfo] = useState('');

  async function submit() {
    setError('');
    setInfo('');
    const e = email.trim().toLowerCase();
    if (!name.trim()) return setError('Enter your name.');
    if (!/^\S+@\S+\.\S+$/.test(e)) return setError('Enter a valid email address.');
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    if (password !== confirm) return setError('Passwords do not match.');
    setBusy(true);
    const r = await signUp(name.trim(), e, password, family.trim());
    setBusy(false);
    if (r.error) setError(r.error);
    if (r.info) setInfo(r.info);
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
      </View>
      <Card>
        <Text style={{ fontSize: 21, fontWeight: '800', color: colors.text }}>Create your account</Text>
        <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4, marginBottom: 18 }}>
          Set up your family's shopping space in a minute.
        </Text>
        <Notice
          kind="info"
          text={invited ? "You've been invited to a family. Use the email address the invitation was sent to." : ''}
        />
        <Notice kind="error" text={error} />
        <Notice kind="info" text={info} />
        <Field label="Your name" value={name} onChangeText={setName} autoCapitalize="words" autoComplete="name" />
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoComplete="email"
          placeholder="name@example.com"
        />
        <Field
          label="Family name (optional)"
          value={family}
          onChangeText={setFamily}
          autoCapitalize="words"
          placeholder={DEFAULT_FAMILY_NAME}
        />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="new-password"
          placeholder="At least 8 characters"
        />
        <Field
          label="Confirm password"
          value={confirm}
          onChangeText={setConfirm}
          secureTextEntry
          autoComplete="new-password"
          placeholder="Re-enter password"
          onSubmitEditing={submit}
        />
        <Button title="Create account" onPress={submit} loading={busy} />
        <View style={{ height: 10 }} />
        <Button title="Sign up with Google" variant="outline" onPress={google} disabled={busy} />
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 18 }}>
          <Text style={{ color: colors.muted, fontSize: 13 }}>Already have an account?</Text>
          <LinkText onPress={() => router.replace('/sign-in')}>Sign in</LinkText>
        </View>
      </Card>
    </Screen>
  );
}
