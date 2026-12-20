import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { MATCH_STATUS_LABEL, OFFICIALS, sportConfig, type MatchStatus, type OfficialRole } from '@/organise/config';
import type { Entry, EntryPlayer, Match, OpsView } from '@/organise/types';
import { T } from '@/screens/onboarding/kit';
import { Btn, Card, EmptyNote, ErrorNote, Loading, Pill, sq, SubHeader } from '@/screens/squad/kit';
import { errorText, organise } from '@/services/organise';
import { useToast } from '@/state/toast';
import { HeaderMenu } from '@/screens/support/parts';
import { Banner, DateField, inr, Input, KV, NumberInput, pickFile, Segments, Select, TournamentStatusPill, useOrganiseSession } from './kit';
import { MatchRow, sideName, TableView } from './matchParts';
import { PlayersEditor } from './PublicTournamentScreen';

type Tab = 'overview' | 'entries' | 'matches' | 'table' | 'media';
const TABS: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'entries', label: 'Entries' },
  { id: 'matches', label: 'Matches' },
  { id: 'table', label: 'Table' },
  { id: 'media', label: 'Media' },
];

/** /organise/manage/[id]: running a published tournament (entries, fixtures, matches, results, media, updates). */
export function OpsScreen() {
  const dockSpace = useTabBarSpace();
  const { id } = useLocalSearchParams<{ id: string }>();
  useOrganiseSession();
  const toast = useToast();
  const [v, setV] = useState<OpsView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('overview');
  const [busy, setBusy] = useState<string | null>(null);
  const [match, setMatch] = useState<Match | null>(null);
  const [squadOf, setSquadOf] = useState<Entry | null>(null);

  const load = useCallback(() => {
    organise
      .getOps(id)
      .then(setV)
      .catch((e) => setError(errorText(e)));
  }, [id]);
  useFocusEffect(load);

  const run = async (key: string, fn: () => Promise<unknown>, done: string) => {
    setBusy(key);
    try {
      await fn();
      toast.show(done);
      load();
      return true;
    } catch (e) {
      toast.show(errorText(e));
      return false;
    } finally {
      setBusy(null);
    }
  };

  if (error || !v)
    return (
      <View style={styles.root}>
        <SubHeader title="Manage" onBack={() => router.back()} />
        <View style={styles.body}>{error ? <ErrorNote text={error} onRetry={load} /> : <Loading />}</View>
      </View>
    );

  const t = v.tournament;
  const canManage = t.permissions.includes('create_tournament');
  const names = Object.fromEntries(v.entries.map((e) => [e.id, e.name]));
  const pending = v.entries.filter((e) => e.status === 'pending').length;
  const rounds = [...new Set(v.matches.map((m) => m.roundLabel))];

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <SubHeader
        tabs
        title={t.basics.name}
        sub="Tournament operations"
        onBack={() => router.back()}
        right={
          <View style={styles.headRight}>
            <TournamentStatusPill s={t.status} phase={t.phase} />
            <HeaderMenu about={{ type: 'tournament', id: t.id, label: t.basics.name }} />
          </View>
        }
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabsScroll} contentContainerStyle={styles.tabs} accessibilityRole="tablist">
        {TABS.map((x) => (
          <Pressable
            key={x.id}
            onPress={() => setTab(x.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === x.id }}
            style={[styles.tab, tab === x.id && styles.tabOn]}
          >
            <T size={13} w={tab === x.id ? 800 : 600} color={sq.navy}>
              {x.label}
            </T>
            {x.id === 'entries' && pending ? (
              <View style={styles.count}>
                <T size={11} w={900} color={sq.white}>
                  {pending}
                </T>
              </View>
            ) : null}
          </Pressable>
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: dockSpace }]} keyboardShouldPersistTaps="handled">
        {t.status !== 'published' ? <Banner title="Not published yet" body="Registrations, fixtures and results open once the tournament is published." /> : null}

        {tab === 'overview' && <Overview v={v} busy={busy} run={run} canManage={canManage} />}

        {tab === 'entries' &&
          (v.entries.length ? (
            v.entries.map((e) => (
              <EntryCard
                key={e.id}
                e={e}
                fee={t.registration.feeType === 'paid' ? t.registration.fee : 0}
                locked={v.matches.length > 0}
                canManage={canManage}
                busy={busy}
                run={run}
                tid={t.id}
                onSquad={() => setSquadOf(e)}
              />
            ))
          ) : (
            <EmptyNote title="No registrations yet" body="Share the tournament page: teams register there." />
          ))}

        {tab === 'matches' && (
          <>
            {canManage && !v.matches.some((m) => m.summary !== 'Bye' && (m.status === 'completed' || m.status === 'live')) ? (
              <Card style={styles.gap8}>
                <T size={13.5} color={sq.text} lh={19}>
                  {v.matches.length
                    ? 'Fixtures are out. You can rebuild them until the first match is played.'
                    : `Build the ${t.format.type.replace('_', ' ')} fixtures from the ${v.analytics.entries.approved} approved entries.`}
                </T>
                <Btn
                  icon="git-network-outline"
                  label={v.matches.length ? 'Rebuild fixtures' : 'Generate fixtures'}
                  onPress={() => run('gen', () => organise.generateFixtures(t.id), 'Fixtures published to the teams')}
                  busy={busy === 'gen'}
                />
              </Card>
            ) : null}
            {rounds.map((r) => (
              <View key={r} style={styles.gap8}>
                <T size={13} w={800} color={sq.muted} upper em={0.06}>
                  {r}
                </T>
                {v.matches
                  .filter((m) => m.roundLabel === r)
                  .map((m) => (
                    <MatchRow key={m.id} m={m} names={names} sport={t.basics.sport} onPress={canManage && m.summary !== 'Bye' ? () => setMatch(m) : undefined} />
                  ))}
              </View>
            ))}
          </>
        )}

        {tab === 'table' &&
          (v.table.length ? (
            <TableView table={v.table} sport={t.basics.sport} />
          ) : (
            <EmptyNote title="No table for this format yet" body="Knockout tournaments show results by round in Matches." />
          ))}

        {tab === 'media' && <MediaTab v={v} busy={busy} run={run} canManage={canManage} />}
      </ScrollView>

      {match ? <MatchSheet m={match} v={v} names={names} onClose={() => setMatch(null)} run={run} busy={busy} /> : null}
      {squadOf ? <SquadEditSheet e={squadOf} onClose={() => setSquadOf(null)} run={run} busy={busy} /> : null}
      <AppDock />
    </View>
  );
}

type Run = (key: string, fn: () => Promise<unknown>, done: string) => Promise<boolean>;

function Stat({ k, v, sub }: { k: string; v: string; sub?: string }) {
  return (
    <View style={styles.stat}>
      <T size={11} w={800} color={sq.muted} upper em={0.05} numberOfLines={1}>
        {k}
      </T>
      <T size={20} w={900} color={sq.text}>
        {v}
      </T>
      {sub ? (
        <T size={11.5} color={sq.muted} numberOfLines={1}>
          {sub}
        </T>
      ) : null}
    </View>
  );
}

function Overview({ v, busy, run, canManage }: { v: OpsView; busy: string | null; run: Run; canManage: boolean }) {
  const [text, setText] = useState('');
  const a = v.analytics;
  const t = v.tournament;
  const maxDay = Math.max(1, ...a.byDay.map((d) => d.count));
  return (
    <>
      <View style={styles.grid}>
        <Stat k="Teams in" v={`${a.entries.approved}/${t.format.maxTeams}`} sub={`${a.fillRate}% full`} />
        <Stat k="Waiting" v={String(a.entries.pending)} sub="to approve" />
        <Stat k="Fees" v={t.registration.feeType === 'free' ? 'Free' : inr(a.feeCollected)} sub={t.registration.feeType === 'free' ? 'no entry fee' : `${a.paid} paid`} />
        <Stat k="Matches" v={`${a.matches.completed}/${a.matches.total}`} sub={a.matches.live ? `${a.matches.live} live now` : `${a.matches.remaining} to play`} />
        <Stat
          k={`Avg ${sportConfig(t.basics.sport)?.scoring.unit ?? 'score'}`}
          v={a.avgScore === null ? '—' : String(a.avgScore)}
          sub={a.topScore ? `Top ${a.topScore.value}: ${a.topScore.by}` : 'per side'}
        />
        <Stat k="MM services" v={String(a.services.confirmed)} sub={`${a.services.open} open · ${inr(a.services.quoted)}`} />
      </View>
      <View style={styles.bar}>
        <View style={[styles.barFill, { width: `${a.fillRate}%` }]} />
      </View>
      {a.byDay.length ? (
        <Card style={styles.gap8}>
          <T size={13} w={800} color={sq.text}>
            Registrations by day
          </T>
          <View style={styles.chart} accessibilityLabel={a.byDay.map((d) => `${d.day}: ${d.count}`).join(', ')}>
            {a.byDay.slice(-14).map((d) => (
              <View key={d.day} style={styles.chartCol}>
                <View style={[styles.chartBar, { height: 8 + (d.count / maxDay) * 56 }]} />
                <T size={10} color={sq.muted}>
                  {d.day.slice(8)}
                </T>
              </View>
            ))}
          </View>
        </Card>
      ) : null}
      {a.openComplaints ? (
        <Banner
          tone="red"
          icon="flag"
          title={`${a.openComplaints} report${a.openComplaints > 1 ? 's' : ''} with Mera Maidaan`}
          body="MM reviews reports from players and may contact you."
        />
      ) : null}

      <Card style={styles.gap8}>
        <T size={13} w={800} color={sq.text}>
          Announcements
        </T>
        {canManage ? (
          <>
            <Input label="New announcement" multiline value={text} onChange={setText} hint="Sent to every confirmed team." />
            <Btn
              small
              icon="megaphone"
              label="Post"
              disabled={text.trim().length < 5}
              busy={busy === 'ann'}
              onPress={async () => {
                if (await run('ann', () => organise.postAnnouncement(t.id, text), 'Announcement sent')) setText('');
              }}
            />
          </>
        ) : null}
        {v.announcements.map((x) => (
          <View key={x.id} style={styles.ann}>
            <T size={13.5} color={sq.text} lh={19}>
              {x.text}
            </T>
            <T size={11.5} color={sq.muted}>
              {new Date(x.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} · {x.by}
            </T>
          </View>
        ))}
      </Card>
      <View style={styles.actions}>
        <Btn small kind="outline" icon="briefcase-outline" label="MM services" onPress={() => router.push({ pathname: '/organise/tournament/[id]', params: { id: t.id } })} />
        <Btn small kind="outline" icon="eye-outline" label="Public page" onPress={() => router.push({ pathname: '/tournament/[id]', params: { id: t.id } })} />
      </View>
    </>
  );
}

function EntryCard({
  e,
  fee,
  locked,
  canManage,
  busy,
  run,
  tid,
  onSquad,
}: {
  e: Entry;
  fee: number;
  locked: boolean;
  canManage: boolean;
  busy: string | null;
  run: Run;
  tid: string;
  onSquad: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const tone = e.status === 'approved' ? 'green' : e.status === 'pending' ? 'amber' : 'red';
  return (
    <Card style={styles.gap8}>
      <Pressable onPress={() => setOpen((x) => !x)} style={styles.row} accessibilityRole="button" accessibilityState={{ expanded: open }}>
        <View style={styles.flex}>
          <T size={15} w={800} color={sq.text}>
            {e.name}
          </T>
          <T size={12.5} color={sq.muted}>
            {e.kind === 'individual' ? 'Individual' : `${e.players.length} players`} · {e.captainName} · {e.phone}
            {e.group ? ` · Group ${e.group}` : ''}
          </T>
        </View>
        <Pill label={e.status[0]!.toUpperCase() + e.status.slice(1)} tone={tone} />
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={sq.muted} />
      </Pressable>
      {fee && e.status === 'approved' ? (
        <View style={styles.row}>
          <T size={12.5} color={e.paid ? sq.green : sq.amber} style={styles.flex}>
            {e.paid ? `Fee ${inr(fee)} received` : `Fee ${inr(fee)} not received`}
          </T>
          {canManage ? (
            <Btn
              small
              kind="ghost"
              label={e.paid ? 'Mark unpaid' : 'Mark paid'}
              onPress={() => run(`${e.id}pay`, () => organise.markEntryPaid(tid, e.id, !e.paid), 'Updated')}
              busy={busy === `${e.id}pay`}
            />
          ) : null}
        </View>
      ) : null}
      {open ? (
        <View style={styles.gap8}>
          {e.players.map((p, i) => (
            <T key={i} size={13} color={sq.text}>
              {i + 1}. {p.name}
              {p.role ? ` · ${p.role}` : ''}
            </T>
          ))}
          {canManage && (e.status === 'approved' || e.status === 'pending') ? <Btn small kind="outline" icon="create-outline" label="Edit squad" onPress={onSquad} /> : null}
        </View>
      ) : null}
      {canManage && e.status === 'pending' && !locked ? (
        <>
          <Input label="Note (needed to reject)" value={note} onChange={setNote} />
          <View style={styles.actions}>
            <Btn
              small
              label="Approve"
              icon="checkmark"
              onPress={() => run(`${e.id}ok`, () => organise.reviewEntry(tid, e.id, 'approve'), `${e.name} approved`)}
              busy={busy === `${e.id}ok`}
            />
            <Btn
              small
              kind="danger"
              label="Reject"
              onPress={() => run(`${e.id}no`, () => organise.reviewEntry(tid, e.id, 'reject', note), `${e.name} rejected`)}
              busy={busy === `${e.id}no`}
            />
          </View>
        </>
      ) : null}
    </Card>
  );
}

function SquadEditSheet({ e, onClose, run, busy }: { e: Entry; onClose: () => void; run: Run; busy: string | null }) {
  const [list, setList] = useState<EntryPlayer[]>(e.players);
  return (
    <BottomSheet visible onClose={onClose} title={`${e.name}: squad`}>
      <ScrollView style={styles.sheet} contentContainerStyle={styles.gap12} keyboardShouldPersistTaps="handled">
        <PlayersEditor players={list} onChange={setList} min={1} max={30} />
        <Btn label="Save squad" busy={busy === 'squad'} onPress={async () => (await run('squad', () => organise.updateSquad(e.id, list), 'Squad saved')) && onClose()} />
      </ScrollView>
    </BottomSheet>
  );
}

const EDITABLE_STATUS: MatchStatus[] = ['scheduled', 'upcoming', 'postponed', 'cancelled'];
function MatchSheet({ m, v, names, onClose, run, busy }: { m: Match; v: OpsView; names: Record<string, string>; onClose: () => void; run: Run; busy: string | null }) {
  const t = v.tournament;
  const scoring = sportConfig(t.basics.sport)!.scoring;
  const [date, setDate] = useState(m.date);
  const [time, setTime] = useState(m.time);
  const [venueId, setVenueId] = useState(m.venueId ?? '');
  const [status, setStatus] = useState<MatchStatus>(m.status === 'live' || m.status === 'completed' ? 'scheduled' : m.status);
  const [referee, setReferee] = useState(m.referee ?? '');
  const [scorer, setScorer] = useState(m.scorer ?? '');
  const [liveH, setLiveH] = useState(m.live?.home ?? '0');
  const [liveA, setLiveA] = useState(m.live?.away ?? '0');
  const [liveNote, setLiveNote] = useState(m.live?.note ?? '');
  const [home, setHome] = useState(m.score?.home ?? 0);
  const [away, setAway] = useState(m.score?.away ?? 0);
  const [homeOvers, setHomeOvers] = useState(String(m.score?.homeOvers ?? ''));
  const [awayOvers, setAwayOvers] = useState(String(m.score?.awayOvers ?? ''));
  const [winner, setWinner] = useState<string>(m.winnerId ?? '');
  const [summary, setSummary] = useState(m.summary);
  const [market, setMarket] = useState<OfficialRole | null>(null);
  const h = sideName(names, m.homeId);
  const a = sideName(names, m.awayId);
  const result = (confirm: boolean) =>
    run(
      confirm ? 'confirm' : 'result',
      () =>
        organise.recordResult(t.id, m.id, {
          score: { home, away, homeOvers: scoring.overs ? Number(homeOvers) : null, awayOvers: scoring.overs ? Number(awayOvers) : null },
          winnerId: winner || null,
          summary,
          confirm,
        }),
      confirm ? 'Result confirmed' : 'Result saved as provisional',
    ).then((ok) => ok && onClose());
  const refRole: OfficialRole = t.basics.sport === 'cricket' ? 'umpire' : 'referee';
  return (
    <BottomSheet visible onClose={onClose} title={`${m.code} · ${h} v ${a}`}>
      <ScrollView style={styles.sheet} contentContainerStyle={styles.gap12} keyboardShouldPersistTaps="handled">
        {m.status !== 'completed' ? (
          <Card style={styles.gap8}>
            <T size={13} w={800} color={sq.text}>
              Schedule
            </T>
            <DateField label="Date" value={date} min={t.schedule.startDate} max={t.schedule.endDate > date ? t.schedule.endDate : date} onChange={setDate} />
            <Input label="Time (24 h)" value={time} onChange={setTime} placeholder="07:00" />
            <Select label="Venue" value={venueId} options={t.venues.map((x) => ({ label: x.name, v: x.venueId }))} onChange={setVenueId} />
            <Segments label="Status" value={status} options={EDITABLE_STATUS.map((s) => ({ label: MATCH_STATUS_LABEL[s], v: s }))} onChange={setStatus} />
            <Input label={refRole === 'umpire' ? 'Umpire' : 'Referee'} value={referee} onChange={setReferee} />
            <Input label="Scorer" value={scorer} onChange={setScorer} />
            <View style={styles.actions}>
              <Btn small kind="outline" icon="storefront-outline" label={`Book ${refRole}`} onPress={() => setMarket(refRole)} />
              <Btn small kind="outline" icon="storefront-outline" label="Book scorer" onPress={() => setMarket('scorer')} />
            </View>
            <Btn
              label="Save schedule"
              busy={busy === 'sched'}
              onPress={() =>
                run(
                  'sched',
                  () => organise.updateMatch(t.id, m.id, { date, time, venueId: venueId || null, status: m.status === 'live' ? undefined : status, referee, scorer }),
                  'Match updated',
                ).then((ok) => ok && onClose())
              }
            />
          </Card>
        ) : null}

        {m.status !== 'completed' && m.status !== 'cancelled' ? (
          <Card style={styles.gap8}>
            <T size={13} w={800} color={sq.text}>
              Live score
            </T>
            <View style={styles.two}>
              <View style={styles.flex}>
                <Input label={h} value={liveH} onChange={setLiveH} />
              </View>
              <View style={styles.flex}>
                <Input label={a} value={liveA} onChange={setLiveA} />
              </View>
            </View>
            <Input label="Note" value={liveNote} onChange={setLiveNote} placeholder={scoring.overs ? '2nd innings · 6.2 overs' : '2nd half · 12′'} />
            <Btn
              kind="navy"
              icon="radio"
              label={m.status === 'live' ? 'Update live score' : 'Start live scoring'}
              busy={busy === 'live'}
              onPress={() => run('live', () => organise.updateLiveScore(t.id, m.id, { home: liveH, away: liveA, note: liveNote }), 'Live score updated')}
            />
          </Card>
        ) : null}

        <Card style={styles.gap8}>
          <T size={13} w={800} color={sq.text}>
            Result
          </T>
          {m.status === 'completed' && !m.confirmed ? <Banner title="Provisional" body="It isn’t on the table until you confirm it." /> : null}
          <View style={styles.two}>
            <View style={styles.flex}>
              <NumberInput label={`${h} (${scoring.unit})`} value={home} onChange={setHome} />
            </View>
            <View style={styles.flex}>
              <NumberInput label={`${a} (${scoring.unit})`} value={away} onChange={setAway} />
            </View>
          </View>
          {scoring.overs ? (
            <View style={styles.two}>
              <View style={styles.flex}>
                <Input label="Overs faced" value={homeOvers} onChange={setHomeOvers} keyboardType="decimal-pad" placeholder="10" />
              </View>
              <View style={styles.flex}>
                <Input label="Overs faced" value={awayOvers} onChange={setAwayOvers} keyboardType="decimal-pad" placeholder="9.4" />
              </View>
            </View>
          ) : null}
          <Select
            label="Winner"
            value={winner}
            options={[{ label: 'From the score', v: '' }, ...(m.homeId ? [{ label: h, v: m.homeId }] : []), ...(m.awayId ? [{ label: a, v: m.awayId }] : [])]}
            onChange={setWinner}
            hint={m.stage === 'knockout' || !scoring.draws ? 'Level scores need a winner (tie-breaker, super over, penalties).' : 'Leave it to the score; level scores are a draw.'}
          />
          <Input label="Match summary" multiline value={summary} onChange={setSummary} />
          <View style={styles.actions}>
            <Btn small kind="outline" label="Save provisional" busy={busy === 'result'} onPress={() => result(false)} />
            <Btn small label="Save & confirm" icon="checkmark-done" busy={busy === 'confirm'} onPress={() => result(true)} />
          </View>
        </Card>
      </ScrollView>
      {market ? <Marketplace role={market} sport={t.basics.sport} tid={t.id} matchId={m.id} onClose={() => setMarket(null)} run={run} busy={busy} /> : null}
    </BottomSheet>
  );
}

/** Referee marketplace: MM-verified officials for the sport; booking goes to MM as a service request. */
function Marketplace({
  role,
  sport,
  tid,
  matchId,
  onClose,
  run,
  busy,
}: {
  role: OfficialRole;
  sport: string;
  tid: string;
  matchId: string | null;
  onClose: () => void;
  run: Run;
  busy: string | null;
}) {
  const list = OFFICIALS.filter((o) => o.role === role && o.sports.includes(sport));
  return (
    <BottomSheet visible onClose={onClose} title={`Book a ${role}`}>
      <ScrollView style={styles.sheet} contentContainerStyle={styles.gap8}>
        <T size={12.5} color={sq.muted} lh={17}>
          MM-verified officials. MM confirms availability and sends a quotation; they’re put on the match once assigned.
        </T>
        {list.length ? (
          list.map((o) => (
            <Card key={o.id} style={styles.row}>
              <View style={styles.flex}>
                <T size={14.5} w={800} color={sq.text}>
                  {o.name}
                </T>
                <T size={12.5} color={sq.muted}>
                  ★ {o.rating} · {o.matches} matches · {o.area} · {o.languages.join(', ')}
                </T>
                <T size={12.5} w={700} color={sq.text}>
                  From {inr(o.rate)} / day
                </T>
              </View>
              <Btn
                small
                label="Book"
                busy={busy === o.id}
                onPress={() => run(o.id, () => organise.bookOfficial(tid, o.id, matchId), `Request sent to MM for ${o.name}`).then((ok) => ok && onClose())}
              />
            </Card>
          ))
        ) : (
          <EmptyNote title="No officials for this sport yet" />
        )}
      </ScrollView>
    </BottomSheet>
  );
}

function MediaTab({ v, busy, run, canManage }: { v: OpsView; busy: string | null; run: Run; canManage: boolean }) {
  const t = v.tournament;
  const [kind, setKind] = useState<'photo' | 'highlight' | 'stream'>('highlight');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const add = async () => {
    if (await run('media', () => organise.addMedia(t.id, { kind, title, url }), 'Added to the tournament page')) {
      setTitle('');
      setUrl('');
    }
  };
  return (
    <>
      {canManage ? (
        <Card style={styles.gap8}>
          <Segments
            label="Add"
            value={kind}
            options={[
              { label: 'Highlights', v: 'highlight' },
              { label: 'Photo', v: 'photo' },
              { label: 'Live stream', v: 'stream' },
            ]}
            onChange={setKind}
          />
          <Input label="Title" value={title} onChange={setTitle} />
          {kind === 'photo' ? (
            <Btn
              small
              kind="outline"
              icon="image-outline"
              label={url ? 'Photo picked' : 'Pick a photo'}
              onPress={async () => {
                const f = await pickFile('image');
                if (f) setUrl(f.uri);
              }}
            />
          ) : (
            <Input label="Link (https)" value={url} onChange={setUrl} placeholder="https://youtube.com/…" />
          )}
          <Btn label="Add" onPress={add} busy={busy === 'media'} disabled={!url} />
          <T size={12} color={sq.muted}>
            Need a photographer, highlights or a stream? Request them as MM services.
          </T>
        </Card>
      ) : null}
      {v.media.length ? (
        v.media.map((x) => (
          <Card key={x.id} style={styles.row}>
            <Ionicons name={x.kind === 'stream' ? 'videocam' : x.kind === 'photo' ? 'image' : 'play-circle'} size={22} color={x.kind === 'stream' ? sq.red : sq.navy} />
            <View style={styles.flex}>
              <T size={14} w={700} color={sq.text}>
                {x.title}
              </T>
              <T size={12} color={sq.muted} numberOfLines={1}>
                {x.by} · {x.url}
              </T>
            </View>
            {canManage ? (
              <Btn
                small
                kind="ghost"
                icon="trash-outline"
                label=""
                accessibilityLabel={`Remove ${x.title}`}
                onPress={() => run(x.id, () => organise.removeMedia(t.id, x.id), 'Removed')}
              />
            ) : null}
          </Card>
        ))
      ) : (
        <EmptyNote title="No media yet" />
      )}
      <KV k="Shown on" v="the public tournament page (Media and Results)" />
    </>
  );
}

const styles = StyleSheet.create({
  headRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  root: { flex: 1, backgroundColor: sq.page },
  body: { padding: 18, gap: 12 },
  flex: { flex: 1, minWidth: 0 },
  gap8: { gap: 8 },
  gap12: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  two: { flexDirection: 'row', gap: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  // Never squeezed by the page below, or the tabs end up on the line. Same space above (from the title) and below.
  tabsScroll: { flexGrow: 0, flexShrink: 0, backgroundColor: sq.white, borderBottomWidth: 1, borderBottomColor: sq.border },
  tabs: { paddingHorizontal: 14, paddingBottom: 18, gap: 6 },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 13, borderRadius: 18, backgroundColor: sq.page },
  tabOn: { backgroundColor: sq.lime },
  count: { minWidth: 18, height: 18, borderRadius: 9, backgroundColor: sq.red, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: { width: '31%', flexGrow: 1, minWidth: 100, backgroundColor: sq.white, borderRadius: sq.radius, borderWidth: 1, borderColor: sq.border, padding: 10, gap: 2 },
  bar: { height: 8, borderRadius: 4, backgroundColor: '#E3E9F5', overflow: 'hidden' },
  barFill: { height: 8, backgroundColor: sq.lime },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 80 },
  chartCol: { alignItems: 'center', gap: 4, flex: 1 },
  chartBar: { width: '100%', maxWidth: 22, borderRadius: 4, backgroundColor: sq.navy },
  ann: { borderTopWidth: 1, borderTopColor: sq.border, paddingTop: 8, gap: 2 },
  sheet: { maxHeight: 600 },
});
