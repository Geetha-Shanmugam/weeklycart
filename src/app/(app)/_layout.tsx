import { useRouter } from 'expo-router';
import { Tabs } from 'expo-router/tabs';
import { useState } from 'react';
import { ActivityIndicator, ColorValue, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../components/Icon';
import { Brand, Button, LinkText, Notice, Sheet } from '../../components/ui';
import { colors } from '../../config';
import { useAuth } from '../../context/AuthProvider';
import { DataProvider, useData } from '../../context/DataProvider';

function AccountMenu({ onClose }: { onClose: () => void }) {
  const { session, signOut } = useAuth();
  const { userId, members } = useData();
  const name = members.find((m) => m.user_id === userId)?.display_name;
  return (
    <Sheet title={name ?? 'Account'} onClose={onClose}>
      <Text style={{ color: colors.muted, fontSize: 13, marginBottom: 16 }}>{session?.user.email}</Text>
      <Button title="Sign out" variant="danger" onPress={() => void signOut()} />
      <View style={{ height: 6 }} />
      <Button title="Cancel" variant="light" onPress={onClose} />
    </Sheet>
  );
}

function Header() {
  const [menu, setMenu] = useState(false);
  const { family, families } = useData();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingTop: insets.top + 12 }]}>
      <View style={styles.barInner}>
        <Brand size={21} />
        {family && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${family.title}, change list`}
            onPress={() => router.navigate('/family')}
            style={{ flexShrink: 1, marginLeft: 'auto' }}>
            <Text style={styles.badge} numberOfLines={1}>
              ◉ {family.title}
              {families.length > 1 ? ' ▾' : ''}
            </Text>
          </Pressable>
        )}
        <Pressable accessibilityRole="button" accessibilityLabel="Account" hitSlop={6} onPress={() => setMenu(true)} style={styles.menu}>
          <Text style={{ color: '#4c6e52', fontSize: 16 }}>☰</Text>
        </Pressable>
        {menu && <AccountMenu onClose={() => setMenu(false)} />}
      </View>
    </View>
  );
}

const icon = (name: IconName) =>
  function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    return (
      <View style={[styles.tabIcon, focused && { backgroundColor: colors.greenSoft }]}>
        <Icon name={name} color={color} size={22} bold={focused} />
      </View>
    );
  };

function AppTabs() {
  const { signOut } = useAuth();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // On wide screens keep the tabs together under the content.
  const tabInset = Math.max(0, (width - 620) / 2);
  const { loading, loadError, refresh, family, notice, dismissNotice } = useData();
  if (loading || !family) {
    return (
      <View style={styles.center}>
        {loading ? (
          <ActivityIndicator color={colors.green} />
        ) : (
          <View style={{ width: '100%', maxWidth: 360 }}>
            <Notice kind="error" text={loadError || 'You are not in a family right now. Ask a family member for an invite link.'} />
            <Button title="Try again" onPress={() => void refresh()} />
            <View style={{ height: 6 }} />
            <Button title="Sign out" variant="light" onPress={() => void signOut()} />
          </View>
        )}
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header />
      {(!!loadError || !!notice) && (
        <View style={styles.banner}>
          <Notice kind="error" text={loadError || notice} />
          {loadError ? (
            <LinkText onPress={() => void refresh()}>Try again</LinkText>
          ) : (
            <LinkText onPress={dismissNotice}>Dismiss</LinkText>
          )}
        </View>
      )}
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.green,
          tabBarInactiveTintColor: '#748076',
          tabBarLabelPosition: 'below-icon',
          tabBarLabelStyle: { fontSize: 11, fontWeight: '600', marginTop: 3 },
          tabBarIconStyle: { width: 48, height: 28 },
          tabBarStyle: { backgroundColor: '#fff', borderTopColor: '#e8ece4', height: 66 + insets.bottom, paddingTop: 6, paddingHorizontal: tabInset },
          sceneStyle: { backgroundColor: colors.bg },
        }}>
        <Tabs.Screen name="index" options={{ title: 'This week', tabBarIcon: icon('list') }} />
        <Tabs.Screen name="groceries" options={{ title: 'Groceries', tabBarIcon: icon('basket') }} />
        <Tabs.Screen name="insights" options={{ title: 'Insights', tabBarIcon: icon('chart') }} />
        <Tabs.Screen name="history" options={{ title: 'History', tabBarIcon: icon('clock') }} />
        <Tabs.Screen name="family" options={{ title: 'Family', tabBarIcon: icon('family') }} />
      </Tabs>
    </View>
  );
}

export default function AppLayout() {
  return (
    <DataProvider>
      <AppTabs />
    </DataProvider>
  );
}

const styles = StyleSheet.create({
  tabIcon: { width: 48, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: colors.bg },
  bar: { backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e7eae2', paddingBottom: 12, paddingHorizontal: 18 },
  barInner: {
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  menu: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#eef3e9',
  },
  badge: {
    flexShrink: 1,
    fontSize: 12,
    color: '#4c6e52',
    backgroundColor: '#eef3e9',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 22,
    overflow: 'hidden',
  },
  banner: { width: '100%', maxWidth: 656, alignSelf: 'center', paddingHorizontal: 18, paddingTop: 12 },
});
