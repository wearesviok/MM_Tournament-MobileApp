import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Skeleton } from '@/components/ui/Skeleton';
import { SKILL_LEVELS } from '@/components/ui/SkillLevel';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import { teamUnit } from '@/config/challengeSports';
import { T } from '@/screens/onboarding/kit';
import { useSquadSession } from '@/screens/squad/kit';
import { myTeamFor, type MyTeamInfo, type RankedTeamRow } from '@/services/teamChallenges';
import { getTeamDetails, meetingLine, type TeamDetails } from '@/services/teamDetails';
import { useJoin } from '@/state/join';
import { ch } from '@/theme';
import { Heavy } from './ChallengeSheet';
import { BOTTOM_SPACE, BottomBar, Faces, Form, Letter, Numbers, PeopleSheet, Shield } from './detailParts';
import { sportName } from './parts';
import { shortDate } from './TeamChallengeList';
import { TeamChallengePopup } from './TeamChallengePopup';
import { Btn, Chevron, Empty, goBack, Muted, PAD, Row, Rows, Section, Sheet } from './ui';

type Load = { d: TeamDetails | null; my?: MyTeamInfo; failed?: boolean };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** /challenge/team/[id]: one team at a glance. Navy with a shield, so it never looks like a player's page. */
export function TeamDetailScreen({ id }: { id: string }) {
  const insets = useSafeAreaInsets();
  const dock = useTabBarSpace();
  const { centre } = useJoin();
  useSquadSession();
  const [x, setX] = useState<Load | null>(null);
  const [sheet, setSheet] = useState<'players' | 'last' | 'met' | null>(null);
  const [target, setTarget] = useState<RankedTeamRow | null>(null);
  const load = useCallback(
    () =>
      getTeamDetails(id, centre)
        .then(async (d) => setX({ d, my: d ? await myTeamFor(d.team.sport) : undefined }))
        .catch(() => setX((was) => was ?? { d: null, failed: true })),
    [id, centre],
  );
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  const close = () => setSheet(null);
  const d = x?.d;
  const t = d?.team;
  const unit = t ? teamUnit(t.sport) : 'team';
  const facts = t ? [sportName(t.sport), SKILL_LEVELS.find((l) => l.id === t.level)?.label, t.distanceKm !== undefined && `${t.distanceKm.toFixed(1)} km`].filter(Boolean).join(' · ') : '';
  const warn = t ? [t.oftenWithdraws && 'Often withdraws', t.noShowRisk && 'No-show risk'].filter(Boolean).join(' · ') : '';
  const button = !!t && !t.mine;

  return (
    <View style={st.root}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ paddingBottom: button ? BOTTOM_SPACE : dock + 12 }} showsVerticalScrollIndicator={false}>
        <View style={[st.top, { paddingTop: insets.top + 20 }]}>
          <View style={st.bar}>
            <Pressable onPress={() => goBack('/challenge/team')} accessibilityRole="button" accessibilityLabel="Back" style={st.back} hitSlop={4}>
              <Ionicons name="arrow-back" size={24} color={ch.white} />
            </Pressable>
            <T size={13} w={800} color={ch.lime} em={0.1} upper align="center" style={st.flex}>
              {t?.mine ? 'Your team' : 'Team'}
            </T>
            <View style={st.gap48} />
          </View>
          {t ? (
            <>
              <Shield id={t.id} initials={t.initials} size={104} />
              <Heavy size={28} color={ch.white} align="center" accessibilityRole="header" numberOfLines={2} style={st.name}>
                {t.name}
              </Heavy>
              <T size={14} w={600} color={ch.mutedOnNavy} align="center">
                {facts}
              </T>
              <View style={st.numbers}>
                <Numbers dark items={[{ label: 'Rank', value: `#${t.rank}`, lime: true }, { label: 'Won', value: t.w }, { label: 'Lost', value: t.l }]} />
              </View>
            </>
          ) : (
            <View style={!x && st.wait} />
          )}
        </View>
        <View style={st.body}>
          {!x ? (
            <>
              <Skeleton width="100%" height={72} r={16} />
              <Skeleton width="100%" height={64} r={16} />
            </>
          ) : !t ? (
            x.failed ? (
              <Empty icon="cloud-offline-outline" title="Could not load this team" text="Check your connection and try again." action="Try again" onAction={() => (setX(null), load())} />
            ) : (
              <Empty icon="search-outline" title="Team not found" text="This team is no longer listed." />
            )
          ) : (
            <>
              {!!warn && (
                <T size={14} w={700} color={ch.danger}>
                  {warn}
                </T>
              )}
              {d.players.length > 0 && (
                <Section title="Players" right={<Muted>{d.players.length}</Muted>}>
                  <Faces list={d.players} label={`${d.players.length} players. Show names`} onPress={() => setSheet('players')} />
                </Section>
              )}
              {d.last.length > 0 && (
                <Section title={d.last.length === 1 ? 'Last match' : `Last ${d.last.length} matches`}>
                  <Form list={d.last} onPress={() => setSheet('last')} />
                </Section>
              )}
              {!t.mine && (
                <Section title="You v them">
                  <Rows>
                    {d.meetings.length ? (
                      <Row title={meetingLine(d.meetings)} right={<Chevron />} onPress={() => setSheet('met')} a11y={`${meetingLine(d.meetings)}. Show the matches`} />
                    ) : (
                      <Row title="You have not played them yet" />
                    )}
                  </Rows>
                </Section>
              )}
            </>
          )}
        </View>
      </ScrollView>
      {button ? (
        <BottomBar>
          {x?.my ? (
            <Btn flex shadow icon="flash" label="Challenge team" a11y={`Challenge ${t.name}`} onPress={() => setTarget(t)} />
          ) : (
            <Btn flex shadow kind="navy" icon="add" label="Create your team" a11y={`You need a ${sportName(t.sport)} ${unit} to challenge them. Create one`} onPress={() => router.push('/squad/create')} />
          )}
        </BottomBar>
      ) : (
        <AppDock />
      )}
      {d && t && (
        <>
          <PeopleSheet
            visible={sheet === 'players'}
            onClose={close}
            title="Players"
            list={d.players}
            sub={(p) => {
              const m = d.players.find((y) => y.id === p.id);
              return [m?.role === 'player' ? undefined : m && cap(m.role.replace('_', ' ')), m?.position].filter(Boolean).join(' · ');
            }}
            footer={d.squadId ? <Btn small kind="grey" label="Open squad page" onPress={() => (close(), router.push({ pathname: '/squad/[id]', params: { id: d.squadId! } }))} /> : undefined}
          />
          <Sheet visible={sheet === 'last'} onClose={close} title="Last matches">
            <Rows>
              {d.last.map((m) => (
                <Row key={m.id} left={<Letter o={m.outcome} size={40} />} title={`v ${m.opponent}`} sub={`${m.score} · ${dayOf(m.playedAt)}`} />
              ))}
            </Rows>
          </Sheet>
          <Sheet visible={sheet === 'met'} onClose={close} title="You v them">
            <Rows>
              {d.meetings.map((m) => (
                <Row key={m.id} left={<Letter o={m.outcome!} size={40} />} title={m.score ? `You ${m.score.us} · They ${m.score.them}` : 'Played'} sub={shortDate(m.date, true)} right={<Chevron />} onPress={() => (close(), router.push({ pathname: '/challenge/[id]', params: { id: m.id } }))} />
              ))}
            </Rows>
          </Sheet>
          <TeamChallengePopup
            target={target}
            sport={t.sport}
            myTeam={x.my}
            centre={centre}
            onClose={() => setTarget(null)}
            onSent={() => undefined}
            onView={(row) => {
              setTarget(null);
              router.dismissTo({ pathname: '/challenges', params: { my: 'team', myStatus: 'pending', hl: row.id } });
            }}
          />
        </>
      )}
    </View>
  );
}
const dayOf = (at: string) => {
  const d = new Date(at);
  return shortDate(`${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, true);
};
const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: ch.page },
  flex: { flex: 1, minWidth: 0 },
  top: { backgroundColor: ch.navy, alignItems: 'center', gap: 6, paddingHorizontal: PAD, paddingBottom: 24, borderBottomLeftRadius: 32, borderBottomRightRadius: 32 },
  bar: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  back: { width: 48, height: 48, borderRadius: 24, backgroundColor: ch.white12, alignItems: 'center', justifyContent: 'center' },
  gap48: { width: 48 },
  name: { marginTop: 10 },
  numbers: { alignSelf: 'stretch', marginTop: 18 },
  wait: { height: 260 },
  body: { paddingHorizontal: PAD, paddingTop: 22, gap: 22 },
});
