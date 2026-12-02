import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { useT, type TKey } from '@/i18n';
import { colors, radius, spacing, touch } from '@/theme';
import { Text } from './Text';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Route name → label key + icons. Same five tabs for guests and registered users. */
export const TABS: Record<string, { label: TKey; icon: IconName; iconActive: IconName }> = {
  index: { label: 'tabs.home', icon: 'home-outline', iconActive: 'home' },
  tournaments: { label: 'tabs.tournaments', icon: 'trophy-outline', iconActive: 'trophy' },
  explore: { label: 'tabs.explore', icon: 'compass-outline', iconActive: 'compass' },
  passport: { label: 'tabs.passport', icon: 'id-card-outline', iconActive: 'id-card' },
  profile: { label: 'tabs.profile', icon: 'person-circle-outline', iconActive: 'person-circle' },
};

/** Navy bottom navigation. Active tab = lime icon, label and indicator. */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { t } = useT();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, spacing.sm) }]} accessibilityRole="tablist">
      {state.routes.map((route, index) => {
        const cfg = TABS[route.name];
        if (!cfg) return null;
        const focused = state.index === index;
        const label = t(cfg.label);
        const onPress = () => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigateToTab(route.key);
        };
        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
            style={styles.item}
          >
            <View style={[styles.indicator, focused && styles.indicatorOn]} />
            <Ionicons name={focused ? cfg.iconActive : cfg.icon} size={24} color={focused ? colors.lime : colors.onNavyMuted} />
            <Text variant="tab" color={focused ? 'lime' : 'onNavyMuted'} numberOfLines={1}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.navy,
    paddingTop: 2,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    boxShadow: '0px -4px 20px rgba(7,27,73,0.18)',
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: touch.min + 12, gap: 2, paddingTop: 6 },
  indicator: { position: 'absolute', top: 0, width: 28, height: 3, borderRadius: 2, backgroundColor: 'transparent' },
  indicatorOn: { backgroundColor: colors.lime },
});
