import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EmptyState } from '@/components/ui/EmptyState';
import { useAsync, type Highlight, type Match } from '@/data';
import { useT } from '@/i18n';
import { T } from '@/screens/onboarding/kit';
import { HeaderMenu } from '@/screens/support/parts';
import { useSocial } from '@/services/social';
import { ch, lv } from '@/theme';
import { compactNumber } from '@/utils/format';
import { dayOf } from '../tournament/hubModel';
import { ClipPlayer, NoVideo } from './ClipPlayer';
import { loadCatalog, matchName, relatedTo, type Catalog } from './model';
import { useOpenTournament } from '@/state/loginGate';
import { Btn, coverOf, goBack, LoadError, LoadingBlock, openMatch, openPlayer, openTeam, PlayerAvatar, Section, TagPill, TeamCrest, useCopyLink, useShareVideo, videoLink, VideoRow } from './parts';

/** Navy page with a close button; the video spans the width of a phone. */
function Shell({ menu, children }: { menu?: ReactNode; children: ReactNode }) {
  const { top, bottom } = useSafeAreaInsets();
  const { t } = useT();
  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ paddingTop: top + 10, paddingBottom: bottom + 28 }} showsVerticalScrollIndicator={false}>
        <View style={styles.column}>
          <View style={styles.head}>
            <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel={t('common.close')} style={styles.round}>
              <Ionicons name="close" size={24} color={ch.white} />
            </Pressable>
            {menu}
          </View>
          {children}
        </View>
      </ScrollView>
    </View>
  );
}
function Missing() {
  const { t } = useT();
  return (
    <View style={styles.sheet}>
      <EmptyState size="screen" icon="videocam-off-outline" title={t('highlights.videoMissing')} body={t('highlights.missingBody')} actionLabel={t('match.goBack')} onAction={goBack} />
    </View>
  );
}
function Wait({ q }: { q: { status: 'loading' } | { status: 'error'; offline: boolean; retry: () => void } }) {
  return q.status === 'loading' ? (
    <View style={styles.body}>
      <LoadingBlock />
    </View>
  ) : (
    <View style={styles.sheet}>
      <LoadError offline={q.offline} onRetry={q.retry} />
    </View>
  );
}

function Tag({ left, name, onPress }: { left: ReactNode; name: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={name} style={({ pressed }) => [styles.tagRow, pressed && styles.pressed]}>
      {left}
      <T size={13.5} w={700} color={ch.white} numberOfLines={1} style={styles.shrink}>
        {name}
      </T>
    </Pressable>
  );
}
function MatchLink({ m, c }: { m: Match; c: Catalog }) {
  const { t } = useT();
  const name = matchName(m, c.teamName);
  return (
    <Pressable onPress={() => openMatch(m.id)} accessibilityRole="button" accessibilityLabel={`${t('highlights.fromMatch')}, ${name}`} style={({ pressed }) => [styles.match, pressed && styles.pressed]}>
      <View style={styles.flex}>
        <T size={12} w={600} color={lv.text75}>
          {t('highlights.fromMatch')}
        </T>
        <T size={15} w={800} color={ch.white} numberOfLines={2} style={styles.mt2}>
          {name}
        </T>
        <T size={12.5} color={lv.text75} numberOfLines={1} style={styles.mt2}>
          {[m.result ?? (m.status === 'live' ? t('highlights.liveNow') : ''), m.stage, dayOf(m.startTime)].filter(Boolean).join(' · ')}
        </T>
      </View>
      <Ionicons name="chevron-forward" size={18} color={lv.lime} />
    </Pressable>
  );
}

function VideoBody({ v, c }: { v: Highlight; c: Catalog }) {
  const openTournament = useOpenTournament();
  const { t } = useT();
  const share = useShareVideo();
  const copy = useCopyLink();
  const like = useSocial('likes', v.id);
  const m = v.matchId ? c.matches.get(v.matchId) : undefined;
  const tr = v.tournamentId ? c.tournaments.get(v.tournamentId) : undefined;
  const players = v.playerIds.map((id) => c.players.get(id)).filter((x) => !!x);
  const teams = v.teamIds.map((id) => c.teams.get(id)).filter((x) => !!x);
  const related = relatedTo(v, c);
  return (
    <>
      {v.videoUrl ? <ClipPlayer source={v.videoUrl} cover={coverOf(v)} title={v.title} failed={t('highlights.unavailable')} /> : <NoVideo cover={coverOf(v)} text={t('highlights.unavailable')} />}
      <View style={styles.body}>
        <TagPill tag={v.tag} />
        <T size={23} lh={28} w={900} color={ch.white} accessibilityRole="header" style={styles.mt10}>
          {v.title}
        </T>
        <T size={13} color={lv.text75} style={styles.mt6}>
          {[t(`sports.${v.sport}`), t(`highlights.cat_${v.category}`), t('highlights.views', { n: compactNumber(v.views) }), dayOf(v.publishedAt)].join(' · ')}
        </T>
        {!!v.description && (
          <T size={14.5} lh={21} color={lv.text85} style={styles.mt10}>
            {v.description}
          </T>
        )}
        <View style={styles.actions}>
          <Btn kind={like.on ? 'lime' : 'dark'} icon={like.on ? 'heart' : 'heart-outline'} label={compactNumber(v.likes + (like.on ? 1 : 0))} a11y={t(like.on ? 'highlights.liked' : 'highlights.like')} selected={like.on} onPress={like.toggle} style={styles.fit} />
          <Btn kind="dark" icon="share-social-outline" label={t('highlights.share')} onPress={() => share(v)} style={styles.fit} />
          <Btn kind="dark" icon="link-outline" label={t('highlights.copyLink')} onPress={() => copy(videoLink(v.id))} style={styles.fit} />
        </View>
        {m && <MatchLink m={m} c={c} />}
        {players.length + teams.length + (tr ? 1 : 0) > 0 && (
          <Section dark title={t('highlights.inVideo')}>
            <View style={styles.tags}>
              {players.map((x) => (
                <Tag key={x.p.id} left={<PlayerAvatar x={x} size={26} />} name={x.p.displayName} onPress={() => openPlayer(x.p.id)} />
              ))}
              {teams.map((x) => (
                <Tag key={x.team.id} left={<TeamCrest team={x.team} size={26} />} name={x.team.name} onPress={() => openTeam(x.team.id)} />
              ))}
              {tr && <Tag left={<Ionicons name="trophy-outline" size={18} color={lv.lime} />} name={tr.name} onPress={() => openTournament(tr.id)} />}
            </View>
          </Section>
        )}
        {related.length > 0 && (
          <Section dark title={t('highlights.related')}>
            {related.map((x) => (
              <VideoRow key={x.id} v={x} c={c} />
            ))}
          </Section>
        )}
      </View>
    </>
  );
}

/** One highlight video: player, what it is about, and what to watch next. */
export function VideoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useAsync(loadCatalog, []);
  if (q.status !== 'success') return <Shell>{q.status === 'loading' ? <Wait q={{ status: 'loading' }} /> : <Wait q={{ status: 'error', offline: q.offline, retry: q.reload }} />}</Shell>;
  const v = q.data.videos.find((x) => x.id === id);
  if (!v) return <Shell><Missing /></Shell>;
  const about = v.matchId ? ({ type: 'match', id: v.matchId, label: `Video: ${v.title}` } as const) : ({ type: 'tournament', id: v.tournamentId ?? v.id, label: `Video: ${v.title}` } as const);
  return (
    <Shell menu={<HeaderMenu light about={about} />}>
      <VideoBody key={v.id} v={v} c={q.data} />
    </Shell>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ch.navy },
  flex: { flex: 1, minWidth: 0 },
  fit: { flexGrow: 1 },
  shrink: { flexShrink: 1 },
  pressed: { opacity: 0.7 },
  mt2: { marginTop: 2 },
  mt6: { marginTop: 6 },
  mt10: { marginTop: 10 },
  column: { width: '100%', maxWidth: 860, alignSelf: 'center' },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, marginBottom: 12 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: lv.chip, alignItems: 'center', justifyContent: 'center' },
  sheet: { margin: 16, borderRadius: 24, backgroundColor: ch.white, minHeight: 360 },
  body: { paddingHorizontal: 18, paddingTop: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  match: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14, borderRadius: 18, padding: 14, backgroundColor: lv.soon },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tagRow: { maxWidth: '100%', minHeight: 44, borderRadius: 22, paddingLeft: 9, paddingRight: 15, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: lv.soon },
});
