import Ionicons from '@expo/vector-icons/Ionicons';
import * as Linking from 'expo-linking';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, View } from 'react-native';
import { clock, fill, pageSummary, shortDate, startsText } from '@/account/format';
import { tournamentSections, type TournamentEntry } from '@/account/lists';
import { dayKey } from '@/account/report';
import { useT } from '@/i18n';
import { MY_STATUS, organiserRow } from '@/organise/myTournaments';
import type { OrgTournamentSummary } from '@/organise/types';
import { StatusPill } from '@/screens/myTournaments/parts';
import { openTournament } from '@/screens/organise/organiserParts';
import { removeLabel, RemoveTournamentSheet } from '@/screens/organise/RemoveTournament';
import { loadMyTournamentsPage } from '@/services/account';
import type { SessionUser } from '@/services/auth.model';
import { useToast } from '@/state/toast';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { AccountPage, Btn, Card, Divider, EmptyBlock, SectionHead, usePageLoad } from './kit';
import { ActionCard, NextCard, StepsCard, Toggle } from './pageParts';
import { sportLabel, SportGlyph } from './SportsScreen';

const PLAYED_SHOWN = 2;
const ORGANISING_SHOWN = 3;
const findTournament = () => router.push('/(tabs)/tournaments');
const openEntry = (e: TournamentEntry) => router.push({ pathname: '/tournament/[id]', params: { id: e.tournamentId } });
const join = (...xs: (string | null | undefined | false)[]) => xs.filter(Boolean).join(' · ');

/** My Account › My Tournaments: one page, no tabs (board "AccountTourClear"). First the ones they organise, then the ones
 * they play in, in the order the player needs them. */
export function TournamentsScreen({ user }: { user: SessionUser }) {
  const { filter } = useLocalSearchParams<{ filter?: string }>();
  const { dict } = useT();
  const T = dict.account.tournaments;
  // Old `?filter=` links open the matching list in full.
  const [allPlayed, setAllPlayed] = useState(filter === 'completed');
  const [showWithdrawn, setShowWithdrawn] = useState(filter === 'withdrawn');
  const [removing, setRemoving] = useState<OrgTournamentSummary | null>(null);
  const [allOrganising, setAllOrganising] = useState(false);
  const load = usePageLoad(`tournaments.v2:${user.id}`, loadMyTournamentsPage);
  if (filter === 'organising') return <Redirect href="/profile/organisation" />;
  const today = dayKey(new Date());
  const entries = load.data?.entries ?? [];
  const organising = load.data?.organising ?? [];
  const organisingShown = allOrganising ? organising : organising.slice(0, ORGANISING_SHOWN);
  const s = tournamentSections(entries, today);
  const summary = pageSummary(dict.account, { coming: s.coming.length, action: s.action.length, waiting: s.waiting.length, played: s.played.length });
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
          {organising.length ? (
            <>
              <SectionHead title={T.organising} />
              <Card>
                {organisingShown.map((t, i) => (
                  <OrganisingRow key={t.id} t={t} today={today} last={i === organisingShown.length - 1 && organising.length <= ORGANISING_SHOWN} onRemove={() => setRemoving(t)} />
                ))}
                {organising.length > ORGANISING_SHOWN ? (
                  <Toggle label={allOrganising ? T.showLess : fill(T.organisingAll, { n: organising.length })} open={allOrganising} onPress={() => setAllOrganising(!allOrganising)} />
                ) : null}
              </Card>
            </>
          ) : null}

          {!next && s.action.length + s.waiting.length === 0 ? (
            <EmptyBlock icon="trophy-outline" title={organising.length ? T.emptyPlaying : T.empty} sub={T.emptySub} action={T.find} onAction={findTournament} />
          ) : null}

          {next ? (
            <>
              <SectionHead title={T.coming} />
              <NextCard
                date={next.startDate}
                title={next.name}
                lines={[join(sportLabel(next.sport), next.team), join(next.venue, next.time && clock(next.time))]}
                state={T.youreIn}
                starts={startsText(dict.account, next.startDate, today)}
                action={T.viewDetails}
                onPress={() => openEntry(next)}
              />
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
            <TodoCard key={e.id} e={e} today={today} />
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
          <RemoveTournamentSheet t={removing} onClose={() => setRemoving(null)} onDone={load.reload} />
        </>
      ) : null}
    </AccountPage>
  );
}

/** A tournament the player organises, with where it stands. Opens its form, its control page or its status. */
function OrganisingRow({ t, today, last, onRemove }: { t: OrgTournamentSummary; today: string; last: boolean; onRemove: () => void }) {
  const remove = removeLabel(t);
  const A = useT().dict.account;
  const { name, status } = organiserRow(t);
  const sub = join(shortDate(A, t.startDate, today), sportLabel(t.sport));
  return (
    <>
      <View>
        <Pressable onPress={() => openTournament(t)} accessibilityRole="button" accessibilityLabel={`${name}. ${sub}. ${MY_STATUS[status].label}`} style={({ pressed }) => [st.row, pressed && st.pressed]}>
          <SportTile id={t.sport} />
          <View style={st.flex}>
            <AT size={16} w={800} lh={1.25}>
              {name}
            </AT>
            <AT size={13} color={ac.text2} lh={1.35}>
              {sub}
            </AT>
            <View style={st.status}>
              <StatusPill s={status} />
            </View>
            {t.withdrawal ? (
              <AT size={13} w={600} color={ac.text2} lh={1.35} style={st.asked}>
                {A.tournaments.askedWithdraw}
              </AT>
            ) : null}
          </View>
          {remove ? <View style={st.removeRoom} /> : <Ionicons name="chevron-forward" size={18} color={ac.icon} />}
        </Pressable>
        {remove ? (
          <Pressable onPress={onRemove} accessibilityRole="button" accessibilityLabel={remove} hitSlop={8} style={({ pressed }) => [st.remove, pressed && st.pressed]}>
            <Ionicons name="close" size={18} color={ac.navy} />
          </Pressable>
        ) : null}
      </View>
      {last ? null : <Divider />}
    </>
  );
}

function LaterRow({ e, today, last }: { e: TournamentEntry; today: string; last: boolean }) {
  const A = useT().dict.account;
  const sub = join(shortDate(A, e.startDate, today), sportLabel(e.sport), startsText(A, e.startDate, today));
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

/** What to do, and the one button that does it. */
function TodoCard({ e, today }: { e: TournamentEntry; today: string }) {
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
    <ActionCard
      left={
        <View style={st.warn} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Ionicons name="warning-outline" size={22} color={ac.red} />
        </View>
      }
      title={e.name}
      sub={join(sportLabel(e.sport), shortDate(A, e.startDate, today), e.team)}
      todo={todo}
      more={more}
    >
      {e.squad ? (
        <Btn label={T.addPlayers} a11y={`${T.addPlayers}, ${e.name}`} icon="person-add-outline" onPress={invite} />
      ) : (
        <Btn label={T.findAnother} onPress={findTournament} />
      )}
    </ActionCard>
  );
}

/** Sent → being checked → confirmed. */
function WaitingCard({ e, today }: { e: TournamentEntry; today: string }) {
  const A = useT().dict.account;
  const T = A.tournaments;
  const on = e.waitingOn ?? 'organiser';
  return (
    <StepsCard
      title={e.name}
      sub={join(sportLabel(e.sport), shortDate(A, e.startDate, today), e.team)}
      steps={[T.steps.sent, T.steps[on], T.steps.confirmed]}
      a11y={fill(T.stepsA11y, { step: T.steps[on] })}
      note={T.waitNote[on]}
    />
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
  <View style={st.flex}>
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

const st = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  status: { flexDirection: 'row', marginTop: 6 },
  asked: { marginTop: 4 },
  removeRoom: { width: 32 },
  remove: { position: 'absolute', right: 0, top: 12, width: 32, height: 32, borderRadius: 16, backgroundColor: ac.tint, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.75 },
  row: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  tile: { width: 42, height: 42, borderRadius: 14, backgroundColor: ac.navy, alignItems: 'center', justifyContent: 'center' },
  warn: { width: 42, height: 42, borderRadius: 14, backgroundColor: ac.redTint, alignItems: 'center', justifyContent: 'center' },
});
