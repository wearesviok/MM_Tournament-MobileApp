import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { PressableScale } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { colors, touch } from '@/theme';

/**
 * Hero profile header: navy-outlined avatar · "Hello Guest" + location · Search and
 * Notifications (unread dot: red on light Home, lime on dark). No logo text.
 */
/** Grows the 18 pt area row to a 44 pt touch target. */
const AREA_HIT = { top: 13, bottom: 13, left: 8, right: 8 };

export function ProfileHeader({
  name,
  isGuest,
  area,
  unread,
  onAvatar,
  onLocation,
  onSearch,
  onNotifications,
  onLight,
  place,
  searchLabel,
  avatar,
  avatarLabel,
}: {
  name: string;
  isGuest: boolean;
  area: string;
  unread: number;
  onAvatar: () => void;
  onLocation: () => void;
  onSearch: () => void;
  onNotifications: () => void;
  /** Dark text and icons for light pages (Home on white). */
  onLight?: boolean;
  /** Location text; default "{area}, {city}". */
  place?: string;
  /** Accessible name of the search button (default "Search"). */
  searchLabel?: string;
  /** Replaces the default initial with a 54 pt badge (Squad shows the user's own badge). */
  avatar?: ReactNode;
  /** Accessible name of the avatar button when `avatar` is given. */
  avatarLabel?: string;
}) {
  const { t } = useT();
  return (
    <View style={styles.row}>
      <PressableScale onPress={onAvatar} accessibilityRole="button" accessibilityLabel={avatarLabel ?? (isGuest ? t('home.signInA11y') : t('home.accountA11y'))} hitSlop={4}>
        {/* White circle with a clean 2 pt Deep Navy outline (no lime ring); same 64 pt footprint as before. */}
        <View style={styles.avatarWrap}>
          <View style={styles.avatarRing}>
            <View style={styles.avatar}>
              {avatar ? (
                avatar
              ) : isGuest ? (
                <Ionicons name="person" size={26} color={colors.blue} />
              ) : (
                <Text variant="v2BodyBold" color="blue" maxFontSizeMultiplier={1}>
                  {name.slice(0, 1)}
                </Text>
              )}
            </View>
          </View>
        </View>
      </PressableScale>
      <View style={styles.col}>
        <Text variant="v2Hello" color={onLight ? 'ink' : 'onBlue'} numberOfLines={1} maxFontSizeMultiplier={1.3}>
          <Text variant="v2Hello" color={onLight ? 'blue' : 'lime'}>
            {t('home.hello')}
          </Text>{' '}
          {name}
        </Text>
        <PressableScale onPress={onLocation} accessibilityRole="button" accessibilityLabel={t('home.changeArea', { area: place ?? area })} hitSlop={AREA_HIT} style={styles.loc}>
          <Ionicons name="location-sharp" size={14} color={onLight ? colors.muted : colors.onBlueSoft} />
          <Text variant="v2Body" color={onLight ? 'muted' : 'onBlueSoft'} numberOfLines={1} style={styles.locText} maxFontSizeMultiplier={1.3}>
            {place ?? `${area}, ${t('home.city')}`}
          </Text>
          <Ionicons name="chevron-down" size={14} color={onLight ? colors.blue : colors.lime} />
        </PressableScale>
      </View>
      <RoundButton icon="search" label={searchLabel ?? t('home.search')} onPress={onSearch} onLight={onLight} />
      <RoundButton
        icon="notifications-outline"
        label={unread ? t('home.notificationsUnread', { n: unread }) : t('home.notifications')}
        dot={unread > 0}
        onPress={onNotifications}
        onLight={onLight}
      />
    </View>
  );
}

function RoundButton({ icon, label, dot, onPress, onLight }: { icon: 'search' | 'notifications-outline'; label: string; dot?: boolean; onPress: () => void; onLight?: boolean }) {
  // 44 pt visual circle inside a 44 pt touch target. On the light Home it is a plain Deep Navy
  // circle with a white icon and a faint neutral shadow (no lime ring or glow).
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.hit}>
      <View style={[styles.round, onLight && styles.roundLight]}>
        <Ionicons name={icon} size={20} color={colors.onBlue} />
        {dot && <View style={[styles.dot, onLight && styles.dotLight]} />}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 6 },
  avatarWrap: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, boxShadow: `0px 2px 8px ${colors.shadowSoft}` },
  avatarRing: { borderRadius: 29, borderWidth: 2, borderColor: colors.blue },
  avatar: { width: 54, height: 54, borderRadius: 27, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  col: { flex: 1, minWidth: 0, marginLeft: 10 },
  loc: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2, alignSelf: 'flex-start', maxWidth: '100%' },
  locText: { fontSize: 13, flexShrink: 1 },
  hit: { width: touch.min, height: touch.min, alignItems: 'center', justifyContent: 'center' },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.onBlueFaint, alignItems: 'center', justifyContent: 'center' },
  roundLight: { backgroundColor: colors.blue, boxShadow: `0px 2px 8px ${colors.shadowSoft}` },
  dotLight: { backgroundColor: colors.live },
  dot: { position: 'absolute', top: 9, right: 10, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.lime },
});
