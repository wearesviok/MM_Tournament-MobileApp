import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { ClubArt } from '@/components/home/ClubArt';
import type { Group } from '@/data/types';
import { useT } from '@/i18n';
import { colors } from '@/theme';
import { PressableScale } from './Pressable';
import { Skeleton, SkeletonGroup } from './Skeleton';
import { SportIcon } from './SportIcon';
import { Text } from './Text';

export const CLUB_CARD_H = 368;
const ART_H = 118;
const MAXF = 1.2;
const AVATAR_BG = [colors.ink, colors.lime, colors.line] as const;
const AVATAR_FG = ['onBlue', 'ink', 'ink'] as const;

/**
 * Club / community card (reference design): light-lime art panel with a sport
 * silhouette + sport badge · name · sport + area · member avatars ·
 * next-session pill · full-width "Join group" (or "View group" for members /
 * restricted groups). Joining is login-gated by the caller.
 */
export const ClubCard = memo(function ClubCard({ group: g, width, onOpen, onJoin }: { group: Group; width: number; onOpen: (id: string) => void; onJoin: (id: string) => void }) {
  const { t } = useT();
  const canJoin = !g.isMember && g.membership === 'open';
  const initials = (g.memberInitials ?? []).slice(0, 3);
  const others = Math.max(0, g.members - initials.length);
  const where = `${t(`sports.${g.sport}`)} · ${g.area}`;
  const next = g.nextSession ? t('home.nextSession', { when: g.nextSession.when, n: g.nextSession.spotsLeft }) : undefined;
  return (
    <View style={[styles.card, { width }]}>
      <PressableScale onPress={() => onOpen(g.id)} pressedScale={0.98} accessibilityRole="button" accessibilityLabel={`${g.name}. ${where}. ${t('home.plusMembers', { n: g.members })}.${next ? ` ${next}.` : ''}`} style={styles.main}>
        <View style={styles.art}>
          <ClubArt sport={g.sport} width={width - 24} height={ART_H} />
          <View style={styles.badge}>
            <SportIcon sport={g.sport} size={20} color="lime" />
          </View>
        </View>
        <Text variant="liveTitle" color="ink" numberOfLines={2} style={[styles.name, styles.nameSize]} maxFontSizeMultiplier={MAXF}>
          {g.name}
        </Text>
        <Text variant="v2Body" color="muted" numberOfLines={1} maxFontSizeMultiplier={MAXF}>
          {where}
        </Text>
        <View style={styles.members}>
          <View style={styles.stack}>
            {initials.map((c, i) => (
              <View key={i} style={[styles.avatar, { backgroundColor: AVATAR_BG[i], marginLeft: i === 0 ? 0 : -8 }]}>
                <Text variant="v2SmallBold" color={AVATAR_FG[i]} maxFontSizeMultiplier={1}>
                  {c}
                </Text>
              </View>
            ))}
          </View>
          <Text variant="v2BodyBold" color="ink" numberOfLines={1} maxFontSizeMultiplier={MAXF}>
            {t('home.plusMembers', { n: others })}
          </Text>
        </View>
      </PressableScale>

      <View style={styles.divider} />
      {next ? (
        <View style={styles.next}>
          <Ionicons name="calendar-outline" size={15} color={colors.ink} />
          <Text variant="v2BodyBold" color="ink" numberOfLines={1} style={styles.flexShrink} maxFontSizeMultiplier={MAXF}>
            {next}
          </Text>
        </View>
      ) : (
        <View style={styles.nextSpacer} />
      )}
      <PressableScale
        onPress={() => (canJoin ? onJoin(g.id) : onOpen(g.id))}
        accessibilityRole="button"
        accessibilityLabel={`${canJoin ? t('home.joinGroup') : t('home.viewGroup')}: ${g.name}`}
        style={[styles.cta, canJoin ? styles.ctaJoin : styles.ctaView]}
      >
        <Text variant="v2Section" color={canJoin ? 'onLime' : 'blue'} numberOfLines={1} style={styles.ctaText} maxFontSizeMultiplier={1.1}>
          {canJoin ? t('home.joinGroup') : t('home.viewGroup')}
        </Text>
      </PressableScale>
    </View>
  );
});

/** Loading placeholder: same size. */
export function ClubCardSkeleton({ width }: { width: number }) {
  return (
    <SkeletonGroup style={[styles.card, { width }]}>
      <Skeleton height={ART_H} r={18} />
      <Skeleton width="75%" height={20} style={styles.name} />
      <Skeleton width="50%" height={12} style={styles.skelGap} />
      <Skeleton width="60%" height={26} style={styles.members} />
      <Skeleton height={34} r={17} style={styles.next} />
      <Skeleton height={50} r={25} style={styles.cta} />
    </SkeletonGroup>
  );
}

const styles = StyleSheet.create({
  card: {
    height: CLUB_CARD_H,
    borderRadius: 24,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    boxShadow: `0px 6px 16px ${colors.shadowSoft}`,
  },
  main: { gap: 2 },
  art: { height: ART_H, borderRadius: 18, backgroundColor: colors.limeTint, overflow: 'hidden', justifyContent: 'flex-end' },
  badge: { position: 'absolute', top: 10, right: 10, width: 38, height: 38, borderRadius: 19, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  name: { marginTop: 10 },
  nameSize: { fontSize: 20, lineHeight: 24 },
  members: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  stack: { flexDirection: 'row' },
  avatar: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  divider: { height: 1, backgroundColor: colors.line, marginTop: 12 },
  next: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    maxWidth: '100%',
    marginTop: 12,
    backgroundColor: colors.limeTint,
    borderWidth: 1,
    borderColor: colors.limeBorder,
    borderRadius: 99,
    paddingHorizontal: 12,
    height: 34,
  },
  nextSpacer: { height: 46 },
  flexShrink: { flexShrink: 1 },
  cta: { marginTop: 'auto', height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  ctaJoin: { backgroundColor: colors.lime },
  ctaView: { borderWidth: 1.5, borderColor: colors.blue },
  ctaText: { fontSize: 17 },
  skelGap: { marginTop: 6 },
});
