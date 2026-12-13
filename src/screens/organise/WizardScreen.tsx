import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AGE_CATEGORIES,
  DURATION_LABEL,
  formatLabel,
  GENDER_CATEGORIES,
  MANAGEMENT_MODELS,
  REGISTRATION_DOCS,
  RESPONSIBILITIES,
  SERVICE_CATALOGUE,
  SERVICE_CATEGORIES,
  SKILL_LEVELS,
  sportConfig,
  sportName,
  TOURNAMENT_CATEGORIES,
  TOURNAMENT_SPORTS,
  venueTypeLabel,
  type ManagementModel,
} from '@/organise/config';
import { addDays, daysBetween, defaultResponsibilities, issueCount, servicesEstimate, suggestedSchedule, tournamentIssues, ymd } from '@/organise/rules';
import type { OrgTournamentView, StepKey, TournamentDraft, ValidationIssues, Venue } from '@/organise/types';
import { CatalogGlyph, T } from '@/screens/onboarding/kit';
import { catalogById } from '@/data/sportsCatalog';
import { Btn, Card, ErrorNote, H, Loading, Pill, sq, SubHeader, Toggle } from '@/screens/squad/kit';
import { select } from '@/screens/join/parts';
import { errorText, isOrganiseError, organise } from '@/services/organise';
import { useToast } from '@/state/toast';
import {
  Banner,
  Chips,
  DateField,
  dateLabel,
  FileRow,
  inr,
  Input,
  KV,
  NumberInput,
  pickFile,
  Segments,
  Select,
  TournamentStatusPill,
  useOrganiseSession,
  VenueStatusPill,
} from './kit';

const STEPS: { key: StepKey; label: string }[] = [
  { key: 'basics', label: 'Basics' },
  { key: 'format', label: 'Sport & format' },
  { key: 'venue', label: 'Venue' },
  { key: 'schedule', label: 'Schedule' },
  { key: 'registration', label: 'Registration' },
  { key: 'prizes', label: 'Fee, prizes & rules' },
  { key: 'management', label: 'Management & services' },
  { key: 'review', label: 'Review & submit' },
];
type Draft = Omit<TournamentDraft, 'venues'>;
const draftOf = (t: OrgTournamentView): Draft => ({
  basics: t.basics,
  format: t.format,
  schedule: t.schedule,
  registration: t.registration,
  prizes: t.prizes,
  management: t.management,
});
const datesBetween = (a: string, b: string) => Array.from({ length: Math.max(1, daysBetween(a, b) + 1) }, (_, i) => addDays(a, i));

/** /organise/new?orgId (pick a sport, create a draft) or ?id (resume / edit). Saves each step as you go. */
export function WizardScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ orgId?: string; id?: string }>();
  useOrganiseSession();
  const toast = useToast();
  const [tid, setTid] = useState(params.id ?? null);
  const [t, setT] = useState<OrgTournamentView | null>(null);
  const [d, setD] = useState<Draft | null>(null);
  const [venues, setVenues] = useState<Venue[]>([]);
  const [step, setStep] = useState(0);
  const [tried, setTried] = useState<Set<StepKey>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<null | 'save' | 'submit' | 'create'>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const today = ymd(new Date());

  const load = useCallback(() => {
    if (!tid) return;
    organise
      .getOrgTournament(tid)
      .then(async (x) => {
        setT(x);
        setD((cur) => cur ?? draftOf(x));
        setStep((s) => (s === 0 && x.status === 'draft' ? Math.min(x.lastStep, 7) : s));
        setVenues((await organise.listVenues(x.orgId)).filter((v) => !v.archived));
      })
      .catch((e) => setError(errorText(e)));
  }, [tid]);
  useFocusEffect(load);

  const create = async (sport: string) => {
    if (!params.orgId) return;
    setBusy('create');
    try {
      const x = await organise.createTournament(params.orgId, { sport });
      setTid(x.id);
      setT(x);
      setD(draftOf(x));
      setVenues((await organise.listVenues(x.orgId)).filter((v) => !v.archived));
      router.setParams({ id: x.id });
    } catch (e) {
      toast.show(errorText(e));
    } finally {
      setBusy(null);
    }
  };

  if (!tid)
    return (
      <View style={styles.root}>
        <StatusBar style="dark" />
        <SubHeader title="New tournament" sub="Pick the sport to start" onBack={() => router.back()} />
        <ScrollView contentContainerStyle={styles.body}>
          <T size={13.5} color={sq.muted} lh={19}>
            The sport sets the formats, team sizes and match length. You can change everything in the next steps; it saves as a draft.
          </T>
          <View style={styles.sportGrid}>
            {TOURNAMENT_SPORTS.map((s) => {
              const c = catalogById(s.id);
              return (
                <Pressable
                  key={s.id}
                  onPress={() => create(s.id)}
                  disabled={!!busy}
                  style={({ pressed }) => [styles.sportTile, pressed && { opacity: 0.85 }]}
                  accessibilityRole="button"
                  accessibilityLabel={`Create a ${s.name} tournament`}
                >
                  {c ? <CatalogGlyph icon={c.icon} size={30} color={sq.navy} /> : null}
                  <T size={15} w={800} color={sq.text}>
                    {s.name}
                  </T>
                </Pressable>
              );
            })}
          </View>
          {busy === 'create' ? <Loading /> : null}
        </ScrollView>
      </View>
    );

  if (error)
    return (
      <View style={styles.root}>
        <SubHeader title="Tournament" onBack={() => router.back()} />
        <View style={styles.body}>
          <ErrorNote text={error} onRetry={load} />
        </View>
      </View>
    );
  if (!t || !d)
    return (
      <View style={styles.root}>
        <SubHeader title="Tournament" onBack={() => router.back()} />
        <Loading />
      </View>
    );

  const editable = ['draft', 'changes_required', 'approved', 'published'].includes(t.status);
  const isLive = t.status === 'approved' || t.status === 'published';
  const full: TournamentDraft = { ...d, venues: t.venues };
  const issues: ValidationIssues = tournamentIssues(full, today);
  const cur = STEPS[step]!;
  const e = (k: string) => (tried.has(cur.key) ? issues[cur.key]?.[k] : undefined);
  const cfg = sportConfig(d.basics.sport)!;
  const up = <K extends keyof Draft>(k: K, p: Partial<Draft[K]>) => setD((x) => (x ? { ...x, [k]: { ...x[k], ...p } } : x));

  const persist = async (nextStep: number) => {
    if (!editable) return true;
    setBusy('save');
    try {
      const saved = await organise.saveTournament(t.id, d, nextStep);
      setT(saved);
      return true;
    } catch (err) {
      toast.show(errorText(err));
      return false;
    } finally {
      setBusy(null);
    }
  };
  const go = async (to: number) => {
    setTried((s) => new Set(s).add(cur.key));
    if (!(await persist(Math.max(to, step)))) return;
    setStep(to);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const submit = async () => {
    setTried(new Set(STEPS.map((s) => s.key)));
    if (issueCount(issues)) {
      toast.show('Fix the steps marked in red first.');
      return;
    }
    if (!(await persist(7))) return;
    setBusy('submit');
    try {
      await organise.submitTournament(t.id);
      toast.show('Submitted to Mera Maidaan for approval');
      router.replace({ pathname: '/organise/tournament/[id]', params: { id: t.id } });
    } catch (err) {
      toast.show(errorText(err));
      if (isOrganiseError(err, 'VALIDATION')) load();
    } finally {
      setBusy(null);
    }
  };
  const toggleVenue = async (v: Venue, primary?: boolean) => {
    const picked = t.venues.map((x) => ({ venueId: x.venueId, primary: x.primary }));
    const has = picked.some((p) => p.venueId === v.id);
    let next =
      primary !== undefined
        ? picked.map((p) => ({ ...p, primary: p.venueId === v.id }))
        : has
          ? picked.filter((p) => p.venueId !== v.id)
          : [...picked, { venueId: v.id, primary: picked.length === 0 }];
    if (next.length && !next.some((p) => p.primary)) next = next.map((p, i) => ({ ...p, primary: i === 0 }));
    try {
      setT(await organise.setTournamentVenues(t.id, next));
    } catch (err) {
      toast.show(errorText(err));
    }
  };
  const setSport = (sport: string) => {
    const c = sportConfig(sport)!;
    setD((x) =>
      x
        ? {
            ...x,
            basics: { ...x.basics, sport },
            format: {
              ...x.format,
              type: c.formats.includes(x.format.type) ? x.format.type : c.formats[0]!,
              playersPerTeam: c.playersPerTeam,
              squadSize: c.squadSize,
              substitutes: c.substitutes,
              matchDuration: c.matchDuration,
              durationUnit: c.durationUnit,
            },
            registration: { ...x.registration, teamSize: c.squadSize, mode: c.individual ? x.registration.mode : 'team' },
          }
        : x,
    );
  };
  const setModel = (model: ManagementModel) =>
    up('management', {
      model,
      responsibilities: model === 'organisation' ? defaultResponsibilities() : model === 'mm_organised' ? defaultResponsibilities('mm') : d.management.responsibilities,
      services: model === 'organisation' ? [] : d.management.services,
      brief: model === 'mm_organised' ? (d.management.brief ?? { scope: '', budget: null, notes: '' }) : null,
    });
  const allDates = datesBetween(d.schedule.startDate, d.schedule.endDate);
  const toggleService = (id: string) => {
    const has = d.management.services.some((s) => s.serviceId === id);
    up('management', {
      services: has
        ? d.management.services.filter((s) => s.serviceId !== id)
        : [...d.management.services, { serviceId: id, quantity: 1, dates: allDates, location: t.venues.find((v) => v.primary)?.name ?? '', time: '', notes: '' }],
    });
  };
  const setResp = (id: (typeof RESPONSIBILITIES)[number]['id'], party: 'organisation' | 'mm') => {
    const r = RESPONSIBILITIES.find((x) => x.id === id)!;
    const responsibilities = { ...d.management.responsibilities, [id]: party };
    let services = d.management.services;
    if (party === 'mm' && r.service && !services.some((s) => s.serviceId === r.service))
      services = [...services, { serviceId: r.service, quantity: 1, dates: allDates, location: t.venues.find((v) => v.primary)?.name ?? '', time: '', notes: '' }];
    if (party === 'organisation' && r.service) services = services.filter((s) => s.serviceId !== r.service);
    up('management', { responsibilities, services });
  };
  const est = servicesEstimate(d.management);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <SubHeader
        title={d.basics.name || 'New tournament'}
        sub={`Step ${step + 1} of 8 · ${cur.label}`}
        onBack={() => router.back()}
        right={<TournamentStatusPill s={t.status} phase={t.phase} />}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.stepsScroll} contentContainerStyle={styles.steps} accessibilityRole="tablist">
        {STEPS.map((s, i) => {
          const bad = tried.has(s.key) && !!issues[s.key] && s.key !== 'review';
          const on = i === step;
          return (
            <Pressable
              key={s.key}
              onPress={() => i !== step && go(i)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`Step ${i + 1}: ${s.label}${bad ? ', needs attention' : ''}`}
              style={[styles.stepChip, on && styles.stepOn, bad && styles.stepBad]}
            >
              <T size={12} w={900} color={on ? sq.navy : bad ? sq.red : sq.muted}>
                {i + 1}
              </T>
              <T size={12.5} w={on ? 800 : 600} color={on ? sq.navy : sq.text} numberOfLines={1}>
                {s.label}
              </T>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView ref={scroll} contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 110 }]} keyboardShouldPersistTaps="handled">
        {t.status === 'changes_required' && t.reviewNote ? <Banner tone="red" icon="alert-circle" title="Mera Maidaan asked for changes" body={t.reviewNote} /> : null}
        {isLive ? (
          <Banner
            tone="navy"
            title="This tournament is approved"
            body="You can update it. Changes to key details (dates, venue, fee, prizes, format, rules) are logged and sent to Mera Maidaan for review."
          />
        ) : null}
        {!editable ? <Banner title="Locked while Mera Maidaan reviews it" body="You can edit it again after the review." /> : null}

        {cur.key === 'basics' && (
          <Card style={styles.card}>
            <Input label="Tournament name" required value={d.basics.name} onChange={(name) => up('basics', { name })} error={e('name')} maxLength={120} />
            <Select
              label="Sport"
              required
              value={d.basics.sport}
              options={TOURNAMENT_SPORTS.map((s) => ({ label: s.name, v: s.id }))}
              onChange={setSport}
              hint="Changing the sport resets the format defaults."
            />
            <Select
              label="Category"
              required
              value={d.basics.category}
              options={TOURNAMENT_CATEGORIES.map((c) => ({ label: c, v: c as string }))}
              onChange={(category) => up('basics', { category })}
            />
            <Input
              label="Description"
              required
              multiline
              value={d.basics.description}
              onChange={(description) => up('basics', { description })}
              error={e('description')}
              hint="What it is, who can play, what makes it worth entering."
            />
            <Input label="Objectives" multiline value={d.basics.objectives} onChange={(objectives) => up('basics', { objectives })} />
            <FileRow
              label="Poster or banner"
              file={d.basics.poster}
              onPick={async () => {
                const f = await pickFile('image');
                if (f) up('basics', { poster: f });
              }}
              onRemove={() => up('basics', { poster: null })}
            />
            <Input label="Contact person" required value={d.basics.contactName} onChange={(contactName) => up('basics', { contactName })} error={e('contactName')} />
            <Input
              label="Contact phone"
              required
              value={d.basics.contactPhone}
              onChange={(contactPhone) => up('basics', { contactPhone })}
              keyboardType="phone-pad"
              error={e('contactPhone')}
            />
            <Input
              label="Contact email"
              value={d.basics.contactEmail}
              onChange={(contactEmail) => up('basics', { contactEmail })}
              keyboardType="email-address"
              error={e('contactEmail')}
            />
          </Card>
        )}

        {cur.key === 'format' && (
          <Card style={styles.card}>
            <Select
              label="Format"
              required
              value={d.format.type}
              options={cfg.formats.map((f) => ({ label: formatLabel(f), v: f }))}
              onChange={(type) => up('format', { type })}
              error={e('type')}
            />
            <View style={styles.two}>
              <View style={styles.flex}>
                <NumberInput label="Min teams" required value={d.format.minTeams} onChange={(minTeams) => up('format', { minTeams })} error={e('minTeams')} />
              </View>
              <View style={styles.flex}>
                <NumberInput label="Max teams" required value={d.format.maxTeams} onChange={(maxTeams) => up('format', { maxTeams })} error={e('maxTeams')} />
              </View>
            </View>
            <View style={styles.two}>
              <View style={styles.flex}>
                <NumberInput
                  label={cfg.individual ? 'Players per side' : 'Players on field'}
                  required
                  value={d.format.playersPerTeam}
                  onChange={(playersPerTeam) => up('format', { playersPerTeam })}
                  error={e('playersPerTeam')}
                />
              </View>
              <View style={styles.flex}>
                <NumberInput label="Squad size" required value={d.format.squadSize} onChange={(squadSize) => up('format', { squadSize })} error={e('squadSize')} />
              </View>
            </View>
            <View style={styles.two}>
              <View style={styles.flex}>
                <NumberInput label="Substitutes" value={d.format.substitutes} onChange={(substitutes) => up('format', { substitutes })} error={e('substitutes')} />
              </View>
              <View style={styles.flex}>
                <NumberInput
                  label={`Match: ${DURATION_LABEL[d.format.durationUnit]}`}
                  required
                  value={d.format.matchDuration}
                  onChange={(matchDuration) => up('format', { matchDuration })}
                  error={e('matchDuration')}
                />
              </View>
            </View>
            {(d.format.type === 'league' || d.format.type === 'round_robin') && (
              <NumberInput label="Rounds" value={d.format.rounds} onChange={(rounds) => up('format', { rounds })} error={e('rounds')} />
            )}
            {d.format.type === 'group_knockout' && <NumberInput label="Groups" value={d.format.groups} onChange={(groups) => up('format', { groups })} error={e('groups')} />}
            <Input label="Format rules" multiline value={d.format.rules} onChange={(rules) => up('format', { rules })} hint={`Points table tie-break: ${cfg.tieBreak}.`} />
          </Card>
        )}

        {cur.key === 'venue' && (
          <View style={styles.stack}>
            <T size={13} color={sq.muted} lh={18}>
              Pick from your organisation’s venues. The tournament keeps a copy of each venue’s details as they are now. Venues waiting for MM verification can be used; MM checks
              them with the tournament.
            </T>
            {e('venues') || e('primary') || e('sports') || e('authorisation') ? (
              <Banner tone="red" icon="alert-circle" title={e('venues') ?? e('primary') ?? e('sports') ?? e('authorisation') ?? ''} />
            ) : null}
            {venues.length === 0 ? <Banner tone="navy" title="No venues yet" body="Add the venue first. It is saved for your next tournaments too." /> : null}
            {venues.map((v) => {
              const snap = t.venues.find((x) => x.venueId === v.id);
              const fits = v.sports.includes(d.basics.sport);
              return (
                <Card
                  key={v.id}
                  style={[styles.venueCard, !!snap && styles.venueOn]}
                  onPress={editable ? () => toggleVenue(v) : undefined}
                  accessibilityLabel={`${snap ? 'Remove' : 'Use'} ${v.name}`}
                >
                  <Ionicons name={snap ? 'checkbox' : 'square-outline'} size={22} color={snap ? sq.navy : sq.muted} />
                  <View style={styles.flex}>
                    <T size={15} w={800} color={sq.text}>
                      {v.name}
                    </T>
                    <T size={12.5} color={fits ? sq.muted : sq.red} numberOfLines={2}>
                      {venueTypeLabel(v.type)} · {v.address.city} · {v.ownership === 'external' ? 'External' : 'Own venue'}
                      {fits ? '' : ` · no ${sportName(d.basics.sport)}`}
                    </T>
                    <View style={styles.pillRow}>
                      <VenueStatusPill s={v.status} />
                      {snap?.primary ? <Pill label="Main venue" tone="lime" /> : null}
                    </View>
                  </View>
                  {snap && !snap.primary && editable ? <Btn small kind="outline" label="Make main" onPress={() => toggleVenue(v, true)} /> : null}
                </Card>
              );
            })}
            {t.venues
              .filter((s) => !venues.some((v) => v.id === s.venueId))
              .map((s) => (
                <Card key={s.venueId} style={styles.venueCard}>
                  <Ionicons name="archive-outline" size={20} color={sq.muted} />
                  <T size={13.5} color={sq.text} style={styles.flex}>
                    {s.name} (archived venue, kept as saved)
                  </T>
                </Card>
              ))}
            <Btn kind="outline" icon="add" label="Add a venue" onPress={() => router.push({ pathname: '/organise/venue', params: { orgId: t.orgId } })} />
          </View>
        )}

        {cur.key === 'schedule' && (
          <Card style={styles.card}>
            <View style={styles.two}>
              <View style={styles.flex}>
                <DateField
                  label="Starts"
                  value={d.schedule.startDate}
                  min={addDays(today, 1)}
                  max={addDays(today, 365)}
                  onChange={(startDate) => up('schedule', { startDate, endDate: d.schedule.endDate < startDate ? startDate : d.schedule.endDate })}
                />
              </View>
              <View style={styles.flex}>
                <DateField
                  label="Ends"
                  value={d.schedule.endDate}
                  min={d.schedule.startDate}
                  max={addDays(d.schedule.startDate, 60)}
                  onChange={(endDate) => up('schedule', { endDate })}
                />
              </View>
            </View>
            {e('startDate') || e('endDate') ? <Banner tone="red" icon="alert-circle" title={e('startDate') ?? e('endDate') ?? ''} /> : null}
            <Btn
              small
              kind="navy"
              icon="sparkles"
              label="Use the suggested dates"
              onPress={() => up('schedule', suggestedSchedule(d.schedule.startDate, today, daysBetween(d.schedule.startDate, d.schedule.endDate) + 1))}
            />
            <T size={12.5} color={sq.muted} lh={17}>
              Suggested: registration opens 30 days before and closes 7 days before; team confirmation 5, squads 3 and fixtures 2 days before the start.
            </T>
            {(
              [
                ['regOpen', 'Registration opens'],
                ['regClose', 'Registration closes'],
                ['teamConfirm', 'Team confirmation deadline'],
                ['squadDeadline', 'Squad submission deadline'],
                ['fixturesDate', 'Fixtures published'],
              ] as const
            ).map(([k, label]) => (
              <View key={k} style={styles.gap4}>
                <DateField label={label} value={d.schedule[k]} min={today} max={d.schedule.startDate} onChange={(v) => up('schedule', { [k]: v })} />
                {e(k) ? (
                  <T size={12.5} w={700} color={sq.red}>
                    {e(k)}
                  </T>
                ) : null}
              </View>
            ))}
            <Input
              label="Match schedule notes"
              multiline
              value={d.schedule.matchNotes}
              onChange={(matchNotes) => up('schedule', { matchNotes })}
              hint="Timings, reporting time, slots per day."
            />
          </Card>
        )}

        {cur.key === 'registration' && (
          <Card style={styles.card}>
            <Segments
              label="Entries"
              value={d.registration.mode}
              options={
                cfg.individual
                  ? [
                      { label: 'Teams', v: 'team' as const },
                      { label: 'Individuals', v: 'individual' as const },
                      { label: 'Both', v: 'both' as const },
                    ]
                  : [{ label: 'Teams only', v: 'team' as const }]
              }
              onChange={(mode) => up('registration', { mode })}
            />
            {e('mode') ? (
              <T size={12.5} w={700} color={sq.red}>
                {e('mode')}
              </T>
            ) : null}
            <View style={styles.two}>
              <View style={styles.flex}>
                <Select
                  label="Age"
                  value={d.registration.age}
                  options={AGE_CATEGORIES.map((c) => ({ label: c, v: c as string }))}
                  onChange={(age) => up('registration', { age })}
                />
              </View>
              <View style={styles.flex}>
                <Select
                  label="Gender"
                  value={d.registration.gender}
                  options={GENDER_CATEGORIES.map((c) => ({ label: c, v: c as string }))}
                  onChange={(gender) => up('registration', { gender })}
                />
              </View>
            </View>
            <Select
              label="Skill level"
              value={d.registration.skill}
              options={SKILL_LEVELS.map((c) => ({ label: c, v: c as string }))}
              onChange={(skill) => up('registration', { skill })}
            />
            {d.registration.mode !== 'individual' && (
              <NumberInput
                label="Team size (players per entry)"
                required
                value={d.registration.teamSize}
                onChange={(teamSize) => up('registration', { teamSize })}
                error={e('teamSize')}
              />
            )}
            <Segments
              label="Entry fee"
              value={d.registration.feeType}
              options={[
                { label: 'Free', v: 'free' as const },
                { label: 'Paid', v: 'paid' as const },
              ]}
              onChange={(feeType) => up('registration', { feeType, fee: feeType === 'free' ? 0 : d.registration.fee })}
            />
            {d.registration.feeType === 'paid' && (
              <View style={styles.two}>
                <View style={styles.flex}>
                  <NumberInput label="Fee" prefix="₹" required value={d.registration.fee} onChange={(fee) => up('registration', { fee })} error={e('fee')} />
                </View>
                <View style={styles.flex}>
                  <Select
                    label="Per"
                    value={d.registration.feeUnit}
                    options={[
                      { label: 'Team', v: 'team' as const },
                      { label: 'Player', v: 'player' as const },
                    ]}
                    onChange={(feeUnit) => up('registration', { feeUnit })}
                  />
                </View>
              </View>
            )}
            <Input label="Eligibility and requirements" multiline value={d.registration.requirements} onChange={(requirements) => up('registration', { requirements })} />
            <Chips
              label="Documents players submit"
              value={d.registration.documents}
              options={REGISTRATION_DOCS.map((x) => ({ label: x, v: x }))}
              onChange={(documents) => up('registration', { documents })}
            />
            <Toggle
              label="Collect team contact details"
              value={d.registration.collectTeamContacts}
              onChange={(collectTeamContacts) => up('registration', { collectTeamContacts })}
            />
            <Toggle label="Collect player details" value={d.registration.collectPlayerDetails} onChange={(collectPlayerDetails) => up('registration', { collectPlayerDetails })} />
            <Input label="Registration terms" required multiline value={d.registration.terms} onChange={(terms) => up('registration', { terms })} error={e('terms')} />
          </Card>
        )}

        {cur.key === 'prizes' && (
          <Card style={styles.card}>
            <View style={styles.two}>
              <View style={styles.flex}>
                <NumberInput label="Winner prize" prefix="₹" value={d.prizes.winner} onChange={(winner) => up('prizes', { winner })} error={e('winner')} />
              </View>
              <View style={styles.flex}>
                <NumberInput label="Runner-up prize" prefix="₹" value={d.prizes.runnerUp} onChange={(runnerUp) => up('prizes', { runnerUp })} error={e('runnerUp')} />
              </View>
            </View>
            <Input label="Player of the tournament" value={d.prizes.mvp} onChange={(mvp) => up('prizes', { mvp })} />
            <Input label="Best player awards" value={d.prizes.bestPlayer} onChange={(bestPlayer) => up('prizes', { bestPlayer })} placeholder="Best batter, best bowler…" />
            <Input label="Other awards" value={d.prizes.others} onChange={(others) => up('prizes', { others })} />
            {d.registration.feeType === 'paid' && (
              <Input
                label="How to pay the fee"
                required
                multiline
                value={d.prizes.paymentInstructions}
                onChange={(paymentInstructions) => up('prizes', { paymentInstructions })}
                error={e('paymentInstructions')}
              />
            )}
            <Input
              label="Tournament rules"
              required
              multiline
              value={d.prizes.rules}
              onChange={(rules) => up('prizes', { rules })}
              error={e('rules')}
              hint="One rule per line: players see them on the tournament page."
            />
            <Input label="Terms and conditions" multiline value={d.prizes.terms} onChange={(terms) => up('prizes', { terms })} />
            <Input
              label="Cancellation policy"
              required
              multiline
              value={d.prizes.cancellationPolicy}
              onChange={(cancellationPolicy) => up('prizes', { cancellationPolicy })}
              error={e('cancellationPolicy')}
            />
            {d.registration.feeType === 'paid' && (
              <Input label="Refund policy" required multiline value={d.prizes.refundPolicy} onChange={(refundPolicy) => up('prizes', { refundPolicy })} error={e('refundPolicy')} />
            )}
          </Card>
        )}

        {cur.key === 'management' && (
          <View style={styles.stack}>
            {MANAGEMENT_MODELS.map((m) => {
              const on = d.management.model === m.id;
              return (
                <Pressable
                  key={m.id}
                  onPress={() => {
                    select();
                    setModel(m.id);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  style={[styles.model, on && styles.modelOn]}
                >
                  <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={20} color={sq.navy} />
                  <View style={styles.flex}>
                    <T size={15} w={800} color={sq.text}>
                      {m.label}
                    </T>
                    <T size={12.5} color={sq.text} lh={17}>
                      {m.body}
                    </T>
                  </View>
                </Pressable>
              );
            })}
            {e('model') ? <Banner tone="red" icon="alert-circle" title={e('model')!} /> : null}

            {d.management.model === 'mm_organised' && d.management.brief && (
              <Card style={styles.card}>
                <Banner tone="navy" title="Quoted, not automatic" body="Mera Maidaan reviews what you need, sends a quotation and confirms only after you accept it." />
                <Input
                  label="What should MM organise?"
                  required
                  multiline
                  value={d.management.brief.scope}
                  onChange={(scope) => up('management', { brief: { ...d.management.brief!, scope } })}
                  error={e('brief')}
                />
                <NumberInput
                  label="Budget (optional)"
                  prefix="₹"
                  value={d.management.brief.budget ?? 0}
                  onChange={(n) => up('management', { brief: { ...d.management.brief!, budget: n || null } })}
                />
                <Input label="Notes" multiline value={d.management.brief.notes} onChange={(notes) => up('management', { brief: { ...d.management.brief!, notes } })} />
              </Card>
            )}

            {d.management.model !== 'organisation' && (
              <>
                <H size={16}>Who handles what</H>
                <Card style={styles.gap4}>
                  {RESPONSIBILITIES.map((r) => {
                    const party = d.management.responsibilities[r.id];
                    return (
                      <View key={r.id} style={styles.respRow}>
                        <T size={13.5} w={600} color={e(`resp.${r.id}`) ? sq.red : sq.text} style={styles.flex}>
                          {r.label}
                        </T>
                        <View style={styles.respSeg}>
                          {(['organisation', 'mm'] as const).map((p) => (
                            <Pressable
                              key={p}
                              onPress={() => setResp(r.id, p)}
                              disabled={p === 'mm' && !r.service && r.id !== 'venue' && r.id !== 'registration' && r.id !== 'team_approval'}
                              accessibilityRole="radio"
                              accessibilityState={{ checked: party === p }}
                              accessibilityLabel={`${r.label}: ${p === 'mm' ? 'Mera Maidaan' : 'Organisation'}`}
                              style={[styles.respBtn, party === p && styles.respOn]}
                            >
                              <T size={12} w={800} color={sq.text}>
                                {p === 'mm' ? 'MM' : 'Us'}
                              </T>
                            </Pressable>
                          ))}
                        </View>
                      </View>
                    );
                  })}
                </Card>

                <H size={16}>MM services</H>
                {e('services') ? <Banner tone="red" icon="alert-circle" title={e('services')!} /> : null}
                {SERVICE_CATEGORIES.map((c) => (
                  <Card key={c.id} style={styles.gap4}>
                    <T size={13} w={800} color={sq.muted} upper em={0.06}>
                      {c.label}
                    </T>
                    {SERVICE_CATALOGUE.filter((s) => s.category === c.id).map((s) => {
                      const sel = d.management.services.find((x) => x.serviceId === s.id);
                      const err = e(`svc.${s.id}`);
                      return (
                        <View key={s.id} style={styles.svc}>
                          <Pressable
                            onPress={() => s.available && toggleService(s.id)}
                            style={styles.svcHead}
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked: !!sel, disabled: !s.available }}
                          >
                            <Ionicons name={sel ? 'checkbox' : 'square-outline'} size={20} color={sel ? sq.navy : sq.muted} />
                            <View style={styles.flex}>
                              <T size={14} w={700} color={sq.text}>
                                {s.name}
                              </T>
                              <T size={12} color={err ? sq.red : sq.muted} lh={16}>
                                {err ?? `${s.price === null ? 'On quotation' : s.price === 0 ? 'Included' : `From ${inr(s.price)} / ${s.unit}`} · book ${s.leadDays}+ days ahead`}
                              </T>
                            </View>
                          </Pressable>
                          {sel ? (
                            <View style={styles.svcBody}>
                              <View style={styles.qty}>
                                <T size={12.5} color={sq.muted}>
                                  Quantity
                                </T>
                                <Pressable
                                  onPress={() =>
                                    up('management', { services: d.management.services.map((x) => (x.serviceId === s.id ? { ...x, quantity: Math.max(1, x.quantity - 1) } : x)) })
                                  }
                                  style={styles.qBtn}
                                  accessibilityLabel={`Fewer ${s.name}`}
                                >
                                  <Ionicons name="remove" size={16} color={sq.text} />
                                </Pressable>
                                <T size={14} w={800} color={sq.text}>
                                  {sel.quantity}
                                </T>
                                <Pressable
                                  onPress={() => up('management', { services: d.management.services.map((x) => (x.serviceId === s.id ? { ...x, quantity: x.quantity + 1 } : x)) })}
                                  style={styles.qBtn}
                                  accessibilityLabel={`More ${s.name}`}
                                >
                                  <Ionicons name="add" size={16} color={sq.text} />
                                </Pressable>
                              </View>
                              <View style={styles.pillRow}>
                                {allDates.map((day) => {
                                  const on = sel.dates.includes(day);
                                  return (
                                    <Pressable
                                      key={day}
                                      onPress={() =>
                                        up('management', {
                                          services: d.management.services.map((x) =>
                                            x.serviceId === s.id ? { ...x, dates: on ? x.dates.filter((y) => y !== day) : [...x.dates, day].sort() } : x,
                                          ),
                                        })
                                      }
                                      style={[styles.dayChip, on && styles.dayOn]}
                                      accessibilityRole="checkbox"
                                      accessibilityState={{ checked: on }}
                                    >
                                      <T size={11.5} w={700} color={sq.text}>
                                        {dateLabel(day).replace(/ \d{4}$/, '')}
                                      </T>
                                    </Pressable>
                                  );
                                })}
                              </View>
                              <Input
                                label="Notes for MM"
                                value={sel.notes}
                                onChange={(notes) => up('management', { services: d.management.services.map((x) => (x.serviceId === s.id ? { ...x, notes } : x)) })}
                              />
                            </View>
                          ) : null}
                        </View>
                      );
                    })}
                  </Card>
                ))}
                <Card style={styles.gap4}>
                  <KV k="Estimated cost" v={`${inr(est.total)}${est.quoted ? ` + ${est.quoted} on quotation` : ''}`} />
                  <T size={12} color={sq.muted} lh={16}>
                    An estimate from list prices. MM sends the final quotation; nothing is confirmed until you accept it.
                  </T>
                </Card>
              </>
            )}
          </View>
        )}

        {cur.key === 'review' && (
          <View style={styles.stack}>
            {issueCount(issues) ? (
              <Banner tone="red" icon="alert-circle" title={`${issueCount(issues)} thing${issueCount(issues) === 1 ? '' : 's'} to fix before submitting`}>
                {STEPS.filter((s) => issues[s.key]).map((s) => (
                  <Pressable key={s.key} onPress={() => go(STEPS.indexOf(s))} accessibilityRole="link">
                    <T size={13} w={700} color={sq.red} lh={19}>
                      {s.label}: {Object.values(issues[s.key]!)[0]} →
                    </T>
                  </Pressable>
                ))}
              </Banner>
            ) : (
              <Banner
                tone="green"
                icon="checkmark-circle"
                title="Ready to submit"
                body="Mera Maidaan reviews the organisation, venue, schedule, fees, prizes and rules. Once approved, you publish it."
              />
            )}
            <Card style={styles.gap4}>
              <KV k="Sport" v={`${sportName(d.basics.sport)} · ${d.basics.category}`} />
              <KV
                k="Format"
                v={`${formatLabel(d.format.type)} · ${d.format.minTeams}–${d.format.maxTeams} teams · ${d.format.matchDuration} ${DURATION_LABEL[d.format.durationUnit]}`}
              />
              <KV k="Venue" v={t.venues.map((v) => `${v.name}${v.primary ? ' (main)' : ''}`).join(', ')} />
              <KV k="Dates" v={`${dateLabel(d.schedule.startDate)} – ${dateLabel(d.schedule.endDate)}`} />
              <KV k="Registration" v={`${dateLabel(d.schedule.regOpen)} – ${dateLabel(d.schedule.regClose)}`} />
              <KV k="Entry fee" v={d.registration.feeType === 'free' ? 'Free' : `${inr(d.registration.fee)} per ${d.registration.feeUnit}`} />
              <KV k="Prizes" v={d.prizes.winner ? `${inr(d.prizes.winner)} / ${inr(d.prizes.runnerUp)}` : 'Trophies only'} />
              <KV k="Management" v={MANAGEMENT_MODELS.find((m) => m.id === d.management.model)!.label} />
              {d.management.services.length ? (
                <KV k="MM services" v={d.management.services.map((s) => SERVICE_CATALOGUE.find((x) => x.id === s.serviceId)?.name).join(', ')} />
              ) : null}
            </Card>
          </View>
        )}
      </ScrollView>

      {editable && (
        <View style={[styles.bar, { paddingBottom: insets.bottom + 12 }]}>
          {step > 0 ? <Btn kind="outline" icon="chevron-back" label="Back" onPress={() => go(step - 1)} disabled={!!busy} /> : null}
          {cur.key !== 'review' ? (
            <Btn label="Save & continue" onPress={() => go(step + 1)} busy={busy === 'save'} flex />
          ) : isLive ? (
            <Btn
              label="Save changes"
              onPress={async () => (await persist(7)) && router.replace({ pathname: '/organise/tournament/[id]', params: { id: t.id } })}
              busy={busy === 'save'}
              flex
            />
          ) : (
            <Btn label="Submit for MM approval" icon="send" onPress={submit} busy={busy === 'submit'} flex />
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: sq.page },
  body: { padding: 18, gap: 14 },
  card: { gap: 14 },
  stack: { gap: 12 },
  gap4: { gap: 4 },
  flex: { flex: 1, minWidth: 0 },
  two: { flexDirection: 'row', gap: 10 },
  sportGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  sportTile: {
    width: '47%',
    flexGrow: 1,
    minHeight: 96,
    borderRadius: sq.radius,
    backgroundColor: sq.white,
    borderWidth: 1.5,
    borderColor: sq.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  stepsScroll: { flexGrow: 0, backgroundColor: sq.white, borderBottomWidth: 1, borderBottomColor: sq.border },
  steps: { paddingHorizontal: 14, paddingVertical: 10, gap: 6 },
  stepChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 34,
    paddingHorizontal: 11,
    borderRadius: 17,
    backgroundColor: sq.page,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  stepOn: { backgroundColor: sq.lime },
  stepBad: { borderColor: sq.red },
  venueCard: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  venueOn: { borderColor: sq.navy, borderWidth: 1.5 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  model: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: sq.radius, backgroundColor: sq.white, borderWidth: 1.5, borderColor: sq.border, alignItems: 'flex-start' },
  modelOn: { borderColor: sq.navy, backgroundColor: '#F6FFD0' },
  respRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  respSeg: { flexDirection: 'row', backgroundColor: sq.page, borderRadius: 8, padding: 2, gap: 2 },
  respBtn: { width: 46, height: 34, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  respOn: { backgroundColor: sq.lime },
  svc: { borderTopWidth: 1, borderTopColor: sq.border, paddingVertical: 8, gap: 8 },
  svcHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, minHeight: 40 },
  svcBody: { gap: 10, paddingLeft: 30 },
  qty: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  qBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: sq.page, alignItems: 'center', justifyContent: 'center' },
  dayChip: { paddingHorizontal: 10, height: 30, borderRadius: 15, backgroundColor: sq.page, justifyContent: 'center' },
  dayOn: { backgroundColor: sq.lime },
  bar: { flexDirection: 'row', gap: 10, paddingHorizontal: 18, paddingTop: 12, backgroundColor: sq.white, borderTopWidth: 1, borderTopColor: sq.border },
});
