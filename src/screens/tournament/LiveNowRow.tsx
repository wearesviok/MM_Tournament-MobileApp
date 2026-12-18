import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Skeleton, SkeletonGroup } from '@/components/ui/Skeleton';
import { useT } from '@/i18n';
import { T } from '@/screens/onboarding/kit';
import { ch, lv } from '@/theme';
import type { LiveTournament } from './liveNow';
import { countLabel, isMine, scoreOf, sidesOf, TeamLine, teamIdOf, useMyTeamNames } from './TournamentHubScreen';

const GAP = 12;

function LiveNowCard({ item: { t: tr, match: m }, width }: { item: LiveTournament; width: number }) {
  const { t } = useT();
  const mine = useMyTeamNames(tr.sport);
  const { card, sides } = sidesOf(m);
  const led = sides.some((s) => s.active);
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/tournament/[id]', params: { id: tr.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${tr.name}. ${card.a11y}`}
      accessibilityHint={t('hub.openTournament')}
      style={({ pressed }) => [styles.card, { width }, pressed && styles.pressed]}
    >
      <View style={styles.head}>
        <T size={15} w={800} color={ch.navy} numberOfLines={1} style={styles.flex}>
          {tr.name}
        </T>
        <View style={styles.clock}>
          <View style={styles.limeDot} />
          <T size={11} w={800} color={lv.lime} maxFontSizeMultiplier={1.15}>
            {card.clock || t('hub.live')}
          </T>
        </View>
      </View>
      {sides.map((s) => (
        <TeamLine key={s.side} id={teamIdOf(m, s.side)} score={scoreOf(s)} muted={led && !s.active} mine={isMine(mine, teamIdOf(m, s.side))} />
      ))}
      <View style={styles.foot}>
        <T size={12.5} w={700} color={ch.muted} numberOfLines={1} style={styles.flex}>
          {[m.stage, countLabel(t, tr).toLowerCase()].filter(Boolean).join(' · ')}
        </T>
        <Ionicons name="chevron-forward" size={16} color={ch.navy} />
      </View>
    </Pressable>
  );
}

/** Tournaments tab › "Live now": one card per tournament with a game on. Nothing at all when there is none. */
export function LiveNowRow({ list }: { list: LiveTournament[] | null }) {
  const { t } = useT();
  const { width } = useWindowDimensions();
  if (list && !list.length) return null;
  const full = width - 40;
  // The next card peeks in, so it is clear that there are more.
  const cardW = list?.length === 1 ? full : full - 40;
  return (
    <View style={styles.block}>
      <View style={styles.title}>
        <View style={styles.redDot} />
        <T size={17} w={900} color={ch.navy} accessibilityRole="header" style={styles.flex}>
          {t('hub.liveNowTitle')}
        </T>
        {!!list && (
          <T size={12.5} w={700} color={ch.navy}>
            {t(list.length === 1 ? 'hub.tournament' : 'hub.tournaments', { n: list.length })}
          </T>
        )}
      </View>
      {list ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} alwaysBounceHorizontal={false} snapToInterval={cardW + GAP} decelerationRate="fast" style={styles.scroll} contentContainerStyle={styles.row}>
          {list.map((x) => (
            <LiveNowCard key={x.t.id} item={x} width={cardW} />
          ))}
        </ScrollView>
      ) : (
        <SkeletonGroup style={styles.row}>
          <Skeleton height={154} r={20} />
        </SkeletonGroup>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.7 },
  block: { marginTop: 22 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20, marginBottom: 12 },
  redDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: lv.red },
  // Room for the card shadow, which a horizontal list would cut off.
  scroll: { marginBottom: -14 },
  row: { paddingHorizontal: 20, paddingBottom: 14, gap: GAP },
  card: { backgroundColor: ch.white, borderRadius: 20, borderWidth: 1, borderColor: ch.border, paddingHorizontal: 14, paddingVertical: 12, boxShadow: ch.rowShadow },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 5 },
  clock: { minHeight: 24, borderRadius: 12, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: ch.navy },
  limeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: lv.lime },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 7, paddingTop: 9, borderTopWidth: 1, borderTopColor: ch.rowDivider },
});
