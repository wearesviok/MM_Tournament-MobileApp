import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { PressableScale } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { colors, touch } from '@/theme';

/**
 * Hero profile header: navy-outlined avatar · "Hello Guest" + location · Search and
 * Notifications (unread dot: red on light Home, lime on dark). No logo text.
 * With `title` (module pages such as Tournaments) the greeting becomes a bold
 * title + optional tagline above the location row.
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
  title,
  tagline,
  place,
  dotColor,
  searchLabel,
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
  /** Replaces "Hello {name}" with a module title (e.g. "Tournaments"). */
  title?: string;
  /** Small line under the title, e.g. "Discover • Compete • Win". */
  tagline?: string;
  /** Location text; default "{area}, {city}". */
  place?: string;
  /** Unread dot colour override (default red on light, lime on dark). */
  dotColor?: string;
  /** Accessible name of the search button (default "Search"). */
  searchLabel?: string;
}) {
  const { t } = useT();
  // Narrow phones (< 360 pt) with a module title: smaller avatar and type so
  // "Tournaments" and its tagline fit on one line each.
  const { width } = useWindowDimensions();
  const compact = !!title && width < 360;
  return (
    <View style={styles.row}>
      <PressableScale onPress={onAvatar} accessibilityRole="button" accessibilityLabel={isGuest ? t('home.signInA11y') : t('home.accountA11y')} hitSlop={4}>
        {/* White circle with a clean 2 pt Deep Navy outline (no lime ring); same 64 pt footprint as before. */}
        <View style={[styles.avatarWrap, compact && styles.avatarWrapSm]}>
          <View style={styles.avatarRing}>
            <View style={[styles.avatar, compact && styles.avatarSm]}>
              {isGuest ? (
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
      <View style={[styles.col, compact && styles.colSm]}>
        {title ? (
          <>
            <Text variant="v2Hello" color={onLight ? 'blue' : 'onBlue'} numberOfLines={1} maxFontSizeMultiplier={1.3} accessibilityRole="header" style={compact && styles.titleSm}>
              {title}
            </Text>
            {!!tagline && (
              <Text variant="v2Meta" color={onLight ? 'muted' : 'onBlueSoft'} numberOfLines={1} maxFontSizeMultiplier={1.3} style={[styles.tagline, compact && styles.taglineSm]}>
                {tagline}
              </Text>
            )}
          </>
        ) : (
          <Text variant="v2Hello" color={onLight ? 'ink' : 'onBlue'} numberOfLines={1} maxFontSizeMultiplier={1.3}>
            <Text variant="v2Hello" color={onLight ? 'blue' : 'lime'}>
              {t('home.hello')}
            </Text>{' '}
            {name}
          </Text>
        )}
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
        dotColor={dotColor}
        onPress={onNotifications}
        onLight={onLight}
      />
    </View>
  );
}

function RoundButton({
  icon,
  label,
  dot,
  dotColor,
  onPress,
  onLight,
}: {
  icon: 'search' | 'notifications-outline';
  label: string;
  dot?: boolean;
  dotColor?: string;
  onPress: () => void;
  onLight?: boolean;
}) {
  // 44 pt visual circle inside a 44 pt touch target. On the light Home it is a plain Deep Navy
  // circle with a white icon and a faint neutral shadow (no lime ring or glow).
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.hit}>
      <View style={[styles.round, onLight && styles.roundLight]}>
        <Ionicons name={icon} size={20} color={colors.onBlue} />
        {dot && <View style={[styles.dot, onLight && styles.dotLight, !!dotColor && { backgroundColor: dotColor }]} />}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 6 },
  avatarWrap: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, boxShadow: `0px 2px 8px ${colors.shadowSoft}` },
  avatarRing: { borderRadius: 29, borderWidth: 2, borderColor: colors.blue },
  avatar: { width: 54, height: 54, borderRadius: 27, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  col: { flex: 1, minWidth: 0, marginLeft: 10 },
  loc: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2, alignSelf: 'flex-start', maxWidth: '100%' },
  tagline: { marginTop: 1 },
  avatarWrapSm: { width: 50, height: 50, borderRadius: 25 },
  avatarSm: { width: 42, height: 42, borderRadius: 21 },
  colSm: { marginLeft: 6 },
  titleSm: { fontSize: 19, lineHeight: 23 },
  taglineSm: { fontSize: 11.5 },
  locText: { fontSize: 13, flexShrink: 1 },
  hit: { width: touch.min, height: touch.min, alignItems: 'center', justifyContent: 'center' },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.onBlueFaint, alignItems: 'center', justifyContent: 'center' },
  roundLight: { backgroundColor: colors.blue, boxShadow: `0px 2px 8px ${colors.shadowSoft}` },
  dotLight: { backgroundColor: colors.live },
  dot: { position: 'absolute', top: 9, right: 10, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.lime },
});
