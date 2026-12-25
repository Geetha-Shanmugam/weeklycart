import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { colors } from '../config';
import { useAuth } from '../context/AuthProvider';
import { savePendingInvite } from '../lib/invites';

// Target of invite links. Remembers the invite, then continues to the app or, for
// someone signed out, to sign-up (most invited people are new; it links to sign-in). DataProvider accepts it as soon as the person is signed in.
export default function Join() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  const router = useRouter();
  const { session } = useAuth();
  const next = session ? '/' : '/sign-up';

  useEffect(() => {
    (async () => {
      if (typeof token === 'string' && token) await savePendingInvite(token);
      router.replace(next);
    })();
  }, [token, router, next]);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
      <ActivityIndicator color={colors.green} />
    </View>
  );
}
