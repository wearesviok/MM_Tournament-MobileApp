import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Linking, Pressable, ScrollView, Share, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { DURATION_LABEL, formatLabel, sportName, venueTypeLabel } from '@/organise/config';
import type { EntryPlayer, PublicTournament } from '@/organise/types';
import { T } from '@/screens/onboarding/kit';
import { Btn, Card, EmptyNote, ErrorNote, Loading, NavyFill, Pill, sq } from '@/screens/squad/kit';
import { errorText, isOrganiseError, organise } from '@/services/organise';
import { useLoginGate } from '@/state/loginGate';
import { useToast } from '@/state/toast';
import { fontFamily } from '@/theme';
import { HeaderMenu } from '@/screens/support/parts';
import { Banner, dateLabel, inr, Input, KV, Segments, useOrganiseSession } from './kit';
import { MatchRow, TableView } from './matchParts';

type Tab = 'overview' | 'teams' | 'fixtures' | 'table' | 'results' | 'venue' | 'organiser' | 'rules' | 'media' | 'updates';
const PHASE_LABEL: Record<string, string> = {
  upcoming: 'Upcoming',
  registration_open: 'Registration open',
  registration_closed: 'Registration closed',
  live: 'Live now',
  completed: 'Completed',
};

/** /tournament/[id] for organiser tournaments: the public page players see, register from and follow. */
export function PublicTournamentScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { requireAuth } = useLoginGate();
  const { me } = useOrganiseSession();
  const toast = useToast();
  const [t, setT] = useState<PublicTournament | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('overview');
  const [sheet, setSheet] = useState<null | 'register' | 'squad' | 'report'>(null);

  const load = useCallback(() => {
    organise
      .publicTournament(id)
      .then(setT)
      .catch((e) => setError(isOrganiseError(e, 'NOT_FOUND') ? 'This tournament isn’t available.' : errorText(e)));
  }, [id]);
  useFocusEffect(load);

  if (error || !t)
    return (
      <View style={[styles.root, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={() => router.back()} style={styles.backLight} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={22} color={sq.text} />
        </Pressable>
        <View style={styles.pad}>{error ? <ErrorNote text={error} onRetry={load} /> : <Loading />}</View>
      </View>
    );

  const names = Object.fromEntries([...t.teams.map((x) => [x.id, x.name]), ...(t.myEntry ? [[t.myEntry.id, t.myEntry.name]] : [])]);
  const main = t.venues.find((v) => v.primary) ?? t.venues[0];
  const done = t.matches.filter((m) => m.status === 'completed' && m.summary !== 'Bye');
  const upcoming = t.matches.filter((m) => m.status !== 'completed' && m.status !== 'cancelled');
  const tabs: { id: Tab; label: string; show: boolean }[] = [
    { id: 'overview', label: 'Overview', show: true },
    { id: 'teams', label: `Teams · ${t.teams.length}`, show: true },
    { id: 'fixtures', label: 'Fixtures', show: upcoming.length > 0 },
    { id: 'table', label: 'Points table', show: t.table.length > 0 },
    { id: 'results', label: 'Results', show: done.length > 0 },
    { id: 'venue', label: 'Venue', show: t.venues.length > 0 },
    { id: 'organiser', label: 'Organiser', show: true },
    { id: 'rules', label: 'Rules', show: true },
    { id: 'media', label: 'Media', show: t.media.length > 0 },
    { id: 'updates', label: 'Updates', show: t.announcements.length > 0 },
  ];
  const regOpen = t.phase === 'registration_open';
  const share = () =>
    Share.share({ message: `${t.basics.name} · ${sportName(t.basics.sport)} · ${dateLabel(t.schedule.startDate)}${main ? ` at ${main.name}` : ''}. On Mera Maidaan.` }).catch(
      () => {},
    );
  const withdraw = async () => {
    if (!t.myEntry) return;
    try {
      await organise.withdrawEntry(t.myEntry.id);
      toast.show('Registration withdrawn');
      load();
    } catch (e) {
      toast.show(errorText(e));
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 110 }} stickyHeaderIndices={[2]}>
        {/* Header */}
        <View style={[styles.hero, { paddingTop: insets.top + 10 }]}>
          <NavyFill radius={0} />
          {t.basics.poster ? <Image source={{ uri: t.basics.poster.uri }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
          {t.basics.poster ? <View style={styles.dim} /> : null}
          <View style={styles.heroBar}>
            <Pressable onPress={() => router.back()} style={styles.round} accessibilityRole="button" accessibilityLabel="Back">
              <Ionicons name="chevron-back" size={22} color={sq.white} />
            </Pressable>
            <View style={styles.heroBtns}>
              <Pressable onPress={share} style={styles.round} accessibilityRole="button" accessibilityLabel="Share tournament">
                <Ionicons name="share-social-outline" size={20} color={sq.white} />
              </Pressable>
              <HeaderMenu light about={{ type: 'tournament', id: t.id, label: t.basics.name }} />
            </View>
          </View>
          <View style={styles.pills}>
            <Pill label={sportName(t.basics.sport)} tone="lime" />
            {t.org.verified && t.status === 'published' ? <Pill label="MM Verified" tone="green" icon="shield-checkmark" /> : null}
            {t.phase ? (
              <Pill label={PHASE_LABEL[t.phase]!} tone={t.phase === 'live' ? 'red' : 'navy'} icon={t.phase === 'live' ? 'radio' : undefined} />
            ) : (
              <Pill label={`Preview · ${t.status}`} tone="amber" />
            )}
          </View>
          <T size={28} w={800} color={sq.white} lh={33} accessibilityRole="header" style={{ fontFamily: fontFamily.bodyHeavyItalic }}>
            {t.basics.name}
          </T>
          <View style={styles.orgRow}>
            {t.org.logo ? <Image source={{ uri: t.org.logo.uri }} style={styles.logo} /> : <Ionicons name="business" size={16} color={sq.lime} />}
            <T size={13.5} w={700} color={sq.white}>
              {t.org.name}
            </T>
          </View>
          <T size={13} color={sq.mutedOnNavy}>
            {dateLabel(t.schedule.startDate)}
            {t.schedule.endDate !== t.schedule.startDate ? ` – ${dateLabel(t.schedule.endDate)}` : ''}
            {main ? ` · ${main.name}, ${main.address.city}` : ''}
          </T>
        </View>

        {/* Key information */}
        <View style={styles.pad}>
          <View style={styles.grid}>
            <Info icon="people" k="Teams" v={`${t.teams.length} / ${t.format.maxTeams}`} />
            <Info
              icon="calendar"
              k={regOpen ? 'Reg. closes' : 'Registration'}
              v={regOpen ? dateLabel(t.schedule.regClose) : t.phase === 'upcoming' ? `Opens ${dateLabel(t.schedule.regOpen)}` : 'Closed'}
            />
            <Info icon="cash" k="Entry fee" v={t.registration.feeType === 'free' ? 'Free' : `${inr(t.registration.fee)} / ${t.registration.feeUnit}`} />
            <Info icon="trophy" k="Prize pool" v={t.prizes.winner + t.prizes.runnerUp ? inr(t.prizes.winner + t.prizes.runnerUp) : 'Trophies'} />
            <Info icon="person" k="Age · gender" v={`${t.registration.age} · ${t.registration.gender}`} />
            <Info icon="git-network" k="Format" v={formatLabel(t.format.type)} />
          </View>
          {t.myEntry ? (
            <Card style={styles.mineCard}>
              <View style={styles.row}>
                <View style={styles.flex}>
                  <T size={12} w={800} color={sq.muted} upper em={0.06}>
                    Your registration
                  </T>
                  <T size={15.5} w={800} color={sq.text}>
                    {t.myEntry.name} · {t.myEntry.players.length} players
                  </T>
                </View>
                <Pill
                  label={{ pending: 'Waiting for approval', approved: 'Confirmed', rejected: 'Not accepted', withdrawn: 'Withdrawn' }[t.myEntry.status]}
                  tone={t.myEntry.status === 'approved' ? 'green' : t.myEntry.status === 'pending' ? 'amber' : 'red'}
                />
              </View>
              {t.myEntry.note ? (
                <T size={12.5} color={sq.text}>
                  Organiser: {t.myEntry.note}
                </T>
              ) : null}
              {t.registration.feeType === 'paid' && !t.myEntry.paid ? (
                <T size={12.5} color={sq.amber}>
                  Fee {inr(t.registration.fee)} not received yet. {t.prizes.paymentInstructions}
                </T>
              ) : null}
              {t.myEntry.status !== 'rejected' ? (
                <View style={styles.actions}>
                  <Btn small kind="outline" icon="people-outline" label="Edit squad" onPress={() => setSheet('squad')} />
                  {!t.matches.length ? <Btn small kind="ghost" label="Withdraw" onPress={withdraw} /> : null}
                </View>
              ) : null}
            </Card>
          ) : null}
        </View>

        {/* Tabs (sticky) */}
        <View style={styles.tabsWrap}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs} accessibilityRole="tablist">
            {tabs
              .filter((x) => x.show)
              .map((x) => (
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
                </Pressable>
              ))}
          </ScrollView>
        </View>

        <View style={styles.pad}>
          {tab === 'overview' && (
            <>
              {t.announcements[0] ? <Banner tone="navy" icon="megaphone" title="Latest update" body={t.announcements[0].text} /> : null}
              {t.basics.description || t.basics.objectives ? (
                <Card style={styles.gap8}>
                  {t.basics.description ? (
                    <T size={14} color={sq.text} lh={20}>
                      {t.basics.description}
                    </T>
                  ) : null}
                  {t.basics.objectives ? (
                    <T size={13} color={sq.muted} lh={18}>
                      {t.basics.objectives}
                    </T>
                  ) : null}
                </Card>
              ) : null}
              <Card style={styles.gap2}>
                <KV k="Format" v={`${formatLabel(t.format.type)} · ${t.format.matchDuration} ${DURATION_LABEL[t.format.durationUnit]}`} />
                <KV k="Squad" v={`${t.format.playersPerTeam} on the field · up to ${t.format.squadSize} players`} />
                <KV k="Category" v={`${t.basics.category} · ${t.registration.skill}`} />
                <KV k="Entries" v={t.registration.mode === 'both' ? 'Teams and individuals' : t.registration.mode === 'team' ? 'Teams' : 'Individuals'} />
                <KV k="Squad deadline" v={dateLabel(t.schedule.squadDeadline)} />
                <KV k="Fixtures out" v={dateLabel(t.schedule.fixturesDate)} />
              </Card>
              <Card style={styles.gap2}>
                <T size={13} w={800} color={sq.text}>
                  Prizes
                </T>
                <KV k="Winner" v={t.prizes.winner ? inr(t.prizes.winner) : 'Trophy'} />
                <KV k="Runner-up" v={t.prizes.runnerUp ? inr(t.prizes.runnerUp) : 'Trophy'} />
                {t.prizes.mvp ? <KV k="Individual" v={[t.prizes.mvp, t.prizes.bestPlayer, t.prizes.others].filter(Boolean).join(', ')} /> : null}
              </Card>
              {upcoming.length ? <Btn kind="outline" icon="calendar-outline" label="View fixtures" onPress={() => setTab('fixtures')} /> : null}
            </>
          )}

          {tab === 'teams' &&
            (t.teams.length ? (
              <>
                {t.pendingCount ? (
                  <T size={12.5} color={sq.muted}>
                    {t.pendingCount} more waiting for the organiser’s approval.
                  </T>
                ) : null}
                {t.teams.map((x) => (
                  <Card key={x.id} style={styles.row}>
                    <View style={styles.crest}>
                      <T size={13} w={900} color={sq.navy}>
                        {x.name
                          .split(/\s+/)
                          .map((w) => w[0])
                          .join('')
                          .slice(0, 3)
                          .toUpperCase()}
                      </T>
                    </View>
                    <View style={styles.flex}>
                      <T size={14.5} w={800} color={sq.text}>
                        {x.name}
                      </T>
                      <T size={12.5} color={sq.muted}>
                        {x.kind === 'individual' ? 'Individual' : `${x.players} players`}
                        {x.group ? ` · Group ${x.group}` : ''}
                      </T>
                    </View>
                    <Pill label="Approved" tone="green" />
                  </Card>
                ))}
              </>
            ) : (
              <EmptyNote title="No teams confirmed yet" body={regOpen ? 'Be the first to register.' : undefined} />
            ))}

          {tab === 'fixtures' && upcoming.map((m) => <MatchRow key={m.id} m={m} names={names} sport={t.basics.sport} mine={t.myEntry?.id} />)}
          {tab === 'table' && <TableView table={t.table} sport={t.basics.sport} highlight={t.myEntry?.id} />}
          {tab === 'results' &&
            [...done].reverse().map((m) => {
              const media = t.media.filter((x) => x.matchId === m.id);
              return (
                <View key={m.id} style={styles.gap6}>
                  <MatchRow m={m} names={names} sport={t.basics.sport} mine={t.myEntry?.id} />
                  {media.map((x) => (
                    <MediaLink key={x.id} kind={x.kind} title={x.title} url={x.url} />
                  ))}
                </View>
              );
            })}

          {tab === 'venue' &&
            t.venues.map((v) => (
              <Card key={v.venueId} style={styles.gap6}>
                <T size={15.5} w={800} color={sq.text}>
                  {v.name}
                  {v.primary && t.venues.length > 1 ? ' · main venue' : ''}
                </T>
                <T size={13} color={sq.muted} lh={18}>
                  {venueTypeLabel(v.type)} · {v.address.line}, {v.address.city}, {v.address.district} {v.address.pin}
                </T>
                {v.facilities.length ? (
                  <View style={styles.pillWrap}>
                    {v.facilities.map((f) => (
                      <Pill key={f} label={f} />
                    ))}
                  </View>
                ) : null}
                {v.location ? (
                  <View style={styles.actions}>
                    <Btn
                      small
                      kind="navy"
                      icon="navigate"
                      label="Directions"
                      onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${v.location!.lat},${v.location!.lng}`)}
                    />
                    <Btn
                      small
                      kind="outline"
                      icon="map-outline"
                      label="Map"
                      onPress={() => Linking.openURL(`https://www.google.com/maps?q=${v.location!.lat},${v.location!.lng}`)}
                    />
                  </View>
                ) : null}
              </Card>
            ))}

          {tab === 'organiser' && (
            <>
              <Card style={styles.gap6}>
                <View style={styles.row}>
                  <T size={16} w={800} color={sq.text} style={styles.flex}>
                    {t.org.name}
                  </T>
                  {t.org.verified ? <Pill label="MM Verified organisation" tone="green" icon="shield-checkmark" /> : null}
                </View>
                <T size={12.5} color={sq.muted}>
                  Verified by Mera Maidaan: registration, address and the authorised representative were checked.
                </T>
                <KV k="Contact" v={t.basics.contactName} />
                <KV k="Phone" v={t.basics.contactPhone || t.org.phone} />
                <KV k="Email" v={t.basics.contactEmail || t.org.email} />
                {t.org.website ? <KV k="Website" v={t.org.website} /> : null}
                <View style={styles.actions}>
                  <Btn small kind="navy" icon="call" label="Call" onPress={() => Linking.openURL(`tel:${(t.basics.contactPhone || t.org.phone).replace(/\s/g, '')}`)} />
                  <Btn small kind="outline" icon="mail-outline" label="Email" onPress={() => Linking.openURL(`mailto:${t.basics.contactEmail || t.org.email}`)} />
                </View>
              </Card>
              {me ? <Btn kind="ghost" icon="flag-outline" label="Report a problem to Mera Maidaan" onPress={() => setSheet('report')} /> : null}
            </>
          )}

          {tab === 'rules' && (
            <Card style={styles.gap8}>
              <Section
                title="Eligibility"
                body={[
                  t.registration.requirements,
                  `Age: ${t.registration.age} · Gender: ${t.registration.gender} · ${t.registration.skill}`,
                  t.registration.documents.length ? `Bring: ${t.registration.documents.join(', ')}` : '',
                ]
                  .filter(Boolean)
                  .join('\n')}
              />
              <Section title="Competition rules" body={[t.prizes.rules, t.format.rules].filter(Boolean).join('\n')} />
              <Section title="Registration terms" body={t.registration.terms} />
              <Section title="Terms and conditions" body={t.prizes.terms} />
              <Section title="Cancellation" body={t.prizes.cancellationPolicy} />
              {t.registration.feeType === 'paid' ? <Section title="Refunds" body={t.prizes.refundPolicy} /> : null}
            </Card>
          )}

          {tab === 'media' && t.media.map((x) => <MediaLink key={x.id} kind={x.kind} title={x.title} url={x.url} />)}

          {tab === 'updates' &&
            t.announcements.map((a) => (
              <Card key={a.id} style={styles.gap6}>
                <T size={14} color={sq.text} lh={20}>
                  {a.text}
                </T>
                <T size={12} color={sq.muted}>
                  {new Date(a.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} · {a.by}
                </T>
              </Card>
            ))}
        </View>
      </ScrollView>

      {/* Primary actions */}
      <View style={[styles.bar, { paddingBottom: insets.bottom + 12 }]}>
        {t.canRegister ? (
          <>
            {t.registration.mode !== 'individual' ? <Btn label="Register team" icon="people" onPress={() => setSheet('register')} flex /> : null}
            {t.registration.mode !== 'team' ? (
              <Btn kind={t.registration.mode === 'both' ? 'outline' : 'primary'} label="Register" icon="person" onPress={() => setSheet('register')} flex />
            ) : null}
          </>
        ) : (
          <View style={styles.flex}>
            <T size={13} w={700} color={sq.text} numberOfLines={2}>
              {!me && regOpen ? 'Sign in to register.' : t.registrationNote || (t.myEntry ? 'You’re registered.' : '')}
            </T>
          </View>
        )}
        {!t.canRegister && !me && regOpen ? <Btn small label="Sign in" onPress={() => requireAuth('joinTournament')} /> : null}
        {!t.canRegister && t.matches.length ? <Btn small kind="navy" label="Fixtures" onPress={() => setTab(upcoming.length ? 'fixtures' : 'results')} /> : null}
        <Btn small kind="outline" icon="share-social-outline" label="" accessibilityLabel="Share tournament" onPress={share} />
      </View>

      <RegisterSheet t={t} visible={sheet === 'register'} meName={me?.name ?? ''} onClose={() => setSheet(null)} onDone={load} />
      {t.myEntry ? <SquadSheet visible={sheet === 'squad'} entryId={t.myEntry.id} players={t.myEntry.players} onClose={() => setSheet(null)} onDone={load} /> : null}
      <ReportSheet visible={sheet === 'report'} tid={t.id} onClose={() => setSheet(null)} />
    </View>
  );
}

function Info({ icon, k, v }: { icon: keyof typeof Ionicons.glyphMap; k: string; v: string }) {
  return (
    <View style={styles.info}>
      <Ionicons name={icon} size={16} color={sq.navy} />
      <T size={11} w={800} color={sq.muted} upper em={0.05} numberOfLines={1}>
        {k}
      </T>
      <T size={14} w={800} color={sq.text} numberOfLines={2}>
        {v}
      </T>
    </View>
  );
}

function Section({ title, body }: { title: string; body: string }) {
  if (!body.trim()) return null;
  return (
    <View style={styles.gap2}>
      <T size={13.5} w={800} color={sq.text}>
        {title}
      </T>
      {body.split('\n').map((line, i) => (
        <T key={i} size={13.5} color={sq.text} lh={19}>
          • {line}
        </T>
      ))}
    </View>
  );
}

function MediaLink({ kind, title, url }: { kind: 'photo' | 'highlight' | 'stream'; title: string; url: string }) {
  const icon = kind === 'stream' ? 'videocam' : kind === 'highlight' ? 'play-circle' : 'image';
  return (
    <Pressable onPress={() => /^https:/.test(url) && Linking.openURL(url)} style={styles.media} accessibilityRole="link" accessibilityLabel={`${kind}: ${title}`}>
      {kind === 'photo' ? <Image source={{ uri: url }} style={styles.thumb} contentFit="cover" /> : <Ionicons name={icon} size={24} color={kind === 'stream' ? sq.red : sq.navy} />}
      <T size={14} w={700} color={sq.text} style={styles.flex} numberOfLines={2}>
        {title}
      </T>
      <Pill label={kind === 'stream' ? 'Live stream' : kind === 'highlight' ? 'Highlights' : 'Photo'} tone={kind === 'stream' ? 'red' : 'grey'} />
    </Pressable>
  );
}

/** Editable list of players (name + optional role). */
export function PlayersEditor({ players, onChange, min, max }: { players: EntryPlayer[]; onChange: (p: EntryPlayer[]) => void; min: number; max: number }) {
  return (
    <View style={styles.gap8}>
      <T size={12.5} w={800} color={sq.text} upper em={0.06}>
        Players · {players.filter((p) => p.name.trim().length >= 2).length} ({min}–{max})
      </T>
      {players.map((p, i) => (
        <View key={i} style={styles.playerRow}>
          <T size={13} w={800} color={sq.muted} style={styles.num}>
            {i + 1}
          </T>
          <TextInput
            value={p.name}
            onChangeText={(name) => onChange(players.map((x, k) => (k === i ? { ...x, name } : x)))}
            placeholder="Player name"
            placeholderTextColor={sq.muted}
            accessibilityLabel={`Player ${i + 1} name`}
            style={styles.playerInput}
          />
          <Pressable onPress={() => onChange(players.filter((_, k) => k !== i))} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Remove player ${i + 1}`}>
            <Ionicons name="close-circle" size={20} color={sq.muted} />
          </Pressable>
        </View>
      ))}
      {players.length < max ? <Btn small kind="outline" icon="add" label="Add player" onPress={() => onChange([...players, { name: '', role: '' }])} /> : null}
    </View>
  );
}

function RegisterSheet({ t, visible, meName, onClose, onDone }: { t: PublicTournament; visible: boolean; meName: string; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [kind, setKind] = useState<'team' | 'individual'>(t.registration.mode === 'individual' ? 'individual' : 'team');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [players, setPlayers] = useState<EntryPlayer[]>(() => [
    { name: meName, role: 'Captain' },
    ...Array.from({ length: Math.max(0, t.format.playersPerTeam - 1) }, () => ({ name: '', role: '' })),
  ]);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const min = kind === 'individual' ? 1 : Math.min(t.format.playersPerTeam, t.registration.teamSize);
  const max = kind === 'individual' ? 2 : Math.max(t.format.squadSize, t.registration.teamSize);
  const submit = async () => {
    setBusy(true);
    setErrors({});
    try {
      await organise.registerEntry(t.id, { kind, name: kind === 'individual' ? name || meName : name, phone, players: kind === 'individual' ? players.slice(0, 2) : players });
      toast.show('Registered: waiting for the organiser’s approval');
      onClose();
      onDone();
    } catch (e) {
      if (isOrganiseError(e) && e.fields) setErrors(e.fields);
      toast.show(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <BottomSheet visible={visible} onClose={onClose} title={`Register · ${t.basics.name}`}>
      <ScrollView style={styles.sheet} contentContainerStyle={styles.gap12} keyboardShouldPersistTaps="handled">
        {t.registration.mode === 'both' ? (
          <Segments
            label="Entry"
            value={kind}
            options={[
              { label: 'Team', v: 'team' },
              { label: 'Individual', v: 'individual' },
            ]}
            onChange={setKind}
          />
        ) : null}
        {kind === 'team' ? <Input label="Team name" required value={name} onChange={setName} error={errors.name} /> : null}
        <Input label="Captain’s mobile" required value={phone} onChange={setPhone} keyboardType="phone-pad" error={errors.phone} />
        <PlayersEditor players={kind === 'individual' ? players.slice(0, 2) : players} onChange={setPlayers} min={min} max={max} />
        {errors.players ? (
          <T size={12.5} w={700} color={sq.red}>
            Check the players list.
          </T>
        ) : null}
        <T size={12.5} color={sq.muted} lh={17}>
          {t.registration.feeType === 'paid' ? `Entry fee ${inr(t.registration.fee)} per ${t.registration.feeUnit}. ${t.prizes.paymentInstructions} ` : ''}
          By registering you agree to the tournament’s rules and terms.
        </T>
        <Btn label="Send registration" onPress={submit} busy={busy} />
      </ScrollView>
    </BottomSheet>
  );
}

function SquadSheet({ visible, entryId, players, onClose, onDone }: { visible: boolean; entryId: string; players: EntryPlayer[]; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [list, setList] = useState(players);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await organise.updateSquad(entryId, list);
      toast.show('Squad saved');
      onClose();
      onDone();
    } catch (e) {
      toast.show(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <BottomSheet visible={visible} onClose={onClose} title="Your squad">
      <ScrollView style={styles.sheet} contentContainerStyle={styles.gap12} keyboardShouldPersistTaps="handled">
        <PlayersEditor players={list} onChange={setList} min={1} max={30} />
        <Btn label="Save squad" onPress={save} busy={busy} />
      </ScrollView>
    </BottomSheet>
  );
}

export function ReportSheet({ visible, tid, matchId, onClose }: { visible: boolean; tid: string; matchId?: string | null; onClose: () => void }) {
  const toast = useToast();
  const [subject, setSubject] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    try {
      await organise.fileComplaint(tid, { subject, text, matchId: matchId ?? null });
      toast.show('Sent to Mera Maidaan. We’ll reply in your notifications.');
      setSubject('');
      setText('');
      onClose();
    } catch (e) {
      toast.show(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <BottomSheet visible={visible} onClose={onClose} title="Report a problem">
      <ScrollView style={styles.sheet} contentContainerStyle={styles.gap12} keyboardShouldPersistTaps="handled">
        <T size={13} color={sq.muted} lh={18}>
          Mera Maidaan reviews reports about fairness, safety, eligibility or the organiser. The organiser doesn’t see your name.
        </T>
        <Input label="Subject" required value={subject} onChange={setSubject} />
        <Input label="What happened" required multiline value={text} onChange={setText} />
        <Btn label="Send report" onPress={send} busy={busy} />
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: sq.page },
  flex: { flex: 1, minWidth: 0 },
  pad: { padding: 18, gap: 12 },
  gap2: { gap: 2 },
  gap6: { gap: 6 },
  gap8: { gap: 8 },
  gap12: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hero: { paddingHorizontal: 18, paddingBottom: 22, gap: 8, overflow: 'hidden' },
  dim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(11,22,51,0.72)' },
  heroBar: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  heroBtns: { flexDirection: 'row', gap: 10 },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  backLight: { width: 40, height: 40, borderRadius: 20, backgroundColor: sq.grey, alignItems: 'center', justifyContent: 'center', marginLeft: 18 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  orgRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  logo: { width: 20, height: 20, borderRadius: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  info: { width: '31%', flexGrow: 1, minWidth: 96, backgroundColor: sq.white, borderRadius: sq.radius, borderWidth: 1, borderColor: sq.border, padding: 10, gap: 3 },
  mineCard: { gap: 8, borderColor: sq.navy, borderWidth: 1.5 },
  tabsWrap: { backgroundColor: sq.page, borderBottomWidth: 1, borderBottomColor: sq.border },
  tabs: { paddingHorizontal: 18, paddingVertical: 10, gap: 6 },
  tab: { height: 36, paddingHorizontal: 13, borderRadius: 18, backgroundColor: sq.white, borderWidth: 1, borderColor: sq.border, justifyContent: 'center' },
  tabOn: { backgroundColor: sq.lime, borderColor: sq.lime },
  crest: { width: 40, height: 40, borderRadius: 20, backgroundColor: sq.lime, alignItems: 'center', justifyContent: 'center' },
  pillWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  media: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: sq.white, borderRadius: sq.radius, borderWidth: 1, borderColor: sq.border, padding: 12 },
  thumb: { width: 48, height: 48, borderRadius: 8 },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingTop: 12,
    backgroundColor: sq.white,
    borderTopWidth: 1,
    borderTopColor: sq.border,
  },
  sheet: { maxHeight: 560 },
  playerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  num: { width: 20 },
  playerInput: {
    flex: 1,
    minWidth: 0,
    height: 44,
    borderRadius: sq.radius,
    borderWidth: 1.5,
    borderColor: sq.border,
    backgroundColor: sq.white,
    paddingHorizontal: 12,
    fontFamily: fontFamily.bodySemiBold,
    fontSize: 14.5,
    color: sq.text,
    outlineWidth: 0,
  } as never,
});
