import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Skeleton } from '@/components/ui/Skeleton';
import { T } from '@/screens/onboarding/kit';
import { byMonth, ymdOf } from '@/services/challengeBrowse';
import { GROUPS, groupRows, historyOf, invitesOf, type Group, type Invite, type InviteState } from '@/services/challengeInbox';
import { deny, type Done } from '@/services/challengeRules';
import { answerFitnessInvite, bindFitnessUser, useFitness } from '@/services/fitnessChallenges';
import { bindOpenUser } from '@/services/openChallenges';
import { answerPlayerChallenge } from '@/services/playerChallenges';
import { acceptTeamChallenge, allMyTeamChallenges, canManageResult, declineTeamChallenge, type ChallengeCategory, type TeamChallengeRow } from '@/services/teamChallenges';
import { useSession } from '@/state/session';
import { ch } from '@/theme';
import { Heavy } from './ChallengeSheet';
import { sportName } from './parts';
import { ChallengeRow, describeRow, openChallenge, TypeDot } from './rowLabels';
import { Btn, ChipRow, Choice, Empty, Muted, Navy, Pick, Pill, Row, Rows, Section, Seg, useRun } from './ui';

type Cat = ChallengeCategory | 'all';
const CATS: { key: Cat; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'team', label: 'Teams' },
  { key: 'player', label: 'Players' },
  { key: 'open', label: 'Open' },
  { key: 'fitness', label: 'Fitness' },
];
const CatChips = ({ value, onChange }: { value: Cat; onChange: (c: Cat) => void }) => (
  <ChipRow>
    {CATS.map((c) => (
      <Choice key={c.key} label={c.label} on={c.key === value} onPress={() => onChange(c.key)} />
    ))}
  </ChipRow>
);

/** Every challenge of the player, all four types; refreshed whenever the page comes back into view. */
export function useMyRows() {
  const { user, isGuest } = useSession();
  const fitness = useFitness();
  const [rows, setRows] = useState<TeamChallengeRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const reload = useCallback(async () => {
    const who = isGuest ? null : user;
    bindOpenUser(who);
    await bindFitnessUser(who);
    try {
      setRows(await allMyTeamChallenges());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [user, isGuest]);
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );
  return { rows, failed, reload, fitness, meId: user?.id ?? '', today: ymdOf(new Date()) };
}
type Data = ReturnType<typeof useMyRows>;

function Waiting({ d, children }: { d: Data; children: (rows: TeamChallengeRow[]) => React.ReactNode }) {
  if (d.failed && !d.rows) return <Empty icon="cloud-offline-outline" title="Could not load your challenges" text="Check your connection and try again." action="Try again" onAction={d.reload} />;
  if (!d.rows)
    return (
      <View style={st.gap}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} width="100%" height={72} r={16} />
        ))}
      </View>
    );
  return <>{children(d.rows)}</>;
}

/** My challenges: needs you, waiting, active, upcoming, completed, cancelled. `focus` comes from "View in My challenges". */
export function MyTab({ d, focus }: { d: Data; focus?: { category: ChallengeCategory; id?: string } }) {
  const [cat, setCat] = useState<Cat>(focus?.category ?? 'all');
  const [group, setGroup] = useState<Group | undefined>();
  const [created, setCreated] = useState(false);
  const [sport, setSport] = useState<string | undefined>();
  const [all, setAll] = useState<Group[]>([]);
  return (
    <View style={st.page}>
      <View style={st.filters}>
        <CatChips value={cat} onChange={setCat} />
        <ChipRow>
          <Pick any="All statuses" title="Status" value={group} onChange={setGroup} options={GROUPS.map((g) => ({ v: g.key, label: g.label }))} />
          <Choice label="Created by me" on={created} onPress={() => setCreated((x) => !x)} />
          <Pick any="Any sport" title="Sport" value={sport} onChange={setSport} options={[...new Set((d.rows ?? []).map((r) => r.sport))].map((v) => ({ v, label: v === 'fitness' ? 'Fitness' : sportName(v) }))} />
        </ChipRow>
      </View>
      <Waiting d={d}>
        {(rows) => {
          const groups = groupRows(rows, { category: cat, group, created, sport });
          if (!groups.length) return <Empty icon="flash-outline" title="No challenges here yet" text="Start one from the Challenge page, or change the filters." />;
          return groups.map((g) => {
            const open = all.includes(g.key) || !!group || g.rows.some((r, i) => r.id === focus?.id && i > 3);
            return (
              <Section key={g.key} title={g.label} right={<Muted>{g.rows.length}</Muted>}>
                <Rows>
                  {g.rows.slice(0, open ? undefined : 4).map((r) => (
                    <ChallengeRow key={r.id} r={r} today={d.today} on={r.id === focus?.id} />
                  ))}
                </Rows>
                {!open && g.rows.length > 4 && <Btn small kind="grey" label={`Show all ${g.rows.length}`} onPress={() => setAll((x) => [...x, g.key])} a11y={`Show all ${g.rows.length}: ${g.label}`} />}
              </Section>
            );
          });
        }}
      </Waiting>
    </View>
  );
}

const STATES: { key: InviteState; label: string }[] = [
  { key: 'pending', label: 'Pending' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'declined', label: 'Declined' },
];
const toDone = (r: Awaited<ReturnType<typeof acceptTeamChallenge>>): Done<unknown> => (r.ok ? r : deny(r.reason === 'not-allowed' ? 'not_allowed' : 'changed', r.reason === 'not-allowed' ? 'Only a captain or admin can answer.' : 'This challenge has already changed.'));

export function InvitationsTab({ d }: { d: Data }) {
  const { user } = useSession();
  const [way, setWay] = useState<'received' | 'sent'>('received');
  const [state, setState] = useState<InviteState>('pending');
  const { busy, run } = useRun();
  const list = d.rows ? invitesOf(d.rows, d.fitness.challenges, d.meId, describeRow) : [];
  const shown = list.filter((i) => i.way === way && i.state === state);
  const answer = (i: Invite, yes: boolean) => {
    if (!user) return;
    const call = (): Promise<Done<unknown>> =>
      i.category === 'player' ? answerPlayerChallenge(user, i.id, yes) : i.category === 'fitness' && d.fitness.challenges.some((c) => c.id === i.id) ? answerFitnessInvite(user, i.id, yes) : (yes ? acceptTeamChallenge : declineTeamChallenge)(i.id).then(toDone);
    run(i.key, call, () => d.reload(), yes ? 'Accepted. See it in My challenges.' : 'Invitation declined');
  };
  return (
    <View style={st.page}>
      <View style={st.filters}>
        <Seg
          label="Invitations"
          value={way}
          onChange={setWay}
          items={[
            { key: 'received', label: 'Received' },
            { key: 'sent', label: 'Sent' },
          ]}
        />
        <ChipRow>
          {STATES.map((x) => {
            const n = list.filter((i) => i.way === way && i.state === x.key).length;
            return <Choice key={x.key} label={n ? `${x.label} ${n}` : x.label} on={state === x.key} onPress={() => setState(x.key)} />;
          })}
        </ChipRow>
      </View>
      <Waiting d={d}>
        {() =>
          !shown.length ? (
            <Empty icon="mail-outline" title={state === 'pending' ? 'Nothing is waiting' : `None ${state}`} text={way === 'received' ? 'When someone challenges you, it shows here.' : 'Challenges you send show here until they are answered.'} />
          ) : way === 'received' && state === 'pending' ? (
            shown.map((i) => {
              const may = !i.row || canManageResult(i.row);
              return (
                <Rows key={i.key}>
                  <Row left={<TypeDot type={i.category} />} title={i.title} sub={i.sub} onPress={() => openChallenge(i.id)} />
                  <View style={st.answer}>
                    {may ? (
                      <>
                        <Btn small flex kind="grey" label="Decline" onPress={() => answer(i, false)} disabled={busy === i.key} a11y={`Decline: ${i.title}`} />
                        <Btn small flex label="Accept" onPress={() => answer(i, true)} disabled={busy === i.key} a11y={`Accept: ${i.title}`} />
                      </>
                    ) : (
                      <Muted>Your captain or an admin answers this one.</Muted>
                    )}
                  </View>
                </Rows>
              );
            })
          ) : (
            <Rows>
              {shown.map((i) => (
                <Row key={i.key} left={<TypeDot type={i.category} />} title={i.title} sub={i.sub} onPress={() => openChallenge(i.id)} right={<Pill label={i.note ?? STATES.find((x) => x.key === i.state)!.label} tone={i.state === 'pending' ? 'wait' : i.state === 'accepted' ? 'ok' : 'plain'} />} />
              ))}
            </Rows>
          )
        }
      </Waiting>
    </View>
  );
}

export function HistoryTab({ d }: { d: Data }) {
  const [cat, setCat] = useState<Cat>('all');
  const [months, setMonths] = useState(2);
  return (
    <View style={st.page}>
      <CatChips value={cat} onChange={setCat} />
      <Waiting d={d}>
        {(rows) => {
          const h = historyOf(rows, cat);
          const groups = byMonth(h.done, d.today);
          return (
            <>
              <Navy style={st.stats}>
                {(
                  [
                    ['Played', h.played],
                    ['Won', h.won],
                    ['Lost', h.lost],
                    ['Draw', h.draw],
                  ] as const
                ).map(([label, n]) => (
                  <View key={label} style={st.stat} accessible accessibilityLabel={`${label}: ${n}`}>
                    <Heavy size={28} color={ch.neon}>
                      {n}
                    </Heavy>
                    <T size={13} w={600} color={ch.white}>
                      {label}
                    </T>
                  </View>
                ))}
              </Navy>
              {!groups.length && <Empty icon="trophy-outline" title="No finished challenges yet" text="Results show here once both sides have confirmed them." />}
              {groups.slice(0, months).map((g) => (
                <Section key={g.key} title={g.title} right={<Muted>{`${g.total} challenge${g.total === 1 ? '' : 's'}`}</Muted>}>
                  <Rows>
                    {g.data.map((r) => (
                      <ChallengeRow key={r.id} r={r} today={d.today} />
                    ))}
                  </Rows>
                </Section>
              ))}
              {groups.length > months && <Btn small kind="grey" label={`Show ${groups[months]!.title}`} onPress={() => setMonths((m) => m + 1)} />}
              <Btn small kind="text" label="Search and filter all history" onPress={() => router.push('/challenge-history')} />
            </>
          );
        }}
      </Waiting>
    </View>
  );
}

const st = StyleSheet.create({
  page: { gap: 22 },
  gap: { gap: 10 },
  filters: { gap: 10 },
  answer: { flexDirection: 'row', gap: 10, padding: 14, paddingTop: 10, alignItems: 'center' },
  stats: { flexDirection: 'row', paddingHorizontal: 8 },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
});
