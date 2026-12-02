import { Tabs } from 'expo-router';
import { TabBar } from '@/components/ui/TabBar';
import { colors } from '@/theme';

/** Bottom navigation, identical for guests and registered users. */
export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background } }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="tournaments" />
      <Tabs.Screen name="explore" />
      <Tabs.Screen name="passport" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
