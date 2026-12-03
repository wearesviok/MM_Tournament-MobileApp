import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { PressableScale } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { colors } from '@/theme';

/** Podium with a lime star (white, lime, faded-white blocks). */
function Podium() {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={92} height={92} viewBox="0 0 92 92">
        <Path d="M52 2 L56.7 11.6 L67.3 13.1 L59.6 20.5 L61.4 31 L52 26 L42.6 31 L44.4 20.5 L36.7 13.1 L47.3 11.6 Z" fill={colors.lime} />
        <Rect x="4" y="54" width="26" height="38" rx="4" fill={colors.surface} />
        <Rect x="34" y="40" width="28" height="52" rx="4" fill={colors.lime} />
        <Rect x="66" y="62" width="26" height="30" rx="4" fill={colors.onBlueFaint} />
      </Svg>
    </View>
  );
}

/**
 * "Corporate Sports Events" banner shown at the end of Home: dark card,
 * podium art, three offer highlights and a lime booking button.
 */
export function CorporateBanner({ onBook }: { onBook: () => void }) {
  const { t } = useT();
  const items: { icon: 'calendar-month-outline' | 'trophy-outline' | 'account-group-outline'; label: string }[] = [
    { icon: 'calendar-month-outline', label: t('home.corpDays') },
    { icon: 'trophy-outline', label: t('home.corpTournaments') },
    { icon: 'account-group-outline', label: t('home.corpTeam') },
  ];
  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <View style={styles.copy}>
          <Text variant="liveTitle" color="onBlue" numberOfLines={1} accessibilityRole="header" maxFontSizeMultiplier={1.2}>
            {t('home.corpTitleA')}
          </Text>
          <Text variant="liveTitle" color="lime" numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {t('home.corpTitleB')}
          </Text>
          <Text variant="v2Body" color="onBlueSoft" numberOfLines={2} style={styles.sub} maxFontSizeMultiplier={1.2}>
            {t('home.corpSub')}
          </Text>
        </View>
        <Podium />
      </View>

      <View style={styles.items}>
        {items.map((it) => (
          <View key={it.label} style={styles.item}>
            <MaterialCommunityIcons name={it.icon} size={26} color={colors.lime} />
            <Text variant="v2BodyBold" color="onBlue" align="center" numberOfLines={2} maxFontSizeMultiplier={1.2}>
              {it.label}
            </Text>
          </View>
        ))}
      </View>

      <PressableScale onPress={onBook} accessibilityRole="button" accessibilityLabel={t('home.corpCta')} style={styles.cta}>
        <Text variant="v2Section" color="onLime" numberOfLines={1} style={styles.ctaText} maxFontSizeMultiplier={1.1}>
          {t('home.corpCta')}
        </Text>
        <Ionicons name="arrow-forward" size={18} color={colors.onLime} />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.ink, borderRadius: 24, padding: 20, gap: 18 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  copy: { flex: 1, minWidth: 0 },
  sub: { marginTop: 6 },
  items: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  item: { flex: 1, alignItems: 'center', gap: 6 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', height: 48, borderRadius: 24, backgroundColor: colors.lime, paddingHorizontal: 20 },
  ctaText: { fontSize: 16 },
});
