import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MANAGEMENT_MODELS, orgTypeLabel, ROLE_LABEL, sportName } from '@/organise/config';
import type { MyOrganisation, OrgDashboard, OrgTournamentSummary } from '@/organise/types';
import { T } from '@/screens/onboarding/kit';
import { Btn, Card, EmptyNote, ErrorNote, H, Loading, SectionLabel, sq, SubHeader } from '@/screens/squad/kit';
import { canSeeAdminConsole, errorText, organise } from '@/services/organise';
import { Banner, dateLabel, OrgStatusPill, TournamentStatusPill, useOrganiseSession } from './kit';

/** /organise: your organisations, their verification, venues, members and tournaments. */
export function OrganiseHomeScreen() {
  const insets = useSafeAreaInsets();
  const { me, hydrated } = useOrganiseSession();
  const [orgs, setOrgs] = useState<MyOrganisation[] | null>(null);
  const [trns, setTrns] = useState<OrgTournamentSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const meId = me?.id ?? null;

  const load = useCallback(() => {
    if (!meId) return;
    setError(null);
    Promise.all([organise.myOrganisations(), organise.listOrgTournaments()])
      .then(([o, t]) => {
        setOrgs(o);
        setTrns(t);
      })
      .catch((e) => setError(errorText(e)));
  }, [meId]);
  useFocusEffect(load);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <SubHeader
        title="Organise"
        sub="Run verified tournaments on Mera Maidaan"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/tournaments'))}
        right={
          canSeeAdminConsole() ? (
            <Pressable onPress={() => router.push('/mm-admin')} style={styles.adminBtn} accessibilityRole="button" accessibilityLabel="Open MM Admin console (development)">
              <Ionicons name="shield-half" size={18} color={sq.navy} />
            </Pressable>
          ) : undefined
        }
      />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 32 }]}>
        {!hydrated ? (
          <Loading />
        ) : !me ? (
          <EmptyNote
            title="Log in to organise"
            body="Organisations, venues and tournaments belong to a Mera Maidaan account."
            action="Log in"
            onAction={() => router.push('/auth/sign-in')}
          />
        ) : error ? (
          <ErrorNote text={error} onRetry={load} />
        ) : !orgs ? (
          <Loading />
        ) : orgs.length === 0 ? (
          <Intro />
        ) : (
          <>
            {orgs.map((o) => (
              <OrgBlock key={o.id} o={o} trns={trns.filter((t) => t.orgId === o.id)} />
            ))}
            <Btn kind="outline" icon="add" label="Register another organisation" onPress={() => router.push('/organise/register')} />
          </>
        )}
      </ScrollView>
    </View>
  );
}

function Intro() {
  return (
    <View style={styles.stack}>
      <Card style={styles.introCard}>
        <H size={22}>Organise with Mera Maidaan</H>
        <T size={14} color={sq.muted} lh={20}>
          Register your club, academy, school or association. Once Mera Maidaan verifies it, you can create tournaments, add venues and invite your team.
        </T>
        {['Register your organisation', 'Mera Maidaan verifies it', 'Add venues and create tournaments', 'MM approves each tournament, then you publish'].map((s, i) => (
          <View key={s} style={styles.stepRow}>
            <View style={styles.stepNum}>
              <T size={12} w={900} color={sq.navy}>
                {i + 1}
              </T>
            </View>
            <T size={14} w={700} color={sq.text} style={styles.flex}>
              {s}
            </T>
          </View>
        ))}
        <Btn label="Register your organisation" icon="business" onPress={() => router.push('/organise/register')} />
      </Card>
      <SectionLabel>Three ways to run it</SectionLabel>
      {MANAGEMENT_MODELS.map((m) => (
        <Card key={m.id} style={styles.gap6}>
          <T size={15} w={800} color={sq.text}>
            {m.label} ·{' '}
            <T size={13.5} w={600} color={sq.muted}>
              {m.short}
            </T>
          </T>
          <T size={13} color={sq.muted} lh={18}>
            {m.body}
          </T>
        </Card>
      ))}
    </View>
  );
}

function Dashboard({ orgId }: { orgId: string }) {
  const [d, setD] = useState<OrgDashboard | null>(null);
  useFocusEffect(
    useCallback(() => {
      organise
        .orgDashboard(orgId)
        .then(setD)
        .catch(() => {});
    }, [orgId]),
  );
  if (!d) return null;
  const cells: [string, number][] = [
    ['Total', d.total],
    ['Drafts', d.draft],
    ['With MM', d.pending],
    ['Published', d.published],
    ['Live', d.live],
    ['Completed', d.completed],
    ['Teams in', d.registeredTeams],
    ['To approve', d.pendingEntries],
  ];
  return (
    <View style={styles.dash} accessibilityLabel={cells.map(([k, v]) => `${k} ${v}`).join(', ')}>
      {cells.map(([k, v]) => (
        <View key={k} style={styles.dashCell}>
          <T size={18} w={900} color={k === 'To approve' && v ? sq.red : sq.text}>
            {v}
          </T>
          <T size={10.5} w={800} color={sq.muted} upper numberOfLines={1}>
            {k}
          </T>
        </View>
      ))}
    </View>
  );
}

function OrgBlock({ o, trns }: { o: MyOrganisation; trns: OrgTournamentSummary[] }) {
  const canEdit = o.permissions.includes('manage_org');
  const canCreate = o.permissions.includes('create_tournament');
  const editable = o.status === 'not_submitted' || o.status === 'changes_required';
  return (
    <View style={styles.stack}>
      <Card style={styles.gap10}>
        <View style={styles.rowTop}>
          <View style={styles.flex}>
            <H size={19} upper={false}>
              {o.name}
            </H>
            <T size={12.5} color={sq.muted}>
              {orgTypeLabel(o.type)} · {o.address.city} · You: {ROLE_LABEL[o.myRole].split(' ·')[0]}
            </T>
          </View>
          <OrgStatusPill s={o.status} />
        </View>
        {o.status === 'verified' && <Dashboard orgId={o.id} />}
        {o.status === 'not_submitted' && (
          <Banner
            tone="navy"
            title="Finish and submit for verification"
            body="Add the representative’s documents, then submit. You can create tournaments once Mera Maidaan verifies the organisation."
          />
        )}
        {(o.status === 'submitted' || o.status === 'under_review') && (
          <Banner title="Mera Maidaan is verifying your organisation" body="This usually takes 1–2 working days. You can add venues meanwhile." />
        )}
        {o.status === 'changes_required' && <Banner tone="red" icon="alert-circle" title="Changes required" body={o.reviewNote} />}
        {o.status === 'rejected' && <Banner tone="red" icon="close-circle" title="Not verified" body={o.reviewNote} />}
        {o.status === 'suspended' && <Banner tone="red" icon="ban" title="Suspended by Mera Maidaan" body={o.reviewNote ?? 'Its tournaments are hidden until MM reinstates it.'} />}
        <View style={styles.actions}>
          {canEdit && (
            <Btn
              small
              kind={editable ? 'primary' : 'outline'}
              icon="create-outline"
              label={editable ? 'Complete details' : 'Details'}
              onPress={() => router.push({ pathname: '/organise/register', params: { id: o.id } })}
            />
          )}
          <Btn small kind="outline" icon="location-outline" label="Venues" onPress={() => router.push({ pathname: '/organise/venues', params: { orgId: o.id } })} />
          <Btn
            small
            kind="outline"
            icon="people-outline"
            label={`Members · ${o.members.length}`}
            onPress={() => router.push({ pathname: '/organise/members', params: { orgId: o.id } })}
          />
        </View>
      </Card>

      <SectionLabel
        right={
          canCreate && o.status === 'verified' ? (
            <Btn small icon="add" label="New tournament" onPress={() => router.push({ pathname: '/organise/new', params: { orgId: o.id } })} />
          ) : undefined
        }
      >
        Tournaments
      </SectionLabel>
      {o.status !== 'verified' && canCreate ? (
        <T size={13} color={sq.muted} lh={18}>
          You can create tournaments after Mera Maidaan verifies {o.name}.
        </T>
      ) : null}
      {trns.length === 0 && o.status === 'verified' ? <EmptyNote title="No tournaments yet" body="Create one: it saves as a draft until you submit it for MM approval." /> : null}
      {trns.map((t) => (
        <TournamentCard key={t.id} t={t} />
      ))}
    </View>
  );
}

export function TournamentCard({ t, showOrg }: { t: OrgTournamentSummary; showOrg?: boolean }) {
  const open = () =>
    t.status === 'draft' || t.status === 'changes_required'
      ? router.push({ pathname: '/organise/new', params: { id: t.id } })
      : t.status === 'published'
        ? router.push({ pathname: '/organise/manage/[id]', params: { id: t.id } })
        : router.push({ pathname: '/organise/tournament/[id]', params: { id: t.id } });
  return (
    <Card onPress={open} accessibilityLabel={`${t.name}, ${t.status}`} style={styles.gap6}>
      <View style={styles.rowTop}>
        <View style={styles.flex}>
          <T size={15.5} w={800} color={sq.text} numberOfLines={2}>
            {t.name}
          </T>
          <T size={12.5} color={sq.muted} numberOfLines={1}>
            {sportName(t.sport)} · {dateLabel(t.startDate)}
            {t.venueName ? ` · ${t.venueName}` : ''}
            {showOrg ? ` · ${t.orgName}` : ''}
          </T>
        </View>
        <TournamentStatusPill s={t.status} phase={t.phase} />
      </View>
      {t.status === 'draft' ? (
        <T size={12.5} w={700} color={sq.navy}>
          Continue from step {t.lastStep + 1} of 8 →
        </T>
      ) : null}
      {t.status === 'changes_required' && t.reviewNote ? (
        <T size={12.5} color={sq.red} numberOfLines={2}>
          MM: {t.reviewNote}
        </T>
      ) : null}
      {t.status === 'approved' ? (
        <T size={12.5} w={700} color={sq.green}>
          Approved by MM: ready to publish →
        </T>
      ) : null}
      {t.changesPendingReview ? (
        <T size={12.5} w={700} color={sq.amber}>
          Changes waiting for MM review
        </T>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: sq.page },
  body: { padding: 18, gap: 18 },
  stack: { gap: 12 },
  flex: { flex: 1, minWidth: 0 },
  gap6: { gap: 6 },
  gap10: { gap: 10 },
  introCard: { gap: 12, padding: 18 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: sq.lime, alignItems: 'center', justifyContent: 'center' },
  rowTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dash: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  dashCell: { width: '23%', flexGrow: 1, backgroundColor: sq.page, borderRadius: 8, paddingVertical: 8, alignItems: 'center' },
  adminBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: sq.lime, alignItems: 'center', justifyContent: 'center' },
});
