import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DURATION_LABEL, formatLabel, MANAGEMENT_MODELS, RESPONSIBILITIES, sportName } from '@/organise/config';
import type { OrgTournamentView, ServiceRequest } from '@/organise/types';
import { T } from '@/screens/onboarding/kit';
import { Btn, Card, ErrorNote, Loading, SectionLabel, sq, SubHeader } from '@/screens/squad/kit';
import { errorText, organise } from '@/services/organise';
import { useToast } from '@/state/toast';
import { Banner, dateLabel, inr, KV, ServiceStatusPill, TournamentStatusPill, useOrganiseSession, VenueStatusPill } from './kit';

const ACTION_TEXT: Record<string, string> = {
  created: 'Created',
  edited: 'Edited',
  submitted: 'Submitted for approval',
  start_review: 'MM started the review',
  approve: 'Approved by MM',
  request_changes: 'MM asked for changes',
  reject: 'Rejected by MM',
  suspend: 'Suspended by MM',
  reinstate: 'Reinstated by MM',
  clear_changes: 'MM accepted the changes',
  published: 'Published',
  material_change: 'Key details changed',
};

/** /organise/tournament/[id]: status, MM review, publishing, MM services and the history of a tournament. */
export function OrgTournamentScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  useOrganiseSession();
  const toast = useToast();
  const [t, setT] = useState<OrgTournamentView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    organise
      .getOrgTournament(id)
      .then(setT)
      .catch((e) => setError(errorText(e)));
  }, [id]);
  useFocusEffect(load);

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

  if (error)
    return (
      <View style={styles.root}>
        <SubHeader title="Tournament" onBack={() => router.back()} />
        <View style={styles.body}>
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

  const canPublish = t.permissions.includes('publish');
  const canEdit = t.permissions.includes('create_tournament') && ['draft', 'changes_required', 'approved', 'published'].includes(t.status);
  const model = MANAGEMENT_MODELS.find((m) => m.id === t.management.model)!;
  const mmRows = RESPONSIBILITIES.filter((r) => t.management.responsibilities[r.id] === 'mm');

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <SubHeader
        title={t.basics.name}
        sub={`${sportName(t.basics.sport)} · ${t.org.name}`}
        onBack={() => router.back()}
        right={<TournamentStatusPill s={t.status} phase={t.phase} />}
      />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 32 }]}>
        {(t.status === 'submitted' || t.status === 'under_review') && (
          <Banner
            title={t.status === 'submitted' ? 'Waiting for Mera Maidaan' : 'Mera Maidaan is reviewing it'}
            body="MM checks the organisation, venue, schedule, fees, prizes, rules and requested services. You’ll see the result here."
          />
        )}
        {t.status === 'approved' && (
          <Banner
            tone="green"
            icon="checkmark-circle"
            title="Approved by Mera Maidaan"
            body={canPublish ? 'Publish it when you’re ready: players can then find it and register.' : 'An owner or admin of your organisation can publish it.'}
          >
            {canPublish ? (
              <Btn
                label="Publish tournament"
                icon="megaphone"
                onPress={() => run('publish', () => organise.publishTournament(t.id), 'Published: players can now find it in Explore')}
                busy={busy === 'publish'}
              />
            ) : null}
          </Banner>
        )}
        {t.status === 'published' && (
          <Banner tone="green" icon="shield-checkmark" title="Live on Mera Maidaan · MM Verified" body="Players see it in Explore with the MM Verified badge." />
        )}
        {t.status === 'rejected' && <Banner tone="red" icon="close-circle" title="Rejected by Mera Maidaan" body={t.reviewNote} />}
        {t.status === 'suspended' && <Banner tone="red" icon="ban" title="Suspended by Mera Maidaan" body={t.reviewNote ?? 'It is hidden from players.'} />}
        {t.changesPendingReview && <Banner title="Changes waiting for MM review" body="Players keep seeing the tournament. MM checks the changed key details." />}

        {t.status === 'published' || t.status === 'approved' ? (
          <View style={styles.actions}>
            <Btn icon="speedometer-outline" label="Manage tournament" onPress={() => router.push({ pathname: '/organise/manage/[id]', params: { id: t.id } })} flex />
            <Btn kind="outline" icon="eye-outline" label="Public page" onPress={() => router.push({ pathname: '/tournament/[id]', params: { id: t.id } })} />
          </View>
        ) : null}
        {canEdit && (
          <Btn
            kind="outline"
            icon="create-outline"
            label={t.status === 'draft' || t.status === 'changes_required' ? 'Continue editing' : 'Edit details'}
            onPress={() => router.push({ pathname: '/organise/new', params: { id: t.id } })}
          />
        )}

        <SectionLabel>Overview</SectionLabel>
        <Card style={styles.gap2}>
          <KV k="Dates" v={`${dateLabel(t.schedule.startDate)} – ${dateLabel(t.schedule.endDate)}`} />
          <KV k="Registration" v={`${dateLabel(t.schedule.regOpen)} – ${dateLabel(t.schedule.regClose)}`} />
          <KV k="Fixtures" v={dateLabel(t.schedule.fixturesDate)} />
          <KV
            k="Format"
            v={`${formatLabel(t.format.type)} · ${t.format.minTeams}–${t.format.maxTeams} teams · ${t.format.matchDuration} ${DURATION_LABEL[t.format.durationUnit]}`}
          />
          <KV k="Entry fee" v={t.registration.feeType === 'free' ? 'Free' : `${inr(t.registration.fee)} per ${t.registration.feeUnit}`} />
          <KV k="Prizes" v={t.prizes.winner ? `${inr(t.prizes.winner)} winner · ${inr(t.prizes.runnerUp)} runner-up` : 'Trophies'} />
          <KV k="Management" v={model.label} />
          {mmRows.length ? <KV k="With MM" v={mmRows.map((r) => r.label).join(', ')} /> : null}
        </Card>

        <SectionLabel>Venues</SectionLabel>
        {t.venues.map((v) => (
          <Card key={v.venueId} style={styles.row}>
            <View style={styles.flex}>
              <T size={14.5} w={800} color={sq.text}>
                {v.name}
                {v.primary ? ' · main' : ''}
              </T>
              <T size={12.5} color={sq.muted}>
                {v.address.line} · saved {dateLabel(v.snapshotAt.slice(0, 10))}
              </T>
            </View>
            <VenueStatusPill s={v.status} />
          </Card>
        ))}

        {t.requests.length ? (
          <>
            <SectionLabel>MM services</SectionLabel>
            {t.requests.map((r) => (
              <ServiceCard
                key={r.id}
                r={r}
                busy={busy}
                onAccept={() => run(r.id, () => organise.respondToServiceRequest(r.id, 'accept'), 'Quotation accepted')}
                onCancel={() => run(r.id, () => organise.respondToServiceRequest(r.id, 'cancel'), 'Request cancelled')}
              />
            ))}
          </>
        ) : null}

        <SectionLabel>History</SectionLabel>
        <Card style={styles.gap8}>
          {t.audit.map((a) => (
            <View key={a.id} style={styles.gap2}>
              <T size={13.5} w={700} color={sq.text}>
                {ACTION_TEXT[a.action] ?? a.action.replace(/_/g, ' ')}
              </T>
              <T size={12} color={sq.muted}>
                {new Date(a.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} · {a.actorName}
              </T>
              {a.note ? (
                <T size={12.5} color={sq.text} lh={17}>
                  {a.note}
                </T>
              ) : null}
              {a.changes.map((c) => (
                <T key={c.field} size={12} color={sq.text} lh={16}>
                  {c.field}: {c.from || '—'} → {c.to || '—'}
                </T>
              ))}
            </View>
          ))}
        </Card>
      </ScrollView>
    </View>
  );
}

function ServiceCard({ r, busy, onAccept, onCancel }: { r: ServiceRequest; busy: string | null; onAccept: () => void; onCancel: () => void }) {
  return (
    <Card style={styles.gap6}>
      <View style={styles.row}>
        <View style={styles.flex}>
          <T size={14.5} w={800} color={sq.text}>
            {r.name}
          </T>
          <T size={12.5} color={sq.muted}>
            {r.kind === 'mm_organised' ? 'Whole tournament' : `× ${r.quantity}`} · {r.dates.map((d) => dateLabel(d).replace(/ \d{4}$/, '')).join(', ')}
          </T>
        </View>
        <ServiceStatusPill s={r.status} />
      </View>
      {r.quote ? <KV k="Quotation" v={`${inr(r.quote.amount)}${r.quote.note ? ` · ${r.quote.note}` : ''}`} /> : null}
      {r.assignee ? <KV k="Assigned" v={r.assignee} /> : null}
      {r.status === 'requested' ? (
        <T size={12.5} color={sq.muted}>
          {r.kind === 'mm_organised' ? 'MM is assessing the scope and will send a quotation. It is not confirmed yet.' : 'MM will confirm availability and send a quotation.'}
        </T>
      ) : null}
      <View style={styles.actions}>
        {r.status === 'quotation_sent' ? <Btn small label="Accept quotation" onPress={onAccept} busy={busy === r.id} /> : null}
        {['requested', 'quotation_sent', 'accepted'].includes(r.status) ? <Btn small kind="ghost" label="Cancel request" onPress={onCancel} disabled={busy === r.id} /> : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: sq.page },
  body: { padding: 18, gap: 12 },
  flex: { flex: 1, minWidth: 0 },
  gap2: { gap: 2 },
  gap6: { gap: 6 },
  gap8: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  actions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
});
