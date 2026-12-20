import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AUTH_KINDS, modelLabel, officialById, ORG_CHECKS, ORG_DOC_KINDS, orgTypeLabel, REVIEW_CHECKLIST, SERVICE_STATUS_LABEL, sportName, type ComplaintStatus, type ServiceStatus } from '@/organise/config';
import type { AdminQueue, CheckAction, OrgAction, OrgTournamentView, TournamentAction, ValidationIssues, Venue } from '@/organise/types';
import { T } from '@/screens/onboarding/kit';
import { Btn, Card, EmptyNote, ErrorNote, Loading, Pill, sq, SubHeader } from '@/screens/squad/kit';
import { canSeeAdminConsole, errorText, organiseAdmin } from '@/services/organise';

import { AdminSupportPanel } from '@/screens/support/AdminSupportPanel';
import { useToast } from '@/state/toast';
import { Banner, dateLabel, inr, Input, KV, NumberInput, OrgStatusPill, Segments, ServiceStatusPill, TournamentStatusPill, useOrganiseSession, VenueStatusPill } from './kit';

type Monitor = Awaited<ReturnType<typeof organiseAdmin.adminMonitor>>;
type Complaints = Awaited<ReturnType<typeof organiseAdmin.adminComplaints>>;
type AuditLog = Awaited<ReturnType<typeof organiseAdmin.adminAudit>>;

type Tab = 'checks' | 'identities' | 'requests' | 'organisations' | 'venues' | 'tournaments' | 'publishing' | 'withdrawals' | 'services' | 'monitor' | 'complaints' | 'support' | 'audit';
type Queue = AdminQueue['counts'];
const TABS: { id: Tab; label: string }[] = [
  { id: 'checks', label: 'Org checks' },
  { id: 'identities', label: 'Individual IDs' },
  { id: 'requests', label: 'Individual requests' },
  { id: 'organisations', label: 'Organisations' },
  { id: 'venues', label: 'Venues' },
  { id: 'tournaments', label: 'Tournaments' },
  { id: 'publishing', label: 'To publish' },
  { id: 'withdrawals', label: 'Withdrawals' },
  { id: 'services', label: 'Services' },
  { id: 'monitor', label: 'Live' },
  { id: 'complaints', label: 'Complaints' },
  { id: 'support', label: 'Support' },
  { id: 'audit', label: 'Audit log' },
];
const NEXT: Partial<Record<ServiceStatus, ServiceStatus[]>> = {
  requested: ['quotation_sent', 'cancelled'],
  quotation_sent: ['cancelled'],
  accepted: ['confirmed', 'cancelled'],
  confirmed: ['assigned', 'cancelled'],
  assigned: ['in_progress', 'cancelled'],
  in_progress: ['completed'],
};

/** /mm-admin: the MM Admin console (verification, approvals, publishing, service requests). Never shown to ordinary users. */
export function AdminScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('checks');
  const [q, setQ] = useState<AdminQueue | null>(null);
  const [monitor, setMonitor] = useState<Monitor | null>(null);
  const [complaints, setComplaints] = useState<Complaints | null>(null);
  const [auditLog, setAuditLog] = useState<AuditLog | null>(null);
  const [supportWaiting, setSupportWaiting] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  useOrganiseSession(); // draws again once the saved sign-in is read
  const allowed = canSeeAdminConsole();
  const openComplaints = complaints?.filter((c) => c.status === 'open' || c.status === 'in_review').length ?? 0;
  const liveCount = monitor?.reduce((n, t) => n + t.live.length, 0) ?? 0;

  const load = useCallback(() => {
    if (!allowed) return;
    organiseAdmin
      .adminQueue()
      .then(setQ)
      .then(() => Promise.all([organiseAdmin.adminMonitor(), organiseAdmin.adminComplaints(), organiseAdmin.adminAudit(), organiseAdmin.adminSupportRequests()]))
      .then(([m, c, a, sr]) => {
        setMonitor(m);
        setComplaints(c);
        setAuditLog(a);
        setSupportWaiting(sr.filter((r) => r.status === 'sent').length);
      })
      .catch((e) => setError(errorText(e)));
  }, [allowed]);
  useFocusEffect(load);

  const run = async (key: string, fn: () => Promise<unknown>, done: string) => {
    setBusy(key);
    try {
      await fn();
      toast.show(done);
      setNote('');
      setOpen(null);
      load();
    } catch (e) {
      toast.show(errorText(e));
    } finally {
      setBusy(null);
    }
  };
  const toggle = (id: string) => {
    setNote('');
    setOpen((x) => (x === id ? null : id));
  };

  if (!allowed)
    return (
      <View style={styles.root}>
        <SubHeader title="Not available" onBack={() => router.back()} />
        <View style={styles.body}>
          <EmptyNote title="This page isn’t available" />
        </View>
      </View>
    );

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <SubHeader tabs title="MM Admin" sub="Verification, approvals and services" onBack={() => router.back()} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabsScroll} contentContainerStyle={styles.tabs} accessibilityRole="tablist">
        {TABS.map((x) => {
          const on = x.id === tab;
          const n = x.id in (q?.counts ?? {}) ? (q?.counts[x.id as keyof Queue] ?? 0) : x.id === 'complaints' ? openComplaints : x.id === 'monitor' ? liveCount : x.id === 'support' ? supportWaiting : 0;
          return (
            <Pressable
              key={x.id}
              onPress={() => {
                setTab(x.id);
                setOpen(null);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={[styles.tab, on && styles.tabOn]}
            >
              <T size={13} w={on ? 800 : 600} color={sq.text}>
                {x.label}
              </T>
              {n ? (
                <View style={styles.count}>
                  <T size={11} w={900} color={sq.white}>
                    {n}
                  </T>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
      {error ? (
        <View style={styles.body}>
          <ErrorNote text={error} onRetry={load} />
        </View>
      ) : !q ? (
        <Loading />
      ) : (
        <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 32 }]} keyboardShouldPersistTaps="handled">
          {tab === 'checks' &&
            (q.checks.length ? (
              q.checks.map((c) => (
                <Card key={c.id} style={styles.gap8}>
                  <Head
                    title={`${c.orgName} · ${ORG_CHECKS.find((x) => x.id === c.check)?.label ?? c.check}`}
                    sub={c.detail}
                    right={<Pill label={c.status.replace('_', ' ')} tone="amber" />}
                    onPress={() => toggle(c.id)}
                    open={open === c.id}
                  />
                  {open === c.id && (
                    <>
                      <T size={12.5} color={sq.muted} lh={17}>
                        Each check is decided on its own. The organisation is verified when both pass; until then it can prepare and submit tournaments but not
                        publish.
                      </T>
                      <Input label="Note to the organisation" multiline value={note} onChange={setNote} hint="Required to ask for changes or reject." />
                      <Actions<CheckAction>
                        busy={busy}
                        keyPrefix={c.id}
                        items={[
                          ...(c.status === 'pending' ? [['start_review', 'Start review', 'outline'] as const] : []),
                          ['verify', 'Verify', 'primary'],
                          ['request_changes', 'Ask for changes', 'outline'],
                          ['reject', 'Reject', 'danger'],
                        ]}
                        onPress={(a) => run(`${c.id}${a}`, () => organiseAdmin.adminReviewCheck(c.id, a, note), 'Check updated')}
                      />
                    </>
                  )}
                </Card>
              ))
            ) : (
              <EmptyNote title="No organisation checks waiting" />
            ))}

          {tab === 'identities' &&
            (q.identities.length ? (
              q.identities.map((p) => (
                <Card key={p.id} style={styles.gap8}>
                  <Head
                    title={p.name}
                    sub={`${p.localBody}, ${p.district} · ${p.phone}${p.requests ? ` · ${p.requests} request${p.requests > 1 ? 's' : ''}` : ''}`}
                    right={<Pill label="ID uploaded" tone="amber" />}
                    onPress={() => toggle(p.id)}
                    open={open === p.id}
                  />
                  {open === p.id && (
                    <>
                      <KV k="Method" v={p.identity.method === 'digilocker' ? 'DigiLocker' : 'Uploaded ID'} />
                      <KV k="Document" v={p.identity.file?.name ?? p.identity.ref ?? '—'} />
                      <KV k="Email" v={p.email || '—'} />
                      <Input label="Note to the organiser" multiline value={note} onChange={setNote} hint="Required to reject." />
                      <Actions<'verify' | 'reject'>
                        busy={busy}
                        keyPrefix={p.id}
                        items={[
                          ['verify', 'Verify identity', 'primary'],
                          ['reject', 'Reject', 'danger'],
                        ]}
                        onPress={(a) => run(`${p.id}${a}`, () => organiseAdmin.adminReviewIdentity(p.id, a, note), 'Identity updated')}
                      />
                    </>
                  )}
                </Card>
              ))
            ) : (
              <EmptyNote title="No IDs waiting" />
            ))}

          {tab === 'requests' &&
            (q.requests.length ? (
              q.requests.map((t) => (
                <Card key={t.id} style={styles.gap8}>
                  <Head
                    title={t.name}
                    sub={`${t.organiserName} · ${sportName(t.sport)} · ${dateLabel(t.startDate)}`}
                    right={t.requestStatus ? <ServiceStatusPill s={t.requestStatus} /> : <TournamentStatusPill s={t.status} />}
                    onPress={() => toggle(t.id)}
                    open={open === t.id}
                  />
                  {open === t.id && <RequestPanel t={t} busy={busy} note={note} setNote={setNote} run={run} />}
                </Card>
              ))
            ) : (
              <EmptyNote title="No individual requests waiting" />
            ))}

          {tab === 'organisations' &&
            (q.organisations.length ? (
              q.organisations.map((o) => (
                <Card key={o.id} style={styles.gap8}>
                  <Head
                    title={o.name}
                    sub={`${orgTypeLabel(o.type)} · ${o.address.city} · owner ${o.ownerName}`}
                    right={<OrgStatusPill s={o.status} />}
                    onPress={() => toggle(o.id)}
                    open={open === o.id}
                  />
                  {open === o.id && (
                    <>
                      <KV k="Registration no." v={o.registrationNumber} />
                      <KV k="Sports" v={o.sports.map(sportName).join(', ')} />
                      <KV k="Address" v={`${o.address.line}, ${o.address.city}, ${o.address.district} ${o.address.pin}`} />
                      <KV k="Contact" v={`${o.phone} · ${o.email}`} />
                      <KV k="Representative" v={`${o.representative.name}, ${o.representative.designation} · ${o.representative.idType} ${o.representative.idNumber}`} />
                      <KV k="Documents" v={o.documents.map((d) => `${ORG_DOC_KINDS.find((k) => k.id === d.kind)?.label}: ${d.file.name}`).join('\n')} />
                      <Input label="Note to the organisation" multiline value={note} onChange={setNote} hint="Required to ask for changes or reject." />
                      <Actions<OrgAction>
                        busy={busy}
                        items={[
                          ...(o.status === 'submitted' ? [['start_review', 'Start review', 'outline'] as const] : []),
                          ['verify', 'Verify', 'primary'],
                          ['request_changes', 'Ask for changes', 'outline'],
                          ['reject', 'Reject', 'danger'],
                        ]}
                        onPress={(a) => run(`${o.id}${a}`, () => organiseAdmin.adminReviewOrganisation(o.id, a, note), 'Done')}
                        keyPrefix={o.id}
                      />
                    </>
                  )}
                </Card>
              ))
            ) : (
              <EmptyNote title="No organisations waiting" />
            ))}

          {/* Venues players find in Explore Venues live on the tournament server; below are organisers' own venues. */}
          {tab === 'venues' && <Btn kind="navy" icon="location" label="Explore Venues: check and edit" onPress={() => router.push('/venues/checks')} />}
          {tab === 'venues' &&
            (q.venues.length ? (
              q.venues.map((v) => (
                <Card key={v.id} style={styles.gap8}>
                  <Head
                    title={v.name}
                    sub={`${v.orgName} · ${v.ownership === 'external' ? 'External venue' : 'Organisation venue'}`}
                    right={<VenueStatusPill s={v.status} />}
                    onPress={() => toggle(v.id)}
                    open={open === v.id}
                  />
                  {open === v.id && (
                    <>
                      <KV k="Address" v={`${v.address.line}, ${v.address.city} ${v.address.pin}`} />
                      <KV k="Map" v={v.location ? `${v.location.lat}, ${v.location.lng}` : ''} />
                      <KV
                        k="Authorisation"
                        v={`${AUTH_KINDS.find((k) => k.id === v.authorisation.kind)?.label}${v.authorisation.reference ? ` · ${v.authorisation.reference}` : ''}`}
                      />
                      <KV k="Document" v={v.authorisation.document?.name ?? 'None'} />
                      <KV k="Contact" v={`${v.contactName} · ${v.contactPhone}`} />
                      <Input label="Note" multiline value={note} onChange={setNote} hint="Required to reject." />
                      <Actions
                        busy={busy}
                        keyPrefix={v.id}
                        items={[
                          ['verify', 'Verify venue', 'primary'],
                          ['reject', 'Reject', 'danger'],
                        ]}
                        onPress={(a) => run(`${v.id}${a}`, () => organiseAdmin.adminReviewVenue(v.id, a as 'verify' | 'reject', note), 'Done')}
                      />
                    </>
                  )}
                </Card>
              ))
            ) : (
              <EmptyNote title="No venues waiting" />
            ))}

          {tab === 'tournaments' &&
            (q.tournaments.length ? (
              q.tournaments.map((t) => (
                <Card key={t.id} style={styles.gap8}>
                  <Head
                    title={t.name}
                    sub={`${t.orgName} · ${sportName(t.sport)} · ${dateLabel(t.startDate)}${t.changesPendingReview ? ' · changes to review' : ''}`}
                    right={<TournamentStatusPill s={t.status} phase={t.phase} />}
                    onPress={() => toggle(t.id)}
                    open={open === t.id}
                  />
                  {open === t.id && <TournamentReview id={t.id} note={note} setNote={setNote} busy={busy} run={run} />}
                </Card>
              ))
            ) : (
              <EmptyNote title="No tournaments waiting" />
            ))}

          {tab === 'publishing' &&
            (q.publishing.length ? (
              q.publishing.map((t) => (
                <Card key={t.id} style={styles.gap8}>
                  <Head title={t.name} sub={`${t.orgName} · approved · ${dateLabel(t.startDate)}`} right={<TournamentStatusPill s={t.status} />} />
                  <T size={12.5} color={sq.muted}>
                    The organisation usually publishes. Publish for them only when asked.
                  </T>
                  <Btn
                    small
                    label="Publish on their behalf"
                    onPress={() => run(`${t.id}pub`, () => organiseAdmin.adminPublishTournament(t.id), 'Published')}
                    busy={busy === `${t.id}pub`}
                  />
                </Card>
              ))
            ) : (
              <EmptyNote title="Nothing waiting to be published" />
            ))}

          {tab === 'withdrawals' &&
            (q.withdrawals.length ? (
              q.withdrawals.map((t) => (
                <Card key={t.id} style={styles.gap8}>
                  <Head
                    title={t.name}
                    sub={`${t.orgName} · ${sportName(t.sport)} · ${dateLabel(t.startDate)}`}
                    right={<TournamentStatusPill s={t.status} phase={t.phase} />}
                    onPress={() => toggle(t.id)}
                    open={open === t.id}
                  />
                  <T size={13.5} color={sq.text} lh={19}>
                    {t.withdrawal?.by}: “{t.withdrawal?.note}”
                  </T>
                  {open === t.id && (
                    <>
                      <T size={12.5} color={t.teams ? sq.red : sq.muted} lh={17}>
                        {t.teams ? `${t.teams} registered. They are told it won’t take place; any money they paid has to be returned.` : 'Nobody has registered.'}
                      </T>
                      <Input label="Note to the organiser" multiline value={note} onChange={setNote} hint="Required to keep it." />
                      <Actions<'accept' | 'keep'>
                        busy={busy}
                        keyPrefix={t.id}
                        items={[
                          ['accept', 'Withdraw it', 'danger'],
                          ['keep', 'Keep it', 'outline'],
                        ]}
                        onPress={(a) => run(`${t.id}${a}`, () => organiseAdmin.adminReviewWithdrawal(t.id, a, note), a === 'accept' ? 'Withdrawn' : 'The organiser is told')}
                      />
                    </>
                  )}
                </Card>
              ))
            ) : (
              <EmptyNote title="No withdrawal requests" />
            ))}

          {tab === 'monitor' &&
            (monitor?.length ? (
              monitor.map((t) => (
                <Card key={t.id} style={styles.gap8}>
                  <Head
                    title={t.name}
                    sub={`${t.orgName} · ${sportName(t.sport)} · ${t.entries}/${t.maxTeams} teams · ${t.completed}/${t.matches} played`}
                    right={t.live.length ? <Pill label={`${t.live.length} live`} tone="red" icon="radio" /> : <Pill label={t.phase ? t.phase.replace('_', ' ') : 'published'} />}
                  />
                  {t.live.map((m) => (
                    <View key={m.id} style={styles.liveRow}>
                      <T size={13.5} w={800} color={sq.text} style={styles.flex}>
                        {m.code} · {m.home} {m.live?.home ?? '–'} – {m.live?.away ?? '–'} {m.away}
                      </T>
                      <T size={12} color={m.scorer ? sq.muted : sq.red}>
                        {m.scorer ? `Scorer: ${m.scorer}` : 'No scorer'}
                      </T>
                    </View>
                  ))}
                  {t.unconfirmed ? (
                    <T size={12.5} color={sq.amber}>
                      {t.unconfirmed} result{t.unconfirmed > 1 ? 's' : ''} not confirmed by the organiser
                    </T>
                  ) : null}
                  {t.openComplaints ? (
                    <T size={12.5} color={sq.red}>
                      {t.openComplaints} open complaint{t.openComplaints > 1 ? 's' : ''}
                    </T>
                  ) : null}
                  <View style={styles.actions}>
                    <Btn small kind="outline" icon="eye-outline" label="Public page" onPress={() => router.push({ pathname: '/tournament/[id]', params: { id: t.id } })} />
                    <Btn small kind="outline" icon="add" label="Add stream / media" onPress={() => toggle(`media${t.id}`)} />
                  </View>
                  {open === `media${t.id}` ? <AdminMedia tid={t.id} busy={busy} run={run} /> : null}
                </Card>
              ))
            ) : (
              <EmptyNote title="No published tournaments" />
            ))}

          {tab === 'complaints' &&
            (complaints?.length ? (
              complaints.map((c) => (
                <Card key={c.id} style={styles.gap8}>
                  <Head
                    title={c.subject}
                    sub={`${c.tournamentName} · ${c.orgName} · from ${c.userName}`}
                    right={<Pill label={c.status.replace('_', ' ')} tone={c.status === 'open' ? 'red' : c.status === 'in_review' ? 'amber' : 'green'} />}
                    onPress={() => toggle(c.id)}
                    open={open === c.id}
                  />
                  {open === c.id && (
                    <>
                      <T size={13.5} color={sq.text} lh={19}>
                        {c.text}
                      </T>
                      {c.resolution ? <KV k="Outcome" v={c.resolution} /> : null}
                      <Input label="Outcome for the player" multiline value={note} onChange={setNote} hint="Required to resolve or dismiss. Sent to them." />
                      <Actions<ComplaintStatus>
                        busy={busy}
                        keyPrefix={c.id}
                        items={[
                          ['in_review', 'Start review', 'outline'],
                          ['resolved', 'Resolve', 'primary'],
                          ['dismissed', 'Dismiss', 'danger'],
                        ]}
                        onPress={(a) => run(`${c.id}${a}`, () => organiseAdmin.adminResolveComplaint(c.id, a, note), 'Updated')}
                      />
                    </>
                  )}
                </Card>
              ))
            ) : (
              <EmptyNote title="No complaints" />
            ))}

          {tab === 'audit' &&
            (auditLog?.length ? (
              <Card style={styles.gap8}>
                {auditLog.map((a) => (
                  <View key={a.id} style={styles.auditRow}>
                    <T size={13} w={700} color={sq.text}>
                      {a.label} · {a.action.replace(/_/g, ' ')}
                    </T>
                    <T size={11.5} color={sq.muted}>
                      {a.entity} · {a.actorName} · {new Date(a.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                    </T>
                    {a.note ? (
                      <T size={12} color={sq.text}>
                        {a.note}
                      </T>
                    ) : null}
                    {a.changes.map((c) => (
                      <T key={c.field} size={12} color={sq.text}>
                        {c.field}: {c.from || '—'} → {c.to || '—'}
                      </T>
                    ))}
                  </View>
                ))}
              </Card>
            ) : (
              <EmptyNote title="Nothing logged yet" />
            ))}

          {tab === 'support' && <AdminSupportPanel onChange={load} />}

          {tab === 'services' &&
            (q.services.length ? (
              q.services.map((r) => (
                <Card key={r.id} style={styles.gap8}>
                  <Head
                    title={r.name}
                    sub={`${r.tournamentName} · ${r.orgName} · starts ${dateLabel(r.startDate)}`}
                    right={<ServiceStatusPill s={r.status} />}
                    onPress={() => toggle(r.id)}
                    open={open === r.id}
                  />
                  {open === r.id && <ServiceUpdater r={r} busy={busy} note={note} setNote={setNote} run={run} />}
                </Card>
              ))
            ) : (
              <EmptyNote title="No open service requests" />
            ))}
        </ScrollView>
      )}
    </View>
  );
}

function Head({ title, sub, right, onPress, open }: { title: string; sub: string; right: React.ReactNode; onPress?: () => void; open?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={styles.head} accessibilityRole="button" accessibilityState={{ expanded: !!open }}>
      <View style={styles.flex}>
        <T size={15} w={800} color={sq.text}>
          {title}
        </T>
        <T size={12.5} color={sq.muted}>
          {sub}
        </T>
      </View>
      {right}
      {onPress ? <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={sq.muted} /> : null}
    </Pressable>
  );
}

function Actions<A extends string>({
  items,
  onPress,
  busy,
  keyPrefix,
}: {
  items: readonly (readonly [A, string, 'primary' | 'outline' | 'danger'])[];
  onPress: (a: A) => void;
  busy: string | null;
  keyPrefix: string;
}) {
  return (
    <View style={styles.actions}>
      {items.map(([a, label, kind]) => (
        <Btn key={a} small kind={kind} label={label} onPress={() => onPress(a)} busy={busy === `${keyPrefix}${a}`} />
      ))}
    </View>
  );
}

type Run = (key: string, fn: () => Promise<unknown>, done: string) => Promise<void>;

const plusDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * An individual's MM Managed request: review → quotation (amount, scope, validity) → the organiser accepts → MM marks
 * the agreement received (or they sign it) → confirmed → assign officials → approve → publish. Never confirmed
 * before both the quotation and the agreement are accepted (the server enforces it too).
 */
function RequestPanel({ t, busy, note, setNote, run }: { t: AdminQueue['requests'][number]; busy: string | null; note: string; setNote: (s: string) => void; run: Run }) {
  const [amount, setAmount] = useState(0);
  const [scope, setScope] = useState('Planning, venue, registration, officials, fixtures, live scoring, operations and results.');
  const [validUntil, setValidUntil] = useState(plusDays(14));
  const [assignee, setAssignee] = useState('');
  const rid = t.requestId;
  const rs = t.requestStatus;
  return (
    <View style={styles.gap8}>
      <KV k="Stage" v={`${t.status.replace('_', ' ')} · request ${rs ? SERVICE_STATUS_LABEL[rs].toLowerCase() : 'not created'}`} />
      {rid && rs === 'requested' && t.status === 'under_review' ? (
        <>
          <NumberInput label="Quotation amount" prefix="₹" value={amount} onChange={setAmount} />
          <Input label="Scope" multiline value={scope} onChange={setScope} />
          <Input label="Valid until (YYYY-MM-DD)" value={validUntil} onChange={setValidUntil} />
          <Btn
            small
            label="Send quotation"
            busy={busy === `${rid}q`}
            onPress={() => run(`${rid}q`, () => organiseAdmin.adminUpdateServiceRequest(rid, { status: 'quotation_sent', quote: { amount, note, scope, validUntil } }), 'Quotation sent')}
          />
        </>
      ) : null}
      {rid && rs === 'requested' && t.status === 'submitted' ? (
        <T size={12.5} color={sq.muted}>
          Start the review below before sending a quotation.
        </T>
      ) : null}
      {rs === 'quotation_sent' ? (
        <T size={12.5} color={sq.muted}>
          Waiting for the organiser to accept the quotation.
        </T>
      ) : null}
      {rid && rs === 'accepted' ? (
        <Btn small label="Mark agreement received" busy={busy === `${rid}a`} onPress={() => run(`${rid}a`, () => organiseAdmin.adminMarkAgreement(rid), 'Agreement received · confirmed')} />
      ) : null}
      {rid && rs === 'confirmed' ? (
        <>
          <Input label="Officials assigned" value={assignee} onChange={setAssignee} hint="e.g. 2 BWF-certified umpires, 1 scorer" />
          <Btn
            small
            kind="outline"
            label="Assign officials"
            busy={busy === `${rid}s`}
            onPress={() => run(`${rid}s`, () => organiseAdmin.adminUpdateServiceRequest(rid, { status: 'assigned', assignee, note }), 'Officials assigned')}
          />
        </>
      ) : null}
      {t.status === 'approved' ? (
        <Btn small label="Publish" busy={busy === `${t.id}pub`} onPress={() => run(`${t.id}pub`, () => organiseAdmin.adminPublishTournament(t.id), 'Published')} />
      ) : (
        <TournamentReview id={t.id} note={note} setNote={setNote} busy={busy} run={run} />
      )}
    </View>
  );
}

function TournamentReview({ id, note, setNote, busy, run }: { id: string; note: string; setNote: (s: string) => void; busy: string | null; run: Run }) {
  const [t, setT] = useState<(OrgTournamentView & { liveVenues: Venue[]; issues: ValidationIssues }) | null>(null);
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  useFocusEffect(
    useCallback(() => {
      organiseAdmin.adminGetTournament(id).then((x) => {
        setT(x);
        setChecks(x.checklist);
      });
    }, [id]),
  );
  if (!t) return <Loading />;
  const issueList = Object.values(t.issues).flatMap((x) => Object.values(x ?? {}));
  const pendingChanges = t.audit.filter((a) => a.action === 'material_change');
  const reviewing = t.status === 'submitted' || t.status === 'under_review';
  const ticked = REVIEW_CHECKLIST.filter((c) => checks[c.id]).length;
  return (
    <View style={styles.gap8}>
      <KV k="Organisation" v={`${t.org.name} (${t.org.status})`} />
      <KV k="Dates" v={`${dateLabel(t.schedule.startDate)} – ${dateLabel(t.schedule.endDate)} · reg. ${dateLabel(t.schedule.regOpen)}–${dateLabel(t.schedule.regClose)}`} />
      <KV k="Fee" v={t.registration.feeType === 'free' ? 'Free' : `${inr(t.registration.fee)} per ${t.registration.feeUnit}`} />
      <KV k="Prizes" v={`${inr(t.prizes.winner)} / ${inr(t.prizes.runnerUp)}`} />
      <KV k="Model" v={modelLabel(t.management.model)} />
      {t.venues.map((s) => {
        const live = t.liveVenues.find((v) => v.id === s.venueId);
        return (
          <KV
            key={s.venueId}
            k={s.primary ? 'Main venue' : 'Venue'}
            v={`${s.name} · saved: ${s.status} · now: ${live?.status ?? 'deleted'}${live && live.name !== s.name ? ` (now “${live.name}”)` : ''}`}
          />
        );
      })}
      {issueList.length ? <Banner tone="red" icon="alert-circle" title="Rule checks failing" body={issueList.join('\n')} /> : null}
      {t.changesPendingReview && pendingChanges[0] ? (
        <Banner title="Changes after approval" body={pendingChanges[0].changes.map((c) => `${c.field}: ${c.from} → ${c.to}`).join('\n')} />
      ) : null}
      {reviewing && (
        <>
          <T size={13} w={800} color={sq.text}>
            Checklist · {ticked}/{REVIEW_CHECKLIST.length}
          </T>
          {REVIEW_CHECKLIST.map((c) => (
            <Pressable
              key={c.id}
              onPress={() => setChecks((x) => ({ ...x, [c.id]: !x[c.id] }))}
              style={styles.check}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: !!checks[c.id] }}
            >
              <Ionicons name={checks[c.id] ? 'checkbox' : 'square-outline'} size={20} color={checks[c.id] ? sq.navy : sq.muted} />
              <T size={13.5} color={sq.text}>
                {c.label}
              </T>
            </Pressable>
          ))}
        </>
      )}
      <Input label="Note to the organiser" multiline value={note} onChange={setNote} hint="Required to ask for changes, reject or suspend." />
      <Actions<TournamentAction>
        busy={busy}
        keyPrefix={id}
        items={
          reviewing
            ? [
                ...(t.status === 'submitted' ? [['start_review', 'Start review', 'outline'] as const] : []),
                ['approve', 'Approve', 'primary'],
                ['request_changes', 'Ask for changes', 'outline'],
                ['reject', 'Reject', 'danger'],
              ]
            : [
                ['clear_changes', 'Accept changes', 'primary'],
                ['suspend', 'Suspend', 'danger'],
              ]
        }
        onPress={(a) => run(`${id}${a}`, () => organiseAdmin.adminReviewTournament(id, a, note, checks), 'Done')}
      />
    </View>
  );
}

function ServiceUpdater({ r, busy, note, setNote, run }: { r: AdminQueue['services'][number]; busy: string | null; note: string; setNote: (s: string) => void; run: Run }) {
  const [amount, setAmount] = useState(0);
  const [assignee, setAssignee] = useState(r.officialId ? (officialById(r.officialId)?.name ?? '') : '');
  const next = NEXT[r.status] ?? [];
  return (
    <View style={styles.gap8}>
      <KV k="Quantity" v={String(r.quantity)} />
      <KV k="Dates" v={r.dates.map(dateLabel).join(', ')} />
      {r.location ? <KV k="Location" v={r.location} /> : null}
      {r.notes ? <KV k="Notes" v={r.notes} /> : null}
      {r.quote ? <KV k="Quotation" v={inr(r.quote.amount)} /> : null}
      {r.status === 'quotation_sent' ? (
        <T size={12.5} color={sq.muted}>
          Waiting for the organisation to accept the quotation.
        </T>
      ) : null}
      {next.includes('quotation_sent') && <NumberInput label="Quotation amount" prefix="₹" value={amount} onChange={setAmount} />}
      {next.includes('assigned') && <Input label="Assigned to" value={assignee} onChange={setAssignee} />}
      <Input label="Internal note" value={note} onChange={setNote} />
      <View style={styles.actions}>
        {next.map((s) => (
          <Btn
            key={s}
            small
            kind={s === 'cancelled' ? 'danger' : 'primary'}
            label={s === 'quotation_sent' ? 'Send quotation' : `Mark ${SERVICE_STATUS_LABEL[s].toLowerCase()}`}
            busy={busy === `${r.id}${s}`}
            onPress={() =>
              run(
                `${r.id}${s}`,
                () => organiseAdmin.adminUpdateServiceRequest(r.id, { status: s, quote: s === 'quotation_sent' ? { amount, note } : undefined, assignee, note }),
                'Updated',
              )
            }
          />
        ))}
      </View>
    </View>
  );
}

/** MM media services: add a stream, highlights or photos to any published tournament. */
function AdminMedia({ tid, busy, run }: { tid: string; busy: string | null; run: Run }) {
  const [kind, setKind] = useState<'stream' | 'highlight' | 'photo'>('stream');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  return (
    <View style={styles.gap8}>
      <Segments
        label="Type"
        value={kind}
        options={[
          { label: 'Live stream', v: 'stream' },
          { label: 'Highlights', v: 'highlight' },
          { label: 'Photo link', v: 'photo' },
        ]}
        onChange={setKind}
      />
      <Input label="Title" value={title} onChange={setTitle} />
      <Input label="Link (https)" value={url} onChange={setUrl} />
      <Btn
        small
        label="Add to the tournament page"
        busy={busy === `m${tid}`}
        onPress={() => run(`m${tid}`, () => organiseAdmin.adminAddMedia(tid, { kind, title, url }), 'Media added')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: sq.page },
  body: { padding: 18, gap: 12 },
  flex: { flex: 1, minWidth: 0 },
  gap8: { gap: 8 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: sq.redTint, borderRadius: 8, padding: 8 },
  auditRow: { gap: 2, borderBottomWidth: 1, borderBottomColor: sq.border, paddingBottom: 8 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 36 },
  // Never squeezed by the page below, or the tabs end up on the line. Same space above (from the title) and below.
  tabsScroll: { flexGrow: 0, flexShrink: 0, backgroundColor: sq.white, borderBottomWidth: 1, borderBottomColor: sq.border },
  tabs: { paddingHorizontal: 14, paddingBottom: 18, gap: 6 },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: sq.page },
  tabOn: { backgroundColor: sq.lime },
  count: { minWidth: 18, height: 18, borderRadius: 9, backgroundColor: sq.red, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
});
