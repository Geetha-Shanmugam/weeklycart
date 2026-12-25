import { Text, View } from 'react-native';
import { Brand, Button, Card, Screen } from '../../components/ui';
import { colors } from '../../config';
import { useAuth } from '../../context/AuthProvider';

// Placeholder home. The weekly list, groceries, history and family screens
// are ported from the prototype in the next step.
export default function Home() {
  const { session, signOut } = useAuth();
  const name = (session?.user.user_metadata?.display_name as string | undefined) ?? session?.user.email;
  return (
    <Screen>
      <View style={{ alignItems: 'center', marginBottom: 22 }}>
        <Brand />
      </View>
      <Card>
        <Text style={{ fontSize: 21, fontWeight: '800', color: colors.text }}>Hi {name} 👋</Text>
        <Text style={{ color: colors.muted, fontSize: 13, marginTop: 8, marginBottom: 18 }}>
          You're signed in. The weekly list comes next.
        </Text>
        <Button title="Sign out" variant="danger" onPress={signOut} />
      </Card>
    </Screen>
  );
}
