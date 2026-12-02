import { Tabs } from 'expo-router';
import { TabBar } from '@/components/ui/TabBar';
import { colors } from '@/theme';

/** Bottom navigation (floating pill), identical for guests and registered users. Profile lives inside Passport. */
export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background } }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="tournaments" />
      <Tabs.Screen name="highlights" />
      <Tabs.Screen name="teams" />
      <Tabs.Screen name="passport" />
    </Tabs>
  );
}
