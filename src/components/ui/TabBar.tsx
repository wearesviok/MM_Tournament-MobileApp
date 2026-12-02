import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import type { ComponentProps } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { useT, type TKey } from '@/i18n';
import { colors, radius, spacing } from '@/theme';
import { Text } from './Text';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Route name → label + icons. Same five tabs for guests and signed-in users. */
export const TABS: Record<string, { label: TKey; icon: IconName; iconActive: IconName }> = {
  index: { label: 'tabs.home', icon: 'home-outline', iconActive: 'home' },
  tournaments: { label: 'tabs.tournaments', icon: 'trophy-outline', iconActive: 'trophy' },
  highlights: { label: 'tabs.highlights', icon: 'play-circle-outline', iconActive: 'play-circle' },
  teams: { label: 'tabs.teams', icon: 'people-outline', iconActive: 'people' },
  passport: { label: 'tabs.passport', icon: 'id-card-outline', iconActive: 'id-card' },
};

export const TAB_BAR_HEIGHT = 64;
const SIDE_MARGIN = 16;
const BOTTOM_GAP = 8;

/**
 * Space a tab screen must leave at the bottom of its scroll content so the
 * floating bar never hides anything: bar + gap + safe-area inset + breathing room.
 */
export function useTabBarSpace(): number {
  const { bottom } = useSafeAreaInsets();
  return TAB_BAR_HEIGHT + BOTTOM_GAP + Math.max(bottom, BOTTOM_GAP) + spacing.lg;
}

/**
 * Floating navy pill navigation (16 pt side margins, above the bottom safe
 * area). Equal-width tabs, icon + label always. Active = lime, inactive = white.
 * Tab screens stay mounted, so each keeps its own scroll position.
 */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { t } = useT();
  // Narrow phones (< 380 pt): slightly smaller labels so "Tournaments" fits on
  // every platform (web ignores adjustsFontSizeToFit).
  const compact = width < 380;
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(bottom, BOTTOM_GAP) + BOTTOM_GAP }]}>
      <View style={styles.pill} accessibilityRole="tablist">
        {state.routes.map((route, index) => {
          const cfg = TABS[route.name];
          if (!cfg) return null;
          const focused = state.index === index;
          const label = t(cfg.label);
          const onPress = () => {
            if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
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
              <Ionicons name={focused ? cfg.iconActive : cfg.icon} size={22} color={focused ? colors.lime : colors.onNavy} />
              <Text
                variant="tab"
                color={focused ? 'lime' : 'onNavy'}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                style={compact && styles.compactLabel}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: SIDE_MARGIN, right: SIDE_MARGIN },
  pill: {
    flexDirection: 'row',
    height: TAB_BAR_HEIGHT,
    borderRadius: radius.pill,
    backgroundColor: colors.navy,
    paddingHorizontal: spacing.xs,
    boxShadow: '0px 8px 24px rgba(7,27,73,0.28)',
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  compactLabel: { fontSize: 10, letterSpacing: 0 },
});
