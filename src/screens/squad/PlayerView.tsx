import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import { UserBadge } from '@/components/ui/UserBadge';
import { AVAILABILITY_LABEL, ROLE_LABEL, SKILL_LABEL, sportLabel } from '@/config/squad';
import { T } from '@/screens/onboarding/kit';
import { Heavy } from '@/screens/challenges/ChallengeSheet';
import { BOTTOM_SPACE, BottomBar, Form, Letter, Numbers, openSquadTeam, Shield } from '@/screens/challenges/detailParts';
import { PlayerChallengeSheet, type Target } from '@/screens/challenges/PlayerChallengeSheet';
import { Btn, Chevron, IconDot, Muted, PAD, Row, Rows, Section, Sheet, Verified } from '@/screens/challenges/ui';
import { isVerifiedPlayer } from '@/services/challengePlayers';
import { teamIdFor } from '@/services/teamChallenges';
import type { PlayerProfile } from '@/squad/types';
import { ch } from '@/theme';
import { friendLabel, type usePlayerActions } from './actions';

/** Another player's page: white, big name and a round photo, so it never looks like a team's page. */
export function PlayerView({ p, actions }: { p: PlayerProfile; actions: ReturnType<typeof usePlayerActions> }) {
  const insets = useSafeAreaInsets();
  const dock = useTabBarSpace();
  const { width } = useWindowDimensions();
  const [picked, setPicked] = useState<string | null>(null);
  const [sheet, setSheet] = useState<'more' | 'matches' | null>(null);
  const [target, setTarget] = useState<Target | null>(null);
  const s = p.sports.find((x) => x.sport === picked) ?? p.sports[0];
  const history = p.history.filter((h) => h.sport === s?.sport);
  const teams = p.squads.filter((q) => q.sport === s?.sport);
  const awards = p.achievements.filter((a) => a.sport === s?.sport);
  const verified = isVerifiedPlayer(p.id);
  const first = p.name.split(/\s+/)[0]!;
  const photo = Math.min(160, Math.round(width * 0.4));
  // Neither is open between players who blocked each other, or an adult and an under-18 they are not connected to.
  const canChallenge = p.canInvite || p.canFollow;
  const bottom = canChallenge || p.canMessage;
  const close = () => setSheet(null);

  return (
    <View style={st.root}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={[st.scroll, { paddingBottom: bottom ? BOTTOM_SPACE : dock + 12 }]} showsVerticalScrollIndicator={false}>
        <View style={[st.top, { paddingTop: insets.top + 20 }]}>
          <View style={st.bar}>
            <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/challenge/players'))} accessibilityRole="button" accessibilityLabel="Back" style={st.round} hitSlop={4}>
              <Ionicons name="arrow-back" size={24} color={ch.text} />
            </Pressable>
            <Pressable onPress={() => setSheet('more')} accessibilityRole="button" accessibilityLabel={`More about ${p.name}`} style={st.round} hitSlop={4}>
              <Ionicons name="ellipsis-horizontal" size={22} color={ch.text} />
            </Pressable>
          </View>
          <View style={st.hero}>
            <View style={st.who}>
              <T size={13} w={800} color={ch.muted} em={0.1} upper>
                Player
              </T>
              <View accessible accessibilityRole="header" accessibilityLabel={p.name}>
                {nameLines(p.name).map((line) => (
                  <Heavy key={line} size={36} color={ch.text} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.55} maxFontSizeMultiplier={1.1} style={st.name}>
                    {line}
                  </Heavy>
                ))}
              </View>
              <View style={st.place}>
                <T size={15} w={600} color={ch.muted} numberOfLines={1} style={st.shrink}>
                  {p.location.city}
                </T>
                {verified && <Verified />}
              </View>
              {s && (
                <View style={st.level}>
                  <T size={13} w={800} color={ch.white} maxFontSizeMultiplier={1.2}>
                    {SKILL_LABEL[s.skill]}
                  </T>
                </View>
              )}
            </View>
            <UserBadge user={p} size={photo} ring={{ width: 5, color: ch.lime }} />
          </View>
        </View>

        <View style={st.sheet}>
          {p.friend === 'incoming' && <Btn small kind="navy" icon="checkmark" label="Accept friend request" a11y={`Accept request from ${p.name}`} busy={actions.busy === `f:${p.id}`} onPress={() => actions.friend(p)} />}
          {!p.detailsVisible ? (
            <Muted size={15}>{`${p.name} shares stats and teams only with squadmates and friends.`}</Muted>
          ) : !s ? (
            <Muted size={15}>No sports yet.</Muted>
          ) : (
            <>
              <View style={st.tabs} accessibilityRole="tablist" accessibilityLabel="Sports">
                {p.sports.map((x) => {
                  const on = x.sport === s.sport;
                  return (
                    <Pressable key={x.sport} onPress={() => setPicked(x.sport)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={[st.tab, on && st.tabOn]}>
                      <T size={16} w={800} color={on ? ch.text : ch.muted} maxFontSizeMultiplier={1.15}>
                        {sportLabel(x.sport)}
                      </T>
                    </Pressable>
                  );
                })}
              </View>
              <Numbers items={[{ label: 'Played', value: s.matches }, { label: 'Won', value: s.wins }, { label: 'Rank', value: s.rank ? `#${s.rank}` : '–' }]} />
              <View style={st.list}>
                <View style={st.line}>
                  <Row left={<IconDot icon="person-outline" />} title={s.position} sub="Plays as" />
                </View>
                {teams.map((q) => (
                  <View key={q.id} style={st.line}>
                    <Row left={<View style={st.shield}><Shield id={teamIdFor(q.name, q.sport) ?? q.id} size={34} edge={ch.border} /></View>} title={q.name} sub={q.role === 'player' ? 'Team' : `Team · ${ROLE_LABEL[q.role]}`} right={<Chevron />} onPress={() => openSquadTeam(q)} a11y={`Open team ${q.name}`} />
                  </View>
                ))}
              </View>
              {history.length > 0 && (
                <Section title={history.length === 1 ? 'Last match' : `Last ${Math.min(5, history.length)} matches`}>
                  <Form list={history.slice(0, 5)} onPress={() => setSheet('matches')} />
                </Section>
              )}
            </>
          )}
        </View>
      </ScrollView>
      {bottom ? (
        <BottomBar>
          {p.canMessage && (
            <Pressable onPress={() => actions.message(p)} disabled={actions.busy === `m:${p.id}`} accessibilityRole="button" accessibilityLabel={`Message ${p.name}`} style={({ pressed }) => [st.message, pressed && st.pressed]}>
              <Ionicons name="chatbubble-outline" size={24} color={ch.lime} />
            </Pressable>
          )}
          {canChallenge && <Btn flex shadow icon="flash" label={`Challenge ${first}`} onPress={() => setTarget({ id: p.id, name: p.name, initials: p.initials, verified, sport: s?.sport, detail: p.location.city })} />}
        </BottomBar>
      ) : (
        <AppDock />
      )}
      <Sheet visible={sheet === 'more'} onClose={close} title={p.name}>
        <Rows>
          <Row left={<IconDot icon="time-outline" />} title={AVAILABILITY_LABEL[p.availability]} sub="Availability" />
          <Row left={<IconDot icon={p.friend === 'friends' ? 'people-outline' : 'person-add-outline'} />} title={friendLabel(p.friend)} sub={p.friend === 'requested' ? 'Tap to cancel the request' : undefined} onPress={p.friend === 'friends' ? undefined : () => (close(), actions.friend(p))} />
          {p.canInvite && <Row left={<IconDot icon="add-circle-outline" />} title="Invite to my squad" right={<Chevron />} onPress={() => (close(), setTimeout(() => actions.invite(p), AFTER_SHEET))} />}
        </Rows>
        {awards.length > 0 && (
          <Section title="Achievements">
            <Rows>
              {awards.map((a) => (
                <Row key={a.id} left={<IconDot icon="trophy-outline" />} title={a.title} sub={sportLabel(a.sport)} />
              ))}
            </Rows>
          </Section>
        )}
      </Sheet>
      <Sheet visible={sheet === 'matches'} onClose={close} title={s ? `${sportLabel(s.sport)} matches` : 'Matches'}>
        <Rows>
          {history.map((h) => (
            <Row key={h.id} left={<Letter o={h.outcome} size={40} />} title={`v ${h.opponent}`} sub={[h.score, h.squadName, new Date(h.playedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })].filter(Boolean).join(' · ')} />
          ))}
        </Rows>
      </Sheet>
      <PlayerChallengeSheet
        target={target}
        onClose={() => setTarget(null)}
        onSent={(row) => {
          setTarget(null);
          router.push({ pathname: '/challenge/[id]', params: { id: row.id } });
        }}
      />
      {actions.sheet}
    </View>
  );
}
/** iOS shows one sheet at a time: the next one waits for this one to slide away. */
const AFTER_SHEET = 350;
/** "Rahul Menon" → two lines; a longer name keeps its first word on top. */
const nameLines = (name: string) => {
  const [a = '', ...rest] = name.trim().split(/\s+/);
  return rest.length ? [a, rest.join(' ')] : [a];
};
const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: ch.white },
  scroll: { flexGrow: 1 },
  shrink: { flexShrink: 1 },
  pressed: { opacity: 0.8 },
  top: { paddingHorizontal: PAD, paddingBottom: 22, gap: 18, backgroundColor: ch.page },
  bar: { flexDirection: 'row', justifyContent: 'space-between' },
  round: { width: 48, height: 48, borderRadius: 24, backgroundColor: ch.white, alignItems: 'center', justifyContent: 'center', boxShadow: ch.rowShadow },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  who: { flex: 1, minWidth: 0, gap: 4 },
  name: { lineHeight: 40 },
  place: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  level: { alignSelf: 'flex-start', backgroundColor: ch.navy, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 6, marginTop: 6 },
  sheet: { flexGrow: 1, backgroundColor: ch.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, boxShadow: ch.cardShadow, paddingHorizontal: PAD, paddingTop: 14, gap: 20 },
  tabs: { flexDirection: 'row', gap: 22, borderBottomWidth: 1, borderBottomColor: ch.border },
  tab: { minHeight: 48, justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: 'transparent', marginBottom: -1 },
  tabOn: { borderBottomColor: ch.navy },
  list: { marginHorizontal: -14 },
  line: { borderTopWidth: 1, borderTopColor: ch.rowDivider },
  shield: { width: 40, alignItems: 'center' },
  message: { width: 54, height: 54, borderRadius: 27, backgroundColor: ch.navy, alignItems: 'center', justifyContent: 'center', boxShadow: ch.cardShadow },
});
