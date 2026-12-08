import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { ClubArt } from '@/components/home/ClubArt';
import type { Group } from '@/data/types';
import { useT } from '@/i18n';
import { colors } from '@/theme';
import { PhotoBackdrop, SPORT_PHOTO } from './PhotoBackdrop';
import { PressableScale } from './Pressable';
import { Skeleton, SkeletonGroup } from './Skeleton';
import { SportIcon } from './SportIcon';
import { Text } from './Text';

export const CLUB_CARD_H = 428;
const PAD = 12;
const ART_H = 150;
const MAXF = 1.2;
const AVATAR_BG = [colors.blue, colors.lime, colors.blueTint] as const;
const AVATAR_FG = ['onBlue', 'blue', 'blue'] as const;

/**
 * Club / community card (owner reference, Dec 2026): minimal white card ·
 * navy-tinted sports photo with a round lime sport badge · name · pin +
 * sport · area · member avatars · divider · glassy next-session pill with a
 * lime "spots left" chip · lime "Join group" pill (people icon + arrow), or
 * an outlined "View group" for members / restricted groups. Joining is
 * login-gated by the caller.
 */
export const ClubCard = memo(function ClubCard({ group: g, width, onOpen, onJoin }: { group: Group; width: number; onOpen: (id: string) => void; onJoin: (id: string) => void }) {
  const { t } = useT();
  const canJoin = !g.isMember && g.membership === 'open';
  const initials = (g.memberInitials ?? []).slice(0, 3);
  const others = Math.max(0, g.members - initials.length);
  const sportName = t(`sports.${g.sport}`);
  const where = `${sportName} · ${g.area}`;
  const ns = g.nextSession;
  const photo = SPORT_PHOTO[g.sport];
  const artW = width - PAD * 2;
  return (
    <View style={[styles.card, { width }]}>
      <PressableScale
        onPress={() => onOpen(g.id)}
        pressedScale={0.98}
        accessibilityRole="button"
        accessibilityLabel={`${g.name}. ${where}. ${t('home.plusMembers', { n: others })}.${ns ? ` ${t('home.nextSession', { when: ns.when, n: ns.spotsLeft })}.` : ''}`}
        style={styles.main}
      >
        <View style={styles.art}>
          {photo !== undefined ? (
            <PhotoBackdrop photo={photo} tint={colors.blue} stops={[0.15, 0.2, 0.45]} leftShade={0.5} />
          ) : (
            <ClubArt sport={g.sport} width={artW} height={ART_H} />
          )}
          {/* Sport badge: round lime circle with the navy icon, name in a small lime pill under it. */}
          <View style={styles.badge}>
            <View style={styles.badgeCircle}>
              <SportIcon sport={g.sport} size={24} color="blue" />
            </View>
            <View style={styles.badgeLabel}>
              <Text variant="v2SmallBold" color="blue" numberOfLines={1} style={styles.badgeText} maxFontSizeMultiplier={1}>
                {sportName}
              </Text>
            </View>
          </View>
        </View>
        <Text variant="liveTitle" color="ink" numberOfLines={2} style={styles.name} maxFontSizeMultiplier={MAXF}>
          {g.name}
        </Text>
        <View style={styles.where}>
          <Ionicons name="location-sharp" size={15} color={colors.blue} />
          <Text variant="v2Body" color="muted" numberOfLines={1} style={styles.flexShrink} maxFontSizeMultiplier={MAXF}>
            {where}
          </Text>
        </View>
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
          <Text variant="v2BodyBold" color="ink" numberOfLines={1} style={styles.flexShrink} maxFontSizeMultiplier={MAXF}>
            {t('home.plusMembers', { n: others })}
          </Text>
        </View>
      </PressableScale>

      <View style={styles.divider} />
      {ns ? (
        <View style={styles.next}>
          {/* Neumorphic icon well: the card's subtle-depth detail. */}
          <View style={styles.nextIcon}>
            <Ionicons name="calendar-outline" size={15} color={colors.blue} />
          </View>
          <Text variant="v2BodyBold" color="blue" numberOfLines={1} style={styles.flexShrink} maxFontSizeMultiplier={MAXF}>
            {t('home.nextWhen', { when: ns.when })}
          </Text>
          <View style={styles.spots}>
            <Text variant="v2SmallBold" color="blue" numberOfLines={1} maxFontSizeMultiplier={1.1}>
              {t(width < 280 ? 'home.clubSpotsShort' : 'home.clubSpots', { n: ns.spotsLeft })}
            </Text>
          </View>
        </View>
      ) : (
        <View style={styles.nextSpacer} />
      )}
      <PressableScale
        onPress={() => (canJoin ? onJoin(g.id) : onOpen(g.id))}
        pressedScale={0.96}
        accessibilityRole="button"
        accessibilityLabel={`${canJoin ? t('home.joinGroup') : t('home.viewGroup')}: ${g.name}`}
        style={[styles.cta, canJoin ? styles.ctaJoin : styles.ctaView]}
      >
        <Ionicons name="people-outline" size={22} color={colors.blue} />
        <Text variant="v2Section" color="blue" numberOfLines={1} style={styles.ctaText} maxFontSizeMultiplier={1.1}>
          {canJoin ? t('home.joinGroup') : t('home.viewGroup')}
        </Text>
        <Ionicons name="arrow-forward" size={22} color={colors.blue} />
      </PressableScale>
    </View>
  );
});

/** Loading placeholder: same size. */
export function ClubCardSkeleton({ width }: { width: number }) {
  return (
    <SkeletonGroup style={[styles.card, { width }]}>
      <Skeleton height={ART_H} r={18} />
      <Skeleton width="75%" height={22} style={styles.name} />
      <Skeleton width="50%" height={12} style={styles.where} />
      <Skeleton width="60%" height={28} style={styles.members} />
      <Skeleton height={40} r={20} style={styles.next} />
      <Skeleton height={52} r={26} style={styles.cta} />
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
    padding: PAD,
    boxShadow: colors.clubShadow,
  },
  main: { gap: 0 },
  art: { height: ART_H, borderRadius: 18, backgroundColor: colors.blue, overflow: 'hidden' },
  badge: { position: 'absolute', top: 12, left: 12, alignItems: 'center', gap: 4 },
  badgeCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.lime,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    boxShadow: `0px 4px 10px ${colors.blueFaint}`,
  },
  badgeLabel: { height: 20, borderRadius: 10, paddingHorizontal: 8, justifyContent: 'center', backgroundColor: colors.lime },
  badgeText: { fontSize: 12, lineHeight: 15 },
  name: { marginTop: 12, fontSize: 20, lineHeight: 25 },
  where: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  members: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  stack: { flexDirection: 'row' },
  avatar: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  divider: { height: 1, backgroundColor: colors.line, marginTop: 12 },
  next: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    height: 40,
    paddingLeft: 4,
    paddingRight: 4,
    borderRadius: 20,
    backgroundColor: colors.glassLimeTint,
    borderWidth: 1,
    borderColor: colors.limeBorder,
  },
  nextIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.coolWhite, boxShadow: colors.neuLight },
  spots: { marginLeft: 'auto', flexShrink: 0, height: 30, borderRadius: 15, paddingHorizontal: 10, justifyContent: 'center', backgroundColor: colors.lime },
  nextSpacer: { height: 52 },
  flexShrink: { flexShrink: 1 },
  // Pinned to the card bottom; a 1-line name leaves the slack above the CTA so every card's button lines up.
  cta: { marginTop: 'auto', height: 52, borderRadius: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 },
  ctaJoin: { backgroundColor: colors.lime, boxShadow: `0px 4px 12px ${colors.limeShadowSoft}` },
  ctaView: { borderWidth: 1.5, borderColor: colors.blue },
  ctaText: { flex: 1, textAlign: 'center', fontSize: 17 },
});
