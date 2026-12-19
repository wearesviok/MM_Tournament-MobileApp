import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ComponentProps } from 'react';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MyAvatar } from '@/components/ui/MyAvatar';
import { Skeleton } from '@/components/ui/Skeleton';
import { T } from '@/screens/onboarding/kit';
import { useBadge } from '@/services/badges';
import { showStatus } from '@/services/challengeBrowse';
import { LIFECYCLE, matchStart, type Score } from '@/services/challengeLifecycle';
import {
  acceptTeamChallenge,
  canManageResult,
  challengeById,
  confirmResult,
  declineTeamChallenge,
  disputeResult,
  enterResult,
  formatOf,
  groundById,
  headToHead,
  isLateWithdrawal,
  myTeamById,
  removeTeamChallenge,
  stakesOf,
  standingOf,
  withdrawFromMatch,
  type TeamChallengeRow,
} from '@/services/teamChallenges';
import { haversineKm } from '@/services/tournaments';
import { squadErrorText, squadMessages } from '@/services/squads';
import { useJoin } from '@/state/join';
import { useLoginGate } from '@/state/loginGate';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { ch } from '@/theme';
import { openChat } from '../squad/actions';
import { useSquadSession } from '../squad/kit';
import { ShowPill } from './ChallengeHistoryScreen';
import { Heavy } from './ChallengeSheet';
import { fmtTime } from './logic';
import { DirLine } from './Direction';
import { isReceived, titleOf } from './MyChallengesCard';
import { sportName } from './parts';
import { ResultSheet, type ResultMode } from './ResultSheets';
import { placeOf, scoreText, shortDate, TeamCrest } from './TeamChallengeList';

const PAD = 18;
const HOUR = 3600000;
const BAR = { bar: true } as const;
const CAT: Record<TeamChallengeRow['category'], string> = { team: 'Team', player: 'Player', open: 'Open', fitness: 'Fitness' };
const STEPS = ['Sent', 'Accepted', 'Matchday', 'Result', 'Verified'];
type Icon = ComponentProps<typeof Ionicons>['name'];

const ago = (ms: number) => {
  const h = Math.floor(ms / HOUR);
  // Non-breaking spaces: "12 h ago" never splits across lines.
  return h < 1 ? `${Math.max(1, Math.floor(ms / 60000))}\u00A0min` : h < 48 ? `${h}\u00A0h` : `${Math.floor(h / 24)}\u00A0days`;
};
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Fri 12 Dec, 9 PM" */
const whenLabel = (ts: number) => {
  const d = new Date(ts);
  const h = d.getHours();
  const m = d.getMinutes();
  return `${DOW[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}, ${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
};
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const initialsOf = (name?: string) =>
  (name ?? 'You')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

/** Steps done: Sent → Accepted → Matchday → Result → Verified. */
function stepsDone(r: TeamChallengeRow): number {
  switch (r.status) {
    case 'pending':
    case 'removed':
    case 'declined':
    case 'expired':
      return 1;
    case 'accepted':
    case 'cancelled':
      return 2;
    case 'withdrawn':
      return 2;
    case 'match_day':
    case 'live':
    case 'result_pending':
    case 'forfeit':
      return 3;
    case 'awaiting_confirm':
    case 'disputed':
      return 4;
    case 'completed':
      return 5;
  }
}

/**
 * Challenge details: match card (you vs them, points at stake, head to head), when / where /
 * who / format, the opponent's message, a 5-step progress line and a bottom action bar that
 * depends on the status (Accept / Decline, Remove, Directions + Withdraw, Check in, Rematch…).
 * Team challenges: only a captain or admin can act; other members see it read-only.
 */
export function ChallengeDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const narrow = useWindowDimensions().width < 360;
  const toast = useToast();
  const { requireAuth } = useLoginGate();
  useSquadSession();
  const { user } = useSession();
  const myBadge = useBadge(user?.id ?? 'me');
  const { centre } = useJoin();
  const [row, setRow] = useState<TeamChallengeRow | null | undefined>(undefined);
  const [now, setNow] = useState(0);
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState(false);
  const [dialog, setDialog] = useState<'remove' | 'withdraw' | null>(null);
  const [sheet, setSheet] = useState<ResultMode | null>(null);
  const [checkedIn, setCheckedIn] = useState(false);

  useEffect(() => {
    let alive = true;
    challengeById(String(id)).then((r) => {
      if (!alive) return;
      setNow(Date.now());
      setRow(r ?? null);
    });
    return () => {
      alive = false;
    };
  }, [id]);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/challenges'));
  /** Runs an action; on success updates the page and calls `ok`, else "already changed". */
  const run = async (p: Promise<{ ok: boolean; row?: TeamChallengeRow } | undefined>, ok: (r: TeamChallengeRow) => void) => {
    setBusy(true);
    const res = await p;
    setBusy(false);
    setDialog(null);
    setSheet(null);
    if (!res) return;
    if (res.row) setRow(res.row);
    setNow(Date.now());
    if (res.ok && res.row) ok(res.row);
    else toast.show('This challenge has already changed', undefined, BAR);
  };

  if (row === undefined || row === null) {
    return (
      <View style={styles.root}>
        <Header insets={insets.top} onBack={back} subtitle={row === null ? 'Not found' : ''} />
        <View style={styles.body}>
          {row === null ? (
            <T size={14} w={500} color={ch.muted} align="center">
              This challenge could not be found.
            </T>
          ) : (
            <>
              <Skeleton width="100%" height={220} r={22} />
              <Skeleton width="100%" height={200} r={18} />
            </>
          )}
        </View>
      </View>
    );
  }

  const today = ymd(new Date(now));
  const show = showStatus(row, today);
  const manage = canManageResult(row);
  const team = row.category === 'team' ? myTeamById(row.fromTeamId) : undefined;
  const meName = team?.short ?? 'You';
  const standing = row.category === 'team' ? standingOf(row.sport, row.opponent.id) : undefined;
  const stakes = stakesOf(row);
  const h2h = headToHead(row.opponent.id);
  const ground = groundById(row.groundId);
  const km = centre && ground && !row.place ? haversineKm(centre, ground) : undefined;
  const start = matchStart(row);
  const expiresAt = Math.min(row.createdAt + LIFECYCLE.pendingExpiryHours * HOUR, start);
  const sportLabel =
    row.category === 'fitness'
      ? row.activity === 'walking'
        ? 'Walking'
        : row.activity === 'running'
          ? 'Running'
          : row.activity === 'cycling'
            ? 'Cycling'
            : 'Fitness'
      : sportName(row.sport);
  const late = isLateWithdrawal(row, now);

  const helper = (() => {
    switch (row.status) {
      case 'pending':
        return isReceived(row) ? `Accept by ${whenLabel(expiresAt)} or it expires.` : `Expires in ${Math.max(1, Math.ceil((expiresAt - now) / HOUR))} h if there is no reply.`;
      case 'accepted':
      case 'match_day':
        return checkedIn ? "You're checked in. Have a great game!" : 'Check-in opens 1 h before.';
      case 'live':
        return `${row.progress ?? 'In progress'} · keep going!`;
      case 'result_pending':
        return row.enteredBy === 'them' ? 'Confirm or dispute their result within 24 h.' : 'The match is over: enter the result.';
      case 'awaiting_confirm':
        return `Waiting for ${row.opponent.short} to confirm · confirmed automatically after 24 h.`;
      case 'disputed':
        return 'Under review · an admin will decide.';
      case 'completed':
        return row.verified === 'auto' ? 'Confirmed automatically (no reply in 24 h).' : 'Verified by both captains.';
      case 'removed':
        return `Removed by you${row.withdrawnAt ? ` · ${whenLabel(row.withdrawnAt)}` : ''}.`;
      case 'withdrawn':
        return row.withdrawnBy === 'you' ? `You withdrew${row.lateWithdrawal ? ' (late withdrawal)' : ''}.` : `${row.opponent.short} withdrew.`;
      case 'declined':
        return isReceived({ ...row, status: 'pending' }) ? 'You declined this challenge.' : `${row.opponent.short} declined.`;
      case 'expired':
        return 'Expired · no reply in time.';
      case 'cancelled':
        return 'Cancelled by both teams.';
      case 'forfeit':
        return `${row.forfeitBy === 'us' ? 'You' : row.opponent.short} didn't turn up.`;
    }
  })();

  const openMaps = () =>
    ground ? Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${ground.lat},${ground.lng}`) : toast.show('The ground is not confirmed yet', undefined, BAR);
  const addToCalendar = () => {
    const s = new Date(start);
    const e = new Date(start + 2 * HOUR);
    const z = (d: Date) =>
      d
        .toISOString()
        .replace(/[-:]/g, '')
        .replace(/\.\d{3}/, '');
    const text = encodeURIComponent(`${titleOf(row)} · ${sportLabel}`);
    Linking.openURL(`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${text}&dates=${z(s)}/${z(e)}&location=${encodeURIComponent(placeOf(row))}`);
  };
  const checkIn = () => {
    if (now < start - HOUR) toast.show('Check-in opens 1 h before the start', undefined, BAR);
    else {
      setCheckedIn(true);
      toast.show('Checked in · see you on the ground', undefined, BAR);
    }
  };
  // Opens the chat that is also listed in Messages: the player, or the other team.
  const chat = () =>
    requireAuth('squad', async () => {
      if (opening) return;
      setOpening(true);
      try {
        const solo = row.category === 'player' || row.category === 'fitness';
        const c = await (solo ? squadMessages.openPlayer(row.opponent.id) : squadMessages.openOpponent(row.opponent));
        openChat(c.conversationId, c.title);
      } catch (e) {
        toast.show(squadErrorText(e), undefined, BAR);
      } finally {
        setOpening(false);
      }
    });
  const soon = (what: string) => toast.show(`${what} is coming soon`, undefined, BAR);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <Header
        insets={insets.top}
        onBack={back}
        subtitle={`${CAT[row.category]} challenge · ${sportLabel}`}
        received={show === 'pending' ? isReceived(row) : undefined}
        pill={<ShowPill s={show} />}
      />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: 140 + insets.bottom }]} showsVerticalScrollIndicator={false}>
        {/* Match card */}
        <View style={styles.match}>
          <View style={styles.sides}>
            <View style={styles.side}>
              <View style={styles.ring}>
                {team ? (
                  <TeamCrest id={team.id} name={team.name} initials={team.initials} size={60} onNavy />
                ) : user && !myBadge.logo && !myBadge.color ? (
                  <MyAvatar user={user} size={60} ring={null} />
                ) : (
                  <TeamCrest id={user?.id ?? 'me'} name={user?.name ?? 'You'} initials={initialsOf(user?.name)} size={60} onNavy />
                )}
              </View>
              <T size={14} w={700} color={ch.white} numberOfLines={1} align="center">
                {meName}
              </T>
              <T size={12} w={600} color={ch.mutedOnNavy}>
                You
              </T>
            </View>
            <View style={styles.vs}>
              <Heavy size={26} color={ch.neon} accessibilityLabel={row.status === 'completed' ? `Final score ${scoreText(row)}` : 'versus'}>
                {row.status === 'completed' && row.score ? scoreText(row) : 'VS'}
              </Heavy>
              <T size={12} w={600} color={ch.mutedOnNavy} align="center" numberOfLines={2}>
                {formatOf(row)}
              </T>
            </View>
            <View style={styles.side}>
              <TeamCrest id={row.opponent.id} name={row.opponent.name} initials={row.opponent.initials} size={60} onNavy />
              <T size={14} w={700} color={ch.white} numberOfLines={1} align="center">
                {row.opponent.short}
              </T>
              <T size={12} w={600} color={ch.mutedOnNavy} numberOfLines={1}>
                {standing ? `#${standing.rank} · ${standing.points.toLocaleString('en-IN')} pts` : row.category === 'team' ? 'Team' : 'Player'}
              </T>
            </View>
          </View>
          <View style={styles.tiles}>
            <MatchTile label="WIN" value={`+${stakes.pointsWin} pts`} lime />
            <MatchTile label="LOSS" value={`−${stakes.pointsLoss} pts`} />
            <MatchTile label={narrow ? 'H2H' : 'HEAD TO HEAD'} a11y="head to head" value={`${h2h.won} – ${h2h.lost}`} />
          </View>
        </View>

        {/* Info */}
        <View style={styles.card}>
          <Info icon="calendar-outline" label="When" text={`${row.category === 'fitness' ? 'Starts ' : ''}${shortDate(row.date, true)} · ${fmtTime(row.time)}`}>
            {row.status !== 'completed' && (
              <Pressable onPress={addToCalendar} accessibilityRole="link" hitSlop={6}>
                <T size={13} w={700} color={ch.text} style={styles.underline}>
                  Add to calendar
                </T>
              </Pressable>
            )}
          </Info>
          <Info
            icon="location-outline"
            label="Where"
            text={row.place ?? (ground ? `${ground.name} · ${ground.area}` : placeOf(row))}
            sub={km !== undefined ? `${km < 10 ? km.toFixed(1) : Math.round(km)} km away` : undefined}
          />
          <Info
            icon="person-outline"
            label={isReceived(row) || row.direction === 'received' ? 'Sent by' : 'Sent to'}
            text={`${row.opponent.name} · ${row.category === 'team' ? 'Captain' : 'Player'} · ${ago(now - row.createdAt)}\u00A0ago`}
          />
          <Info icon="list-outline" label="Format" text={formatOf(row)} last />
        </View>

        {!!row.message && (
          <View style={styles.message}>
            <T size={12} w={700} color={ch.muted} em={0.06}>
              MESSAGE FROM {row.opponent.short.toUpperCase()}
            </T>
            <T size={15} w={500} color={ch.text}>
              {row.message}
            </T>
          </View>
        )}

        {/* Progress */}
        <View style={styles.card}>
          <Progress done={stepsDone(row)} closed={['removed', 'declined', 'expired', 'withdrawn', 'cancelled', 'forfeit'].includes(row.status)} />
          <T size={13} w={500} color={ch.muted} style={styles.helper}>
            {helper}
          </T>
        </View>

        {row.status === 'completed' && (
          <View style={styles.verified}>
            <Ionicons name="checkmark-circle" size={22} color={ch.greenText} />
            <T size={14} w={700} color={ch.greenText} style={styles.flex}>
              {row.verified === 'auto' ? 'Confirmed automatically' : 'Verified by both captains'} ·{' '}
              {(row.points ?? 0) >= 0 ? `+${row.points ?? 0} pts added` : `${Math.abs(row.points ?? 0)} pts taken off`}
            </T>
          </View>
        )}
      </ScrollView>

      {/* Action bar */}
      <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 12) + 4 }]}>
        <Actions
          row={row}
          manage={manage}
          busy={busy}
          late={late}
          sentAgo={ago(now - row.createdAt)}
          checkedIn={checkedIn}
          onAccept={() => run(acceptTeamChallenge(row.id), (r) => toast.show(`Challenge accepted · moved to ${r.date > today ? 'Upcoming' : 'Matchday'}`, undefined, BAR))}
          onDecline={() => run(declineTeamChallenge(row.id), () => toast.show('Challenge declined', undefined, BAR))}
          onSuggest={() => soon('Suggesting another time')}
          onRemove={() => setDialog('remove')}
          onWithdraw={() => setDialog('withdraw')}
          onDirections={openMaps}
          onChat={chat}
          onCheckIn={checkIn}
          onResult={() => setSheet(row.enteredBy === 'them' ? 'confirm' : 'enter')}
          onRematch={() => router.push({ pathname: '/challenge/team', params: { sport: row.sport, team: row.opponent.id } })}
          onBack={() => router.navigate('/challenges')}
        />
      </View>

      <ConfirmDialog
        visible={dialog === 'remove'}
        icon="trash-outline"
        title="Remove this challenge?"
        text={`Do you want to remove your challenge to ${row.opponent.name}?`}
        note="They will be told it is withdrawn."
        yes="Yes, remove"
        busy={busy}
        onNo={() => setDialog(null)}
        onYes={() => run(removeTeamChallenge(row.id), () => toast.show('Challenge removed', undefined, BAR))}
      />
      <ConfirmDialog
        visible={dialog === 'withdraw'}
        icon="exit-outline"
        title="Withdraw from this match?"
        text={`${row.opponent.name} will be told and the ground booking is released.`}
        note={late ? "Less than 24 h to go: this counts as a late withdrawal on your team's record." : 'Withdrawing more than 24 h before is free.'}
        yes="Yes, withdraw"
        busy={busy}
        onNo={() => setDialog(null)}
        onYes={() => run(withdrawFromMatch(row.id), () => toast.show('You withdrew from the match', undefined, BAR))}
      />
      <ResultSheet
        mode={sheet ?? 'enter'}
        row={sheet ? row : null}
        busy={busy}
        onClose={() => setSheet(null)}
        onSend={(score: Score) => run(enterResult(row.id, score), () => toast.show('Result sent · waiting for them', undefined, BAR))}
        onConfirm={() => run(confirmResult(row.id), () => toast.show('Result confirmed · saved in History', undefined, BAR))}
        onDispute={(reason) => run(disputeResult(row.id, reason), () => toast.show('Disputed · admin will review', undefined, BAR))}
      />
    </View>
  );
}

/** `received` (Pending only): subtitle leads with "↙ Reply needed" / "↗ Waiting". */
function Header({ insets, onBack, subtitle, received, pill }: { insets: number; onBack: () => void; subtitle: string; received?: boolean; pill?: React.ReactNode }) {
  const narrow = useWindowDimensions().width < 360;
  return (
    <View style={[styles.header, { paddingTop: insets + 20 }]}>
      <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.back} hitSlop={4}>
        <Ionicons name="arrow-back" size={24} color={ch.text} />
      </Pressable>
      <View style={styles.flex}>
        <Heavy size={narrow ? 18 : 26} accessibilityRole="header" numberOfLines={1}>
          Challenge details
        </Heavy>
        {received === undefined ? (
          <T size={13} w={500} color={ch.muted} numberOfLines={1}>
            {subtitle}
          </T>
        ) : (
          <DirLine received={received} rest={` · ${subtitle}`} />
        )}
      </View>
      {pill}
    </View>
  );
}

function MatchTile({ label, value, lime, a11y }: { label: string; value: string; lime?: boolean; a11y?: string }) {
  return (
    <View style={styles.tile} accessible accessibilityLabel={`${a11y ?? label.toLowerCase()}: ${value}`}>
      <T size={10} w={700} color={ch.mutedOnNavy} em={0.08} numberOfLines={1} maxFontSizeMultiplier={1.1}>
        {label}
      </T>
      <T size={15} w={800} color={lime ? ch.neon : ch.white} numberOfLines={1} maxFontSizeMultiplier={1.1}>
        {value}
      </T>
    </View>
  );
}

function Info({ icon, label, text, sub, last, children }: { icon: Icon; label: string; text: string; sub?: string; last?: boolean; children?: React.ReactNode }) {
  return (
    <View style={[styles.info, !last && styles.infoDivider]}>
      <View style={styles.infoIcon}>
        <Ionicons name={icon} size={18} color={ch.text} />
      </View>
      <View style={styles.flex}>
        <T size={12} w={700} color={ch.muted}>
          {label}
        </T>
        <T size={15} w={700} color={ch.text}>
          {text}
        </T>
        {!!sub && (
          <T size={13} w={500} color={ch.muted}>
            {sub}
          </T>
        )}
        {children}
      </View>
    </View>
  );
}

function Progress({ done, closed }: { done: number; closed: boolean }) {
  return (
    <View style={styles.steps} accessible accessibilityLabel={`Progress: ${STEPS.slice(0, done).join(', ')} done${closed ? '' : done < 5 ? `; next ${STEPS[done]}` : ''}`}>
      {STEPS.map((s, i) => {
        const isDone = i < done;
        const isNext = !closed && i === done;
        return (
          <View key={s} style={styles.step}>
            <View style={styles.stepTrack}>
              {i > 0 && <View style={[styles.line, styles.lineLeft, i <= done - 1 && styles.lineDone]} />}
              {i < STEPS.length - 1 && <View style={[styles.line, styles.lineRight, i < done - 1 && styles.lineDone]} />}
              <View style={[styles.dot, isDone ? styles.dotDone : isNext ? styles.dotNext : styles.dotLater]}>
                {isDone && <Ionicons name="checkmark" size={14} color={ch.white} />}
              </View>
            </View>
            <T size={11} w={700} color={isDone ? ch.greenText : isNext ? ch.blueText : ch.muted} numberOfLines={1} maxFontSizeMultiplier={1.1}>
              {s}
            </T>
          </View>
        );
      })}
    </View>
  );
}

function Actions(p: {
  row: TeamChallengeRow;
  manage: boolean;
  busy: boolean;
  late: boolean;
  sentAgo: string;
  checkedIn: boolean;
  onAccept: () => void;
  onDecline: () => void;
  onSuggest: () => void;
  onRemove: () => void;
  onWithdraw: () => void;
  onDirections: () => void;
  onChat: () => void;
  onCheckIn: () => void;
  onResult: () => void;
  onRematch: () => void;
  onBack: () => void;
}) {
  const { row: r, manage, busy } = p;
  const backBtn = (
    <Btn kind="navy" onPress={p.onBack}>
      Back to Challenges
    </Btn>
  );
  const withdrawLink = (
    <Pressable onPress={p.onWithdraw} accessibilityRole="button" hitSlop={8} style={styles.linkRow}>
      <T size={14} w={700} color={ch.lostFg} style={styles.underline}>
        Withdraw from this match
      </T>
    </Pressable>
  );
  if (!manage && r.category === 'team' && ['pending', 'accepted', 'match_day', 'result_pending'].includes(r.status)) {
    return (
      <>
        <T size={13} w={500} color={ch.muted} align="center">
          Only your captain or admin can respond to this challenge.
        </T>
        {backBtn}
      </>
    );
  }
  switch (r.status) {
    case 'pending':
      if (isReceived(r))
        return (
          <>
            <View style={styles.btnRow}>
              <Btn kind="grey" onPress={p.onDecline} busy={busy} flex={1}>
                Decline
              </Btn>
              <Btn kind="lime" onPress={p.onAccept} busy={busy} flex={1.6}>
                Accept challenge
              </Btn>
            </View>
            <Pressable onPress={p.onSuggest} accessibilityRole="button" hitSlop={8} style={styles.linkRow}>
              <T size={14} w={700} color={ch.text} style={styles.underline}>
                Suggest another time
              </T>
            </Pressable>
          </>
        );
      return (
        <>
          <T size={13} w={500} color={ch.muted} align="center">
            Waiting for {r.opponent.name} to accept · sent {p.sentAgo} ago
          </T>
          <Btn kind="danger" onPress={p.onRemove} busy={busy}>
            Remove challenge
          </Btn>
        </>
      );
    case 'accepted':
      return (
        <>
          <View style={styles.btnRow}>
            <Btn kind="navy" icon="navigate-outline" onPress={p.onDirections} flex={1}>
              Directions
            </Btn>
            <Btn kind="grey" icon="chatbubble-outline" onPress={p.onChat} flex={1}>
              Chat
            </Btn>
          </View>
          {withdrawLink}
        </>
      );
    case 'match_day':
      return (
        <>
          <View style={styles.btnRow}>
            <Btn kind="navy" icon="checkmark-done-outline" onPress={p.onCheckIn} flex={1}>
              {p.checkedIn ? 'Checked in' : 'Check in'}
            </Btn>
            <Btn kind="grey" icon="chatbubble-outline" onPress={p.onChat} flex={1}>
              Chat
            </Btn>
          </View>
          {withdrawLink}
        </>
      );
    case 'result_pending':
      return (
        <Btn kind="lime" onPress={p.onResult}>
          {r.enteredBy === 'them' ? 'Confirm result' : 'Enter result'}
        </Btn>
      );
    case 'completed':
      return r.category === 'team' ? (
        <Btn kind="lime" icon="refresh" onPress={p.onRematch}>
          Rematch {r.opponent.short}
        </Btn>
      ) : (
        backBtn
      );
    default:
      return backBtn;
  }
}

function Btn({
  kind,
  children,
  onPress,
  busy,
  flex,
  icon,
}: {
  kind: 'lime' | 'navy' | 'grey' | 'danger';
  children: React.ReactNode;
  onPress: () => void;
  busy?: boolean;
  flex?: number;
  icon?: Icon;
}) {
  const bg = kind === 'lime' ? ch.neon : kind === 'navy' ? ch.navy : kind === 'grey' ? ch.grey : ch.white;
  const fg = kind === 'navy' ? ch.white : kind === 'danger' ? ch.lostFg : ch.navy;
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityState={{ busy: !!busy }}
      style={[styles.btn, { backgroundColor: bg }, kind === 'danger' && styles.btnDanger, flex !== undefined ? { flex } : styles.btnFull, busy && styles.busy]}
    >
      {icon && <Ionicons name={icon} size={18} color={kind === 'navy' ? ch.neon : fg} />}
      <T size={16} w={800} color={fg} numberOfLines={1}>
        {children}
      </T>
    </Pressable>
  );
}

/** Centred confirm dialog: red icon circle, title, text, a warning box, No · Yes. */
function ConfirmDialog(p: { visible: boolean; icon: Icon; title: string; text: string; note: string; yes: string; busy: boolean; onNo: () => void; onYes: () => void }) {
  return (
    <Modal visible={p.visible} transparent animationType="fade" onRequestClose={p.onNo} statusBarTranslucent>
      <View style={styles.dlgRoot}>
        <Pressable style={StyleSheet.absoluteFill} onPress={p.onNo} accessibilityLabel="Close" accessible={false} />
        <View role="dialog" aria-modal aria-label={p.title} accessibilityViewIsModal style={styles.dlgCard}>
          <View style={styles.dlgIcon}>
            <Ionicons name={p.icon} size={28} color={ch.red} />
          </View>
          <Heavy size={24} accessibilityRole="header" style={styles.dlgTitle}>
            {p.title}
          </Heavy>
          <T size={15} w={500} color={ch.muted} align="center">
            {p.text}
          </T>
          <View style={styles.dlgNote}>
            <T size={13} w={600} color={ch.lostFg} align="center">
              {p.note}
            </T>
          </View>
          <View style={styles.dlgBtns}>
            <Pressable onPress={p.onNo} accessibilityRole="button" style={[styles.dlgBtn, { backgroundColor: ch.grey }]}>
              <T size={16} w={800} color={ch.text}>
                No
              </T>
            </Pressable>
            <Pressable onPress={p.onYes} disabled={p.busy} accessibilityRole="button" style={[styles.dlgBtn, { backgroundColor: ch.red }, p.busy && styles.busy]}>
              <T size={16} w={800} color={ch.white}>
                {p.yes}
              </T>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ch.page },
  flex: { flex: 1, minWidth: 0 },
  header: {
    backgroundColor: ch.header,
    paddingHorizontal: PAD,
    paddingBottom: 18,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    boxShadow: ch.shadow,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    zIndex: 1,
  },
  back: { width: 48, height: 48, borderRadius: 24, backgroundColor: ch.grey, alignItems: 'center', justifyContent: 'center' },
  body: { padding: PAD, gap: 14 },
  match: { backgroundColor: ch.navy, borderRadius: 22, padding: 16, gap: 14 },
  sides: { flexDirection: 'row', alignItems: 'flex-start' },
  side: { flex: 1, minWidth: 0, alignItems: 'center', gap: 4 },
  ring: { borderRadius: 34, borderWidth: 3, borderColor: ch.neon, padding: 1 },
  vs: { width: 96, alignItems: 'center', gap: 4, paddingTop: 18 },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, minWidth: 0, backgroundColor: ch.pressedNavy, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 6, alignItems: 'center', gap: 2 },
  card: { backgroundColor: ch.card, borderRadius: 18, borderWidth: 1, borderColor: ch.border, padding: 14 },
  info: { flexDirection: 'row', gap: 12, paddingVertical: 10 },
  infoDivider: { borderBottomWidth: 1, borderBottomColor: ch.rowDivider },
  infoIcon: { width: 38, height: 38, borderRadius: 10, backgroundColor: ch.grey, alignItems: 'center', justifyContent: 'center' },
  underline: { textDecorationLine: 'underline', marginTop: 2 },
  message: { backgroundColor: ch.card, borderRadius: 14, borderLeftWidth: 4, borderLeftColor: ch.amberMain, padding: 14, gap: 6 },
  steps: { flexDirection: 'row' },
  step: { flex: 1, minWidth: 0, alignItems: 'center', gap: 6 },
  stepTrack: { width: '100%', height: 26, alignItems: 'center', justifyContent: 'center' },
  line: { position: 'absolute', top: 12, height: 2, backgroundColor: ch.border },
  lineLeft: { left: 0, right: '50%' },
  lineRight: { left: '50%', right: 0 },
  lineDone: { backgroundColor: ch.greenText },
  dot: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  dotDone: { backgroundColor: ch.greenText },
  dotNext: { backgroundColor: ch.white, borderWidth: 2, borderColor: ch.blueMain },
  dotLater: { backgroundColor: ch.white, borderWidth: 2, borderColor: ch.border },
  helper: { marginTop: 12 },
  verified: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: ch.greenTint, borderRadius: 14, padding: 14 },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: ch.white,
    borderTopWidth: 1,
    borderTopColor: ch.border,
    paddingHorizontal: PAD,
    paddingTop: 12,
    gap: 10,
  },
  btnRow: { flexDirection: 'row', gap: 10 },
  btn: { height: 56, borderRadius: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 14 },
  btnFull: { alignSelf: 'stretch' },
  btnDanger: { borderWidth: 1.5, borderColor: ch.red },
  busy: { opacity: 0.5 },
  linkRow: { alignSelf: 'center', minHeight: 32, justifyContent: 'center' },
  dlgRoot: { flex: 1, backgroundColor: ch.overlay, alignItems: 'center', justifyContent: 'center', padding: 24 },
  dlgCard: { width: '100%', maxWidth: 360, backgroundColor: ch.white, borderRadius: 24, padding: 22, alignItems: 'center' },
  dlgIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: ch.redTint, alignItems: 'center', justifyContent: 'center' },
  dlgTitle: { marginTop: 14, marginBottom: 8, textAlign: 'center' },
  dlgNote: { marginTop: 12, alignSelf: 'stretch', backgroundColor: ch.alertBg, borderRadius: 12, padding: 10 },
  dlgBtns: { flexDirection: 'row', gap: 10, marginTop: 18, alignSelf: 'stretch' },
  dlgBtn: { flex: 1, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
});
