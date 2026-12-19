import { Tabs } from 'expo-router';
import { GuestWall } from '@/components/GuestWall';
import { FloatingDockTabBar } from '@/components/ui/TabBar';
import { guestCanOpenTab } from '@/state/guestPages';
import { colors } from '@/theme';

/** Bottom navigation (floating pill), identical for guests and registered users. My Account (/profile) is a page of its own, outside the tabs. */
export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <FloatingDockTabBar {...props} />}
      screenLayout={({ route, children }) => <GuestWall open={guestCanOpenTab(route.name)}>{children}</GuestWall>}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background } }}
    >
      {/* Dock order: Home → Tournament → Challenge → Highlights, then the MM Passport circle. The Players tab route
          (teams) is kept but has no dock shortcut; Home's Squad card opens /players (Squad), which sits here so
          the dock shows on it too. */}
      <Tabs.Screen name="index" />
      <Tabs.Screen name="tournaments" />
      <Tabs.Screen name="challenges" />
      <Tabs.Screen name="highlights" />
      <Tabs.Screen name="teams" />
      <Tabs.Screen name="players" />
      <Tabs.Screen name="passport" />
    </Tabs>
  );
}
