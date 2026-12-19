import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Alert, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import { DURATION_LABEL, formatLabel, sportConfig } from '@/organise/config';
import type { AuditEntry, OrgTournamentView, ServiceRequest, StatusCheck } from '@/organise/types';
import { CtaRow, T } from '@/screens/onboarding/kit';
import { Btn, ErrorNote, Loading, SubHeader } from '@/screens/squad/kit';
import { useOnNotification } from '@/services/notifyCenter';
import { errorText, organise } from '@/services/organise';
import { useToast } from '@/state/toast';
import { fk, FlowHeader, Title } from './flowKit';
import { HeaderMenu } from '@/screens/support/parts';
import { IndividualStatusView, QuotationCard } from './IndividualStatusView';
import { Banner, dateLabel, inr, KV, ServiceStatusPill, useOrganiseSession } from './kit';
import { fixTarget, managementLine, orgScreenState, wholeEventRequest, type OrgScreenState } from './statusModel';

const ACTION_TEXT: Record<string, string> = {
  created: 'Created',
  edited: 'Edited',
  submitted: 'Sent for review',
  start_review: 'Mera Maidaan started the review',
  approve: 'Approved by Mera Maidaan',
  request_changes: 'Mera Maidaan asked for a change',
  reject: 'Not approved by Mera Maidaan',
  suspend: 'Suspended by Mera Maidaan',
  reinstate: 'Reinstated by Mera Maidaan',
  clear_changes: 'Mera Maidaan accepted the changes',
  published: 'Published',
  material_change: 'Key details changed',
  entry_approved: 'Team entry approved',
  entry_rejected: 'Team entry declined',
  entry_paid: 'Entry fee marked paid',
  entry_unpaid: 'Entry fee marked unpaid',
  fixtures_generated: 'Fixtures created',
  match_updated: 'Match updated',
  squad_updated: 'Squad updated',
  complaint_filed: 'Complaint filed',
};
const actionText = (a: string) => ACTION_TEXT[a] ?? a.charAt(0).toUpperCase() + a.slice(1).replace(/_/g, ' ');
const when = (at: string) => new Date(at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
/** "17 Dec" from an ISO time or YYYY-MM-DD. */
const shortDate = (at: string | null | undefined) => (at ? dateLabel(at.slice(0, 10)).replace(/ \d{4}$/, '') : '');
/** "5–6 Feb", "30 Jan – 2 Feb". */
function dateSpan(a: string, b: string) {
  const [x, y] = [shortDate(a), shortDate(b)];
  if (!y || x === y) return x;
  const [dx, mx] = x.split(' ');
  const [dy, my] = y.split(' ');
  return mx === my ? `${dx}–${dy} ${my}` : `${x} – ${y}`;
}

const STATUS_CARD_TEXT: Record<OrgScreenState, { tag: string; head: string; line: string }> = {
  draft: { tag: 'Draft', head: 'Not sent yet', line: 'Finish the details and send it to Mera Maidaan for review.' },
  review: { tag: 'In review', head: 'Checking your tournament', line: 'Usually 1–2 working days. We’ll notify you when it’s done.' },
  fix: { tag: '', head: '', line: 'Everything else stays as you sent it.' },
  ready: { tag: 'Approved', head: 'Ready to publish', line: 'Players can find it and register as soon as you publish.' },
  waiting_org: { tag: 'Approved', head: 'Waiting for your organisation', line: 'Publish unlocks once it is verified.' },
  waiting_agreement: { tag: 'Approved', head: 'Accept the quotation', line: 'Publish unlocks once you accept it and sign the agreement.' },
  published: { tag: 'Published', head: 'Live on Mera Maidaan', line: 'Players see it in Explore with the MM Verified badge.' },
  rejected: { tag: 'Not approved', head: 'Mera Maidaan didn’t approve it', line: '' },
  suspended: { tag: 'Suspended', head: 'Hidden from players', line: '' },
  withdrawn: { tag: 'Withdrawn', head: 'Taken down', line: 'You asked for it. Players no longer see it.' },
};

/** A check's status as an icon and a word (never colour alone). */
const CHECK_LOOK = {
  ok: { word: 'Approved', icon: 'checkmark', bg: '#E3F7E9', fg: '#15803D' },
  wait: { word: 'Checking', icon: 'time-outline', bg: '#FFF4DB', fg: '#9A5B00' },
  bad: { word: 'Fix', icon: 'alert', bg: '#FDECEC', fg: '#C8323B' },
  draft: { word: 'Not sent', icon: 'ellipsis-horizontal', bg: '#EEF1F8', fg: '#5B6A94' },
} as const;
const CHECK_COPY: Partial<Record<StatusCheck['id'], { title: string; sub: string }>> = {
  tournament: { title: 'Tournament details', sub: 'Dates, format, fees and prizes' },
  venue: { title: 'Venue & services', sub: 'Ground and the help you asked for' },
};

/**
 * /organise/tournament/[id]: where an organisation's tournament stands (boards TOrgStatus, TOrgStatusFix, TOrgStatusReady):
 * a navy status card with the 3-step progress, the two Mera Maidaan checks, the key facts, the history, and a bottom bar
 * that only offers what the organiser can do now (never a disabled Publish). Individual organisers get IndividualStatusView.
 */
export function OrgTournamentScreen() {
  const insets = useSafeAreaInsets();
  const dockSpace = useTabBarSpace();
  const { id } = useLocalSearchParams<{ id: string }>();
  useOrganiseSession();
  const toast = useToast();
  const [t, setT] = useState<OrgTournamentView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [details, setDetails] = useState(false);
  const [history, setHistory] = useState(false);

  const load = useCallback(
    () =>
      organise
        .getOrgTournament(id)
        .then((x) => {
          setT(x);
          setError(null);
        })
        .catch((e) => setError(errorText(e))),
    [id],
  );
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  useOnNotification(
    useCallback(
      (fresh) => {
        if (fresh.some((n) => n.link?.includes(id))) load();
      },
      [id, load],
    ),
  );
  const pull = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const run = async (key: string, fn: () => Promise<unknown>, done: string) => {
    setBusy(key);
    try {
      await fn();
      toast.show(done);
      load();
    } catch (e) {
      toast.show(errorText(e));
    } finally {
      setBusy(null);
    }
  };

  if (error && !t)
    return (
      <View style={styles.root}>
        <SubHeader title="Tournament" onBack={() => router.back()} />
        <View style={styles.pad}>
          <ErrorNote text={error} onRetry={load} />
        </View>
      </View>
    );
  if (!t)
    return (
      <View style={styles.root}>
        <SubHeader title="Tournament" onBack={() => router.back()} />
        <Loading />
      </View>
    );

  if (t.organiser.kind === 'individual') return <IndividualStatusView t={t} reload={load} />;

  const state = orgScreenState(t);
  const name = t.basics.name || 'Untitled tournament';
  const sport = sportConfig(t.basics.sport)?.name ?? t.basics.sport;
  const whole = t.management.model === 'mm_organised' ? wholeEventRequest(t) : null;
  const fixes = t.checks.filter((c) => c.status === 'bad');
  const canEdit = t.permissions.includes('create_tournament');

  const openFix = () => {
    const to = fixes.map((c) => fixTarget(c, t)).find(Boolean);
    if (to?.kind === 'organisation') router.push({ pathname: '/organise/register', params: { id: to.orgId } });
    else router.push({ pathname: '/organise/new', params: { id: t.id, ...(to?.open ? { open: to.open, fix: '1' } : null), ...(to?.step ? { step: String(to.step) } : null) } });
  };
  const publish = () => {
    const go = () => run('publish', () => organise.publishTournament(t.id), `${name} is published`);
    const q = `Publish ${name}?`;
    const body = 'Players can find it in Explore and register straight away.';
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(`${q}\n\n${body}`)) go();
    } else
      Alert.alert(q, body, [
        { text: 'Not yet', style: 'cancel' },
        { text: 'Publish', onPress: go },
      ]);
  };
  const seeProfile = () => router.push({ pathname: '/profile', params: { section: 'organisers' } });

  // The bottom bar: only what can be done now.
  const bar: 'publish' | 'fix' | 'profile' | 'edit' | null =
    state === 'fix' && canEdit
      ? 'fix'
      : state === 'ready' && t.canPublish
        ? 'publish'
        : (state === 'review' || state === 'waiting_org' || state === 'waiting_agreement') && t.org.status !== 'verified'
          ? 'profile'
          : state === 'draft' && canEdit
            ? 'edit'
            : null;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <FlowHeader title={name} sub={`${sport} · ${t.org.name}`} onBack={() => router.back()} right={<HeaderMenu about={{ type: 'tournament', id: t.id, label: name }} />} />
      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: bar ? 120 + insets.bottom : dockSpace }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={pull} tintColor={fk.navy} />}
      >
        <StatusCard t={t} state={state} fixes={fixes.length} />
        {whole ? <QuotationCard req={whole} reload={load} /> : null}
        {t.changesPendingReview ? <Banner title="Changes waiting for review" body="Players keep seeing the tournament while Mera Maidaan checks the changed details." /> : null}

        <ChecksCard checks={t.checks} draft={state === 'draft'} />

        {state === 'published' || ((state === 'ready' || state === 'waiting_org' || state === 'waiting_agreement') && canEdit) ? (
          <View style={styles.actions}>
            {state === 'published' ? (
              <View style={styles.full}>
                <Btn icon="speedometer-outline" label="Manage tournament" onPress={() => router.push({ pathname: '/organise/manage/[id]', params: { id: t.id } })} />
              </View>
            ) : null}
            {state === 'published' ? (
              <Btn kind="outline" icon="eye-outline" label="Public page" onPress={() => router.push({ pathname: '/tournament/[id]', params: { id: t.id } })} flex />
            ) : null}
            {canEdit ? (
              <Btn kind="outline" icon="create-outline" label="Edit details" onPress={() => router.push({ pathname: '/organise/new', params: { id: t.id } })} flex />
            ) : null}
          </View>
        ) : null}

        <FactsCard t={t} open={details} onToggle={() => setDetails((x) => !x)} busy={busy} run={run} />
        <HistoryCard audit={t.audit} open={history} onToggle={() => setHistory((x) => !x)} />
      </ScrollView>

      {bar === 'fix' || bar === 'edit' || bar === 'publish' ? (
        <View style={[styles.bar, styles.ctaBar, { paddingBottom: 22 + insets.bottom }]}>
          {bar === 'fix' ? (
            <CtaRow tone="light" label="Fix and resubmit" onPress={openFix} />
          ) : bar === 'edit' ? (
            <CtaRow tone="light" label="Continue editing" onPress={() => router.push({ pathname: '/organise/new', params: { id: t.id } })} />
          ) : (
            <CtaRow tone="light" label={busy === 'publish' ? 'Publishing…' : 'Publish tournament'} disabled={busy === 'publish'} onPress={publish} />
          )}
        </View>
      ) : bar === 'profile' ? (
        <View style={[styles.bar, styles.profileBar, { paddingBottom: 14 + insets.bottom }]}>
          <Ionicons name="lock-closed" size={16} color={fk.meta} />
          <T size={13.5} w={600} color={fk.meta} lh={18} style={styles.flex}>
            To publish, your organisation also needs to be verified.
          </T>
          <Pressable
            onPress={seeProfile}
            accessibilityRole="button"
            accessibilityLabel="See Profile, organiser accounts"
            style={({ pressed }) => [styles.profileBtn, pressed && { opacity: 0.8 }]}
          >
            <T size={14} w={800} color={fk.blue} numberOfLines={1}>
              See Profile
            </T>
          </Pressable>
        </View>
      ) : (
        <AppDock />
      )}
    </View>
  );
}

/** "We run it", approved: where the quotation and agreement stand. */
function agreementText(r: ServiceRequest | null) {
  const tag = 'Approved';
  if (r?.status === 'quotation_sent') return { tag, head: 'Accept the quotation', line: 'Publish unlocks once you accept it and sign the agreement.' };
  if (r?.status === 'accepted') return { tag, head: 'Sign the agreement', line: 'Publish unlocks once the agreement is signed.' };
  return { tag, head: 'Waiting for the quotation', line: 'Mera Maidaan is preparing it. Publish unlocks once you accept it and sign the agreement.' };
}

type Seg = { label: string; sub: string; color: string };
const LIME = fk.lime;
const OFF = 'rgba(255,255,255,0.2)';
const RED = '#FF8A8F';

/** The navy card at the top: where it stands, in words, and the 3-step progress (Sent · In review · Publish). */
function StatusCard({ t, state, fixes }: { t: OrgTournamentView; state: OrgScreenState; fixes: number }) {
  const text =
    state === 'fix'
      ? {
          tag: `${fixes || 1} ${fixes > 1 ? 'changes' : 'change'} needed`,
          head: fixes > 1 ? `Fix ${fixes} things to continue` : 'Fix one thing to continue',
          line: STATUS_CARD_TEXT.fix.line,
        }
      : state === 'waiting_agreement'
        ? agreementText(wholeEventRequest(t))
        : STATUS_CARD_TEXT[state];
  const line = state === 'rejected' || state === 'suspended' ? (t.reviewNote ?? (state === 'suspended' ? 'It is hidden from players.' : '')) : text.line;
  const askedAt = t.audit.find((a) => a.action === 'request_changes')?.at ?? t.updatedAt;

  const sent: Seg = { label: 'Sent', sub: t.submittedAt ? shortDate(t.submittedAt) : 'Not yet', color: t.submittedAt ? LIME : OFF };
  const review: Seg =
    state === 'draft'
      ? { label: 'In review', sub: 'Next', color: OFF }
      : state === 'fix' || state === 'rejected' || state === 'suspended' || state === 'withdrawn'
        ? { label: state === 'fix' ? 'Needs a change' : text.tag, sub: shortDate(state === 'fix' ? askedAt : t.updatedAt), color: RED }
        : state === 'review'
          ? { label: 'In review', sub: 'Now', color: LIME }
          : { label: 'Approved', sub: shortDate(t.approvedAt), color: LIME };
  const pub: Seg =
    state === 'published' ? { label: 'Published', sub: shortDate(t.publishedAt), color: LIME } : { label: 'Publish', sub: state === 'ready' ? 'Your turn' : 'Next', color: OFF };
  const a11y: Record<OrgScreenState, string> = {
    draft: 'Step 1 of 3, not sent yet',
    review: 'Step 2 of 3, in review',
    fix: 'Step 2 of 3, needs a change',
    rejected: 'Step 2 of 3, not approved',
    suspended: 'Step 3 of 3, suspended',
    withdrawn: 'Withdrawn',
    waiting_org: 'Step 2 of 3, approved, waiting for your organisation',
    waiting_agreement: 'Step 2 of 3, approved, waiting for the quotation',
    ready: 'Step 3 of 3, ready to publish',
    published: 'Step 3 of 3, published',
  };

  return (
    <View style={styles.status}>
      <T size={12} w={800} color={fk.lime} em={0.1} upper accessibilityRole="header">
        {text.tag}
      </T>
      <Title size={25} color={fk.white}>
        {text.head}
      </Title>
      {line ? (
        <T size={14} w={500} color="#DCE3F5" lh={19}>
          {line}
        </T>
      ) : null}
      <View style={styles.progress} accessible accessibilityRole="progressbar" accessibilityLabel={a11y[state]}>
        {[sent, review, pub].map((s, i) => (
          <View key={i} style={styles.seg}>
            <View style={[styles.segBar, { backgroundColor: s.color }]} />
            <T size={13} w={700} color={fk.white} numberOfLines={2}>
              {s.label}
            </T>
            <T size={12} w={500} color="#A9B3D1" numberOfLines={1}>
              {s.sub}
            </T>
          </View>
        ))}
      </View>
    </View>
  );
}

/** The two Mera Maidaan checks, each as icon + word; a failed one carries the reviewer's note right under it. */
function ChecksCard({ checks, draft }: { checks: StatusCheck[]; draft: boolean }) {
  return (
    <View style={styles.card}>
      {checks.map((c, i) => {
        const look = draft ? CHECK_LOOK.draft : CHECK_LOOK[c.status];
        const copy = CHECK_COPY[c.id] ?? { title: c.label, sub: c.note };
        return (
          <View key={c.id} style={[styles.checkRow, i > 0 && styles.divider]}>
            <View style={styles.checkHead} accessible accessibilityLabel={`${copy.title}: ${look.word}${c.status === 'bad' && !draft ? `. ${c.note}` : ''}`}>
              <View style={[styles.checkIcon, { backgroundColor: look.bg }]}>
                <Ionicons name={look.icon} size={16} color={look.fg} />
              </View>
              <View style={styles.flex}>
                <T size={15} w={800} color={fk.navy}>
                  {copy.title}
                </T>
                <T size={13} w={500} color={fk.meta} lh={17}>
                  {copy.sub}
                </T>
              </View>
              <T size={13} w={800} color={look.fg}>
                {look.word}
              </T>
            </View>
            {c.status === 'bad' && !draft ? (
              <View style={styles.fixNote} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                <T size={14} w={600} color="#5A1C21" lh={19}>
                  {c.note}
                </T>
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

/** The key facts in a 2×2 grid, and everything else behind "See all details". */
function FactsCard({
  t,
  open,
  onToggle,
  busy,
  run,
}: {
  t: OrgTournamentView;
  open: boolean;
  onToggle: () => void;
  busy: string | null;
  run: (key: string, fn: () => Promise<unknown>, done: string) => void;
}) {
  const fee = t.registration.feeType === 'free' || !t.registration.fee ? 'Free' : `${inr(t.registration.fee)} / ${t.registration.feeUnit}`;
  const teams = t.format.minTeams === t.format.maxTeams ? `${t.format.maxTeams}` : `${t.format.minTeams}–${t.format.maxTeams}`;
  const facts = [
    { k: 'Dates', v: dateSpan(t.schedule.startDate, t.schedule.endDate) },
    { k: 'Teams', v: teams },
    { k: 'Entry fee', v: fee },
    ...(t.prizes.winner ? [{ k: 'Winner', v: inr(t.prizes.winner) }] : []),
  ];
  const mgmt = managementLine(t);
  const services = t.requests.filter((r) => r.kind === 'service' && r.status !== 'cancelled');
  const rows = [
    { k: 'Registration', v: t.schedule.regClose ? `${t.publishedAt ? dateLabel(t.schedule.regOpen) : 'On approval'} – ${dateLabel(t.schedule.regClose)}` : '' },
    { k: 'Fixtures', v: t.schedule.fixturesDate ? dateLabel(t.schedule.fixturesDate) : '' },
    { k: 'Format', v: `${formatLabel(t.format.type)} · ${t.format.matchDuration} ${DURATION_LABEL[t.format.durationUnit]}` },
    { k: 'Runner-up', v: t.prizes.runnerUp ? inr(t.prizes.runnerUp) : '' },
    { k: 'Venue', v: t.venues.map((v) => v.name).join(', ') },
    { k: 'Management', v: mgmt.value },
    { k: 'Services', v: mgmt.line === 'No Mera Maidaan services' ? '' : mgmt.line },
  ].filter((r) => r.v);

  return (
    <View style={styles.card}>
      <View style={styles.grid}>
        {facts.map((f) => (
          <View key={f.k} style={styles.fact} accessible accessibilityLabel={`${f.k}: ${f.v}`}>
            <T size={13} w={600} color={fk.meta}>
              {f.k}
            </T>
            <T size={16} w={800} color={fk.navy}>
              {f.v}
            </T>
          </View>
        ))}
      </View>
      {open ? (
        <View style={[styles.more, styles.divider]}>
          {rows.map((r) => (
            <KV key={r.k} k={r.k} v={r.v} />
          ))}
          {services.map((r) => (
            <ServiceRow
              key={r.id}
              r={r}
              busy={busy}
              onAccept={() => run(r.id, () => organise.respondToServiceRequest(r.id, 'accept'), 'Quotation accepted')}
              onCancel={() => run(r.id, () => organise.respondToServiceRequest(r.id, 'cancel'), 'Request cancelled')}
            />
          ))}
        </View>
      ) : null}
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [styles.toggle, styles.divider, pressed && { opacity: 0.7 }]}
      >
        <T size={14} w={800} color={fk.blue}>
          {open ? 'Show less' : 'See all details'}
        </T>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={fk.blue} />
      </Pressable>
    </View>
  );
}

/** A requested Mera Maidaan service, with its quotation and what can be done about it. */
function ServiceRow({ r, busy, onAccept, onCancel }: { r: ServiceRequest; busy: string | null; onAccept: () => void; onCancel: () => void }) {
  return (
    <View style={[styles.service, styles.divider]}>
      <View style={styles.row}>
        <View style={styles.flex}>
          <T size={14} w={800} color={fk.navy}>
            {r.name}
          </T>
          <T size={12.5} color={fk.meta}>
            × {r.quantity} · {r.dates.map((d) => shortDate(d)).join(', ')}
          </T>
        </View>
        <ServiceStatusPill s={r.status} />
      </View>
      {r.quote ? <KV k="Quotation" v={`${inr(r.quote.amount)}${r.quote.note ? ` · ${r.quote.note}` : ''}`} /> : null}
      {r.assignee ? <KV k="Assigned" v={r.assignee} /> : null}
      <View style={styles.actions}>
        {r.status === 'quotation_sent' ? <Btn small label="Accept quotation" onPress={onAccept} busy={busy === r.id} /> : null}
        {['requested', 'quotation_sent', 'accepted'].includes(r.status) ? <Btn small kind="ghost" label="Cancel request" onPress={onCancel} disabled={busy === r.id} /> : null}
      </View>
    </View>
  );
}

/** One line with the latest event; "History" opens every event, newest first. */
function HistoryCard({ audit, open, onToggle }: { audit: AuditEntry[]; open: boolean; onToggle: () => void }) {
  const last = audit[0];
  if (!last) return null;
  return (
    <View style={styles.card}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`History. Latest: ${actionText(last.action)}, ${when(last.at)}`}
        style={styles.historyRow}
      >
        <Ionicons name="time-outline" size={16} color={fk.meta} />
        <T size={13} w={600} color={fk.meta} numberOfLines={1} style={styles.flex}>
          {actionText(last.action)} · {when(last.at)}
        </T>
        <T size={13} w={800} color={fk.blue}>
          {open ? 'Hide' : 'History'}
        </T>
      </Pressable>
      {open ? (
        <View style={[styles.events, styles.divider]}>
          {audit.map((a) => (
            <View key={a.id} style={styles.gap2}>
              <T size={13.5} w={700} color={fk.navy}>
                {actionText(a.action)}
              </T>
              <T size={12} color={fk.meta}>
                {when(a.at)} · {a.actorName}
              </T>
              {a.note ? (
                <T size={12.5} color={fk.body} lh={17}>
                  {a.note}
                </T>
              ) : null}
              {a.changes.map((ch) => (
                <T key={ch.field} size={12} color={fk.body} lh={16}>
                  {ch.field}: {ch.from || '—'} → {ch.to || '—'}
                </T>
              ))}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: fk.page },
  pad: { padding: 16 },
  body: { padding: 14, gap: 12 },
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  gap2: { gap: 2 },
  actions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  full: { width: '100%' },

  status: { backgroundColor: fk.navy, borderRadius: 20, paddingTop: 18, paddingHorizontal: 16, paddingBottom: 16, gap: 6 },
  progress: { flexDirection: 'row', gap: 6, marginTop: 12 },
  seg: { flex: 1, minWidth: 0, gap: 3 },
  segBar: { height: 5, borderRadius: 3, marginBottom: 5 },

  card: { backgroundColor: fk.white, borderWidth: 1.5, borderColor: '#E3E8F2', borderRadius: 18, paddingHorizontal: 14 },
  divider: { borderTopWidth: 1, borderTopColor: '#EEF1F6' },
  checkRow: { paddingVertical: 14, gap: 10 },
  checkHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  checkIcon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  fixNote: { backgroundColor: '#FDECEC', borderRadius: 12, padding: 12 },

  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingTop: 14, paddingBottom: 2 },
  fact: { width: '50%', paddingRight: 8, paddingBottom: 12, gap: 2 },
  more: { paddingVertical: 12, gap: 4 },
  service: { paddingTop: 10, marginTop: 6, gap: 6 },
  toggle: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },

  historyRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
  events: { paddingVertical: 12, gap: 12 },

  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: fk.white, borderTopWidth: 1, borderTopColor: '#E3E8F2' },
  ctaBar: { paddingTop: 18, paddingHorizontal: 20 },
  profileBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 12, paddingHorizontal: 16 },
  profileBtn: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: '#EEF2FB', alignItems: 'center', justifyContent: 'center' },
});
