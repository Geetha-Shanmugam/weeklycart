import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { FeedbackProvider } from '../components/Feedback';
import { colors } from '../config';
import { AuthProvider, useAuth } from '../context/AuthProvider';

function RootStack() {
  const { session, loading, recovery } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.green} />
      </View>
    );
  }

  // A password-recovery link signs the user in temporarily; keep them on the reset screen.
  const signedIn = !!session && !recovery;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Screen name="join" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <FeedbackProvider>
        <RootStack />
      </FeedbackProvider>
    </AuthProvider>
  );
}
