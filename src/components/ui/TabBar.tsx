import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import type { ComponentProps } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { useT, type TKey } from '@/i18n';
import { colors, spacing } from '@/theme';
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

export const TAB_BAR_HEIGHT = 70;
const SIDE_MARGIN = 12;
const BOTTOM_GAP = 8;

/**
 * Space a tab screen must leave at the bottom of its scroll content so the
 * floating bar never hides anything: bar + its 8 pt offset + safe-area inset + 24.
 */
export function useTabBarSpace(): number {
  const { bottom } = useSafeAreaInsets();
  return TAB_BAR_HEIGHT + BOTTOM_GAP + bottom + spacing.xxl;
}

/**
 * Floating navy pill navigation: 70 pt, radius 35, 12 pt side margins, sits
 * 8 pt above the bottom safe area, 1 pt lime border at 40%. Equal-width tabs,
 * 22 pt outline icon + 10 pt bold label. Active = lime; inactive = white.
 * Tab screens stay mounted, so each keeps its own scroll position.
 */
export function FloatingTabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { t } = useT();
  // Very narrow phones (< 360 pt): slightly smaller labels so "Tournaments"
  // fits on every platform (web ignores adjustsFontSizeToFit).
  const compact = width < 360;
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: bottom + BOTTOM_GAP }]}>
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
              {/* Outline icons throughout; the active Home icon is 28 pt. */}
              <Ionicons name={cfg.icon} size={focused && route.name === 'index' ? 28 : 22} color={focused ? colors.lime : colors.onNavy} />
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
    borderRadius: 35,
    backgroundColor: colors.navy,
    borderWidth: 1,
    borderColor: 'rgba(215,255,0,0.4)',
    paddingHorizontal: spacing.xs,
    boxShadow: '0px 6px 16px rgba(8,27,69,0.2)',
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  compactLabel: { fontSize: 9 },
});
