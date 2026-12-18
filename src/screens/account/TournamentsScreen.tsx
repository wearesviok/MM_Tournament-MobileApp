import Ionicons from '@expo/vector-icons/Ionicons';
import * as Linking from 'expo-linking';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, View } from 'react-native';
import { clock, fill, shortDate } from '@/account/format';
import { daysUntil, tournamentSections, type TournamentEntry } from '@/account/lists';
import { dayKey, parseDay } from '@/account/report';
import { useT } from '@/i18n';
import { loadTournamentEntries } from '@/services/account';
import type { MockUser } from '@/state/session';
import { useToast } from '@/state/toast';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { AccountPage, Btn, Card, Divider, EmptyBlock, SectionHead, usePageLoad } from './kit';
import { sportLabel, SportGlyph } from './SportsScreen';

const PLAYED_SHOWN = 2;
const findTournament = () => router.push('/(tabs)/tournaments');
const openEntry = (e: TournamentEntry) => router.push({ pathname: '/tournament/[id]', params: { id: e.tournamentId } });
const join = (...xs: (string | null | undefined | false)[]) => xs.filter(Boolean).join(' · ');

/** My Account › My Tournaments: one page in the order the player needs it, no tabs (board "AccountTourClear"). */
export function TournamentsScreen({ user }: { user: MockUser }) {
  const { filter } = useLocalSearchParams<{ filter?: string }>();
  const { dict } = useT();
  const T = dict.account.tournaments;
  // Old `?filter=` links open the matching list in full.
  const [allPlayed, setAllPlayed] = useState(filter === 'completed');
  const [showWithdrawn, setShowWithdrawn] = useState(filter === 'withdrawn');
  const load = usePageLoad(`tournaments:${user.id}`, loadTournamentEntries);
  if (filter === 'organising') return <Redirect href="/organise" />;
  const today = dayKey(new Date());
  const entries = load.data ?? [];
  const s = tournamentSections(entries, today);
  const summary = join(
    s.coming.length > 0 && fill(T.summary.coming, { n: s.coming.length }),
    s.waiting.length > 0 && fill(T.summary.waiting, { n: s.waiting.length }),
    s.action.length > 0 && fill(s.action.length === 1 ? T.summary.action : T.summary.actionMany, { n: s.action.length }),
    s.played.length > 0 && fill(T.summary.played, { n: s.played.length }),
  );
  const played = allPlayed ? s.played : s.played.slice(0, PLAYED_SHOWN);
  const [next, ...later] = s.coming;
  return (
    <AccountPage title={T.title} load={load}>
      {load.data ? (
        <>
          {summary ? (
            <AT size={15} w={500} color={ac.text2} lh={1.3}>
              {summary}
            </AT>
          ) : null}
          {!next && s.action.length + s.waiting.length === 0 ? (
            <EmptyBlock icon="trophy-outline" title={T.empty} sub={T.emptySub} action={T.find} onAction={findTournament} />
          ) : null}

          {next ? (
            <>
              <SectionHead title={T.coming} />
              <NextCard e={next} today={today} />
              {later.length ? (
                <Card>
                  {later.map((e, i) => (
                    <LaterRow key={e.id} e={e} today={today} last={i === later.length - 1} />
                  ))}
                </Card>
              ) : null}
            </>
          ) : null}

          {s.action.length ? <SectionHead title={T.action} /> : null}
          {s.action.map((e) => (
            <ActionCard key={e.id} e={e} today={today} />
          ))}

          {s.waiting.length ? <SectionHead title={s.waiting.every((e) => (e.waitingOn ?? 'organiser') === 'organiser') ? T.waiting : T.waitingOther} /> : null}
          {s.waiting.map((e) => (
            <WaitingCard key={e.id} e={e} today={today} />
          ))}

          {s.played.length ? (
            <>
              <SectionHead
                title={T.played}
                right={
                  s.certificates ? (
                    <AT size={13} w={500} color={ac.text2}>
                      {s.certificates === 1 ? T.certCountOne : fill(T.certCount, { n: s.certificates })}
                    </AT>
                  ) : undefined
                }
              />
              <Card>
                {played.map((e, i) => (
                  <PlayedRow key={e.id} e={e} today={today} last={i === played.length - 1 && s.played.length <= PLAYED_SHOWN} />
                ))}
                {s.played.length > PLAYED_SHOWN ? (
                  <Toggle label={allPlayed ? T.showLess : fill(T.seeAll, { n: s.played.length })} open={allPlayed} onPress={() => setAllPlayed(!allPlayed)} />
                ) : null}
              </Card>
            </>
          ) : null}

          {s.withdrawn.length ? (
            <>
              <Toggle
                label={s.withdrawn.length === 1 ? T.withdrewOne : fill(T.withdrew, { n: s.withdrawn.length })}
                open={showWithdrawn}
                onPress={() => setShowWithdrawn(!showWithdrawn)}
                quiet
              />
              {showWithdrawn ? (
                <Card>
                  {s.withdrawn.map((e, i) => (
                    <View key={e.id}>
                      <View style={st.row} accessible>
                        <View style={st.flex}>
                          <AT size={15} w={700} lh={1.25}>
                            {e.name}
                          </AT>
                          <AT size={13} color={ac.text2} lh={1.35}>
                            {join(e.status === 'cancelled' ? T.cancelled : T.withdrawn, shortDate(dict.account, e.startDate, today), e.refund && fill(T.refund, { amount: e.refund }))}
                          </AT>
                        </View>
                      </View>
                      {i < s.withdrawn.length - 1 ? <Divider /> : null}
                    </View>
                  ))}
                </Card>
              ) : null}
            </>
          ) : null}
        </>
      ) : null}
    </AccountPage>
  );
}

/** "Starts in 8 days", or "On now" once a longer tournament has begun. */
function useStarts() {
  const S = useT().dict.account.tournaments.starts;
  return (e: TournamentEntry, today: string) => {
    const n = daysUntil(e.startDate, today);
    return n < 0 ? S.now : n === 0 ? S.today : n === 1 ? S.tomorrow : fill(S.inDays, { n });
  };
}

/** Navy card for the next tournament: lime date tile, where and when, "You're in". */
function NextCard({ e, today }: { e: TournamentEntry; today: string }) {
  const A = useT().dict.account;
  const T = A.tournaments;
  const starts = useStarts();
  const d = parseDay(e.startDate);
  const where = join(e.venue, e.time && clock(e.time));
  return (
    <View style={st.next}>
      <View style={st.nextTop}>
        <View style={st.date} accessible accessibilityLabel={`${A.weekdaysLong[d.getDay()]} ${d.getDate()} ${A.months[d.getMonth()]}`}>
          <AT size={28} w={800} condensed lh={1.15}>
            {d.getDate()}
          </AT>
          <AT size={11} w={800} em={0.6} numberOfLines={1}>
            {`${A.monthsShort[d.getMonth()]} · ${A.weekdaysAbbr[d.getDay()]}`.toUpperCase()}
          </AT>
        </View>
        <View style={st.flex}>
          <AT size={20} w={800} color={ac.white} lh={1.2}>
            {e.name}
          </AT>
          <AT size={14} w={500} color={ac.onNavyMuted} lh={1.35} style={st.mt2}>
            {join(sportLabel(e.sport), e.team)}
          </AT>
          {where ? (
            <AT size={14} w={500} color={ac.onNavyMuted} lh={1.35}>
              {where}
            </AT>
          ) : null}
        </View>
      </View>
      <View style={st.inRow}>
        <View style={st.inPill}>
          <Ionicons name="checkmark" size={15} color={ac.lime} />
          <AT size={13} w={800} color={ac.lime}>
            {T.youreIn}
          </AT>
        </View>
        <AT size={14} w={600} color={ac.white}>
          {starts(e, today)}
        </AT>
      </View>
      <Btn label={T.viewDetails} a11y={`${T.viewDetails}, ${e.name}`} kind="lime" onPress={() => openEntry(e)} />
    </View>
  );
}

function LaterRow({ e, today, last }: { e: TournamentEntry; today: string; last: boolean }) {
  const A = useT().dict.account;
  const starts = useStarts();
  const sub = join(shortDate(A, e.startDate, today), sportLabel(e.sport), starts(e, today));
  return (
    <>
      <Pressable onPress={() => openEntry(e)} accessibilityRole="button" accessibilityLabel={`${e.name}. ${sub}`} style={({ pressed }) => [st.row, pressed && st.pressed]}>
        <SportTile id={e.sport} />
        <NameSub name={e.name} sub={sub} />
        <Ionicons name="chevron-forward" size={18} color={ac.icon} />
      </Pressable>
      {last ? null : <Divider />}
    </>
  );
}

/** Red outline: what to do, and the one button that does it. */
function ActionCard({ e, today }: { e: TournamentEntry; today: string }) {
  const A = useT().dict.account;
  const T = A.tournaments;
  const toast = useToast();
  const short = e.squad ? Math.max(1, e.squad.need - e.squad.have) : 0;
  const todo = e.squad ? (short === 1 ? T.squadShortOne : fill(T.squadShort, { n: short })) : T.notAccepted;
  const more = e.squad ? fill(T.squadHave, e.squad) : e.reason;
  const invite = async () => {
    const message = fill(T.inviteMsg, { team: e.team ?? e.name, name: e.name, url: e.inviteUrl ?? '' });
    try {
      // Browsers without a share sheet: WhatsApp takes the same words.
      if (Platform.OS === 'web' && !('share' in navigator)) await Linking.openURL(`https://wa.me/?text=${encodeURIComponent(message)}`);
      else await Share.share({ message });
    } catch (err) {
      if (!(err instanceof Error && err.name === 'AbortError')) toast.show(T.shareFailed);
    }
  };
  return (
    <Card pad style={st.action}>
      <View style={st.actionTop}>
        <View style={st.warn} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Ionicons name="warning-outline" size={22} color={ac.red} />
        </View>
        <View style={st.flex}>
          <NameSub name={e.name} sub={join(sportLabel(e.sport), shortDate(A, e.startDate, today), e.team)} />
          <AT size={14} w={700} color={ac.red} lh={1.3} style={st.mt6}>
            {todo}
          </AT>
          {more ? (
            <AT size={13} color={ac.text2} lh={1.35}>
              {more}
            </AT>
          ) : null}
        </View>
      </View>
      {e.squad ? (
        <Btn label={T.addPlayers} a11y={`${T.addPlayers}, ${e.name}`} icon="person-add-outline" onPress={invite} />
      ) : (
        <Btn label={T.findAnother} onPress={findTournament} />
      )}
    </Card>
  );
}

/** Sent → being checked → confirmed, with the current step in lime. */
function WaitingCard({ e, today }: { e: TournamentEntry; today: string }) {
  const A = useT().dict.account;
  const T = A.tournaments;
  const on = e.waitingOn ?? 'organiser';
  return (
    <Card pad style={st.waiting}>
      <NameSub name={e.name} sub={join(sportLabel(e.sport), shortDate(A, e.startDate, today), e.team)} />
      <View accessible accessibilityLabel={fill(T.stepsA11y, { step: T.steps[on] })} style={st.steps}>
        <View style={st.track}>
          <View style={[st.dot, st.dotDone]}>
            <Ionicons name="checkmark" size={15} color={ac.lime} />
          </View>
          <View style={[st.line, { backgroundColor: ac.navy }]} />
          <View style={[st.dot, st.dotNow]} />
          <View style={[st.line, { backgroundColor: ac.segOff }]} />
          <View style={[st.dot, st.dotNext]} />
        </View>
        <View style={st.labels}>
          <AT size={12} w={700} style={st.flex}>
            {T.steps.sent}
          </AT>
          <AT size={12} w={800} style={st.mid}>
            {T.steps[on]}
          </AT>
          <AT size={12} w={600} color={ac.text2} style={st.end}>
            {T.steps.confirmed}
          </AT>
        </View>
      </View>
      <AT size={14} color={ac.text2} lh={1.35}>
        {T.waitNote[on]}
      </AT>
    </Card>
  );
}

function PlayedRow({ e, today, last }: { e: TournamentEntry; today: string; last: boolean }) {
  const A = useT().dict.account;
  const T = A.tournaments;
  const toast = useToast();
  const cert = e.certificate;
  return (
    <>
      <View style={st.row}>
        <SportTile id={e.sport} />
        <View style={st.flex} accessible>
          <AT size={15} w={800} lh={1.25}>
            {e.name}
          </AT>
          <AT size={13} color={ac.text2} lh={1.35}>
            {join(sportLabel(e.sport), shortDate(A, e.endDate, today))}
          </AT>
          {e.result ? (
            <AT size={13} w={700} lh={1.35}>
              {e.result}
            </AT>
          ) : null}
        </View>
        {cert ? (
          <Btn
            label={T.certificate}
            a11y={fill(T.download, { name: `${e.name}, ${T.kinds[cert.kind]}` })}
            kind="outline"
            small
            onPress={() => Linking.openURL(cert.url).catch(() => toast.show(A.pageError))}
          />
        ) : null}
      </View>
      {last ? null : <Divider />}
    </>
  );
}

const NameSub = ({ name, sub }: { name: string; sub: string }) => (
  <View style={st.flexRow}>
    <AT size={16} w={800} lh={1.25}>
      {name}
    </AT>
    <AT size={13} color={ac.text2} lh={1.35}>
      {sub}
    </AT>
  </View>
);

const SportTile = ({ id }: { id: string }) => (
  <View style={st.tile}>
    <SportGlyph id={id} size={22} />
  </View>
);

function Toggle({ label, open, onPress, quiet }: { label: string; open: boolean; onPress: () => void; quiet?: boolean }) {
  const color = quiet ? ac.text2 : ac.navy;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" aria-expanded={open} accessibilityLabel={label} style={({ pressed }) => [st.toggle, quiet && st.quiet, pressed && st.pressed]}>
      <AT size={15} w={700} color={color} style={st.flex}>
        {label}
      </AT>
      <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={color} />
    </Pressable>
  );
}

const st = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  flexRow: { flexGrow: 1, flexShrink: 1, minWidth: 0 },
  mt2: { marginTop: 2 },
  mt6: { marginTop: 6 },
  pressed: { opacity: 0.75 },
  next: { backgroundColor: ac.navy, borderRadius: 24, padding: 18, gap: 14 },
  nextTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  date: { width: 72, borderRadius: 16, backgroundColor: ac.lime, alignItems: 'center', paddingVertical: 8 },
  inRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  inPill: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 30, borderRadius: 15, paddingHorizontal: 12, backgroundColor: 'rgba(215,255,0,0.16)' },
  row: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  tile: { width: 42, height: 42, borderRadius: 14, backgroundColor: ac.navy, alignItems: 'center', justifyContent: 'center' },
  action: { borderWidth: 2, borderColor: ac.red, gap: 12 },
  actionTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  warn: { width: 42, height: 42, borderRadius: 14, backgroundColor: ac.redTint, alignItems: 'center', justifyContent: 'center' },
  waiting: { gap: 12 },
  steps: { gap: 6 },
  track: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  line: { flex: 1, height: 4, borderRadius: 2 },
  dot: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  dotDone: { backgroundColor: ac.navy },
  dotNow: { backgroundColor: ac.lime, borderWidth: 3, borderColor: ac.navy },
  dotNext: { backgroundColor: ac.white, borderWidth: 3, borderColor: ac.segOff },
  labels: { flexDirection: 'row', gap: 6 },
  mid: { textAlign: 'center' },
  end: { flex: 1, minWidth: 0, textAlign: 'right' },
  toggle: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10 },
  quiet: { paddingHorizontal: 4 },
});
