import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useT, type TKey } from '@/i18n';
import { ac } from '@/theme';

export const ACCOUNT_DOCK_SPACE = 72 + 18 + 22;
const ICONS = {
  home: 'M5 12H3l9-9 9 9h-2M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7M9 21v-6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v6',
  trophy: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3',
  play: 'M7 4v16l13-8z',
  me: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 21v-1a7 7 0 0 1 14 0v1',
} as const;

const TABS: { label: TKey; href: Href; icon: keyof typeof ICONS | 'swords' }[] = [
  { label: 'tabs.home', href: '/(tabs)', icon: 'home' },
  { label: 'tabs.tournaments', href: '/(tabs)/tournaments', icon: 'trophy' },
  { label: 'tabs.challenge', href: '/(tabs)/challenges', icon: 'swords' },
  { label: 'tabs.highlights', href: '/(tabs)/highlights', icon: 'play' },
];

function Glyph({ icon, color }: { icon: keyof typeof ICONS | 'swords'; color: string }) {
  // Challenge keeps the app's crossed-swords glyph, as in the main bottom bar.
  if (icon === 'swords') return <MaterialCommunityIcons name="sword-cross" size={24} color={color} />;
  return (
    <Svg width={25} height={25} viewBox="0 0 24 24" fill="none">
      <Path d={ICONS[icon]} stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Navy bottom bar on My Account only: Home, Tournaments, Challenge, Highlights, My Account (lime circle). */
export function AccountDock() {
  const { t } = useT();
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={[st.dock, { bottom: Math.max(bottom + 8, 18) }]} accessibilityRole="tablist" accessibilityLabel={t('account.dock.label')}>
      {TABS.map((tab) => (
        <Pressable key={tab.label} onPress={() => router.navigate(tab.href)} accessibilityRole="tab" aria-selected={false} accessibilityLabel={t(tab.label)} style={st.btn}>
          <Glyph icon={tab.icon} color={ac.dockIcon} />
        </Pressable>
      ))}
      <View style={[st.btn, st.me]} accessible accessibilityRole="tab" aria-selected={true} accessibilityLabel={t('account.dock.myAccount')}>
        <Glyph icon="me" color={ac.navy} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  dock: {
    position: 'absolute',
    left: 14,
    right: 14,
    height: 72,
    borderRadius: 36,
    backgroundColor: ac.navy,
    boxShadow: ac.dock,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
  },
  btn: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  me: { backgroundColor: ac.lime },
});
