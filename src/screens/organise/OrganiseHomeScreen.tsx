import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import { modelLabel, ORG_CAN_PREPARE, orgTypeLabel, REQUEST_STAGES, ROLE_LABEL, sportName } from '@/organise/config';
import type { MyOrganisation, OrgDashboard, OrgTournamentSummary } from '@/organise/types';
import { T } from '@/screens/onboarding/kit';
import { Btn, Card, EmptyNote, ErrorNote, H, Loading, SectionLabel, sq, SubHeader } from '@/screens/squad/kit';
import { canSeeAdminConsole, errorText, organise } from '@/services/organise';
import { useLoginGate } from '@/state/loginGate';
import { dateLabel, TournamentStatusPill, useOrganiseSession } from './kit';
import { OrganiseStart } from './StartScreen';

/**
 * /organise: the start page (board TStart) until you have a tournament; then your tournaments (your own requests as
 * an individual, and each organisation's), with "New tournament" opening "Who is organising?".
 */
export function OrganiseHomeScreen() {
  const dockSpace = useTabBarSpace();
  const { requireAuth } = useLoginGate();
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
  const back = () => (router.canGoBack() ? router.back() : router.replace('/tournaments'));
  const admin = canSeeAdminConsole() ? () => router.push('/mm-admin') : undefined;
  if (me && !error && orgs && trns.length === 0) return <OrganiseStart onBack={back} admin={admin} />;
  const mine = trns.filter((t) => t.organiserKind === 'individual');

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <SubHeader
        title="Organise"
        sub="Run verified tournaments on Mera Maidaan"
        onBack={back}
        right={
          canSeeAdminConsole() ? (
            <Pressable onPress={() => router.push('/mm-admin')} style={styles.adminBtn} accessibilityRole="button" accessibilityLabel="Open MM Admin console (development)">
              <Ionicons name="shield-half" size={18} color={sq.navy} />
            </Pressable>
          ) : undefined
        }
      />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: dockSpace }]}>
        {!hydrated ? (
          <Loading />
        ) : !me ? (
          <EmptyNote
            title="Sign in to organise"
            body="Organisations, venues and tournaments belong to a Mera Maidaan account."
            action="Sign in"
            onAction={() => requireAuth('createTournament')}
          />
        ) : error ? (
          <ErrorNote text={error} onRetry={load} />
        ) : !orgs ? (
          <Loading />
        ) : (
          <>
            <Btn icon="add" label="New tournament" onPress={() => router.push('/organise/who')} />
            {mine.length ? (
              <View style={styles.stack}>
                <SectionLabel>Your requests · MM Managed</SectionLabel>
                {mine.map((t) => (
                  <TournamentCard key={t.id} t={t} />
                ))}
              </View>
            ) : null}
            {orgs.map((o) => (
              <OrgBlock key={o.id} o={o} trns={trns.filter((t) => t.orgId === o.id)} />
            ))}
            {orgs.length ? <Btn kind="outline" icon="add" label="Register another organisation" onPress={() => router.push('/organise/register')} /> : null}
          </>
        )}
      </ScrollView>
      <AppDock />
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
  // Verification status lives in Profile › Organiser accounts; this block is about the organisation's tournaments.
  const unfinished = o.status === 'not_submitted';
  const canPrepare = ORG_CAN_PREPARE.includes(o.status);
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
        </View>
        <Dashboard orgId={o.id} />
        <View style={styles.actions}>
          {canEdit && (
            <Btn
              small
              kind={unfinished ? 'primary' : 'outline'}
              icon="create-outline"
              label={unfinished ? 'Complete details' : 'Details'}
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
          canCreate && canPrepare ? <Btn small icon="add" label="New tournament" onPress={() => router.push({ pathname: '/organise/new', params: { orgId: o.id } })} /> : undefined
        }
      >
        Tournaments
      </SectionLabel>
      {canCreate && !canPrepare ? (
        <Pressable onPress={() => router.push('/profile')} accessibilityRole="link" hitSlop={6}>
          <T size={13} w={700} color={sq.navy} lh={18}>
            {unfinished ? `Finish registering ${o.name} to create tournaments.` : `New tournaments for ${o.name} are paused.`} See Profile
          </T>
        </Pressable>
      ) : null}
      {trns.length === 0 && canPrepare ? <EmptyNote title="No tournaments yet" body="Create one: it saves as a draft until you submit it for MM approval." /> : null}
      {trns.map((t) => (
        <TournamentCard key={t.id} t={t} />
      ))}
    </View>
  );
}

export function TournamentCard({ t, showOrg }: { t: OrgTournamentSummary; showOrg?: boolean }) {
  const ind = t.organiserKind === 'individual';
  const open = () =>
    t.status === 'draft' || (t.status === 'changes_required' && !ind)
      ? router.push({ pathname: '/organise/new', params: { id: t.id } })
      : t.status === 'published' && !ind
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
      {ind && t.stage && t.status !== 'draft' && t.status !== 'changes_required' ? (
        <T size={12.5} w={700} color={sq.navy}>
          {modelLabel(t.model)} · {REQUEST_STAGES.find((x) => x.id === t.stage)?.label} →
        </T>
      ) : null}
      {t.status === 'draft' ? (
        <T size={12.5} w={700} color={sq.navy}>
          Continue from step {Math.min(3, Math.max(1, t.lastStep))} of 3 →
        </T>
      ) : null}
      {t.status === 'changes_required' && t.reviewNote ? (
        <T size={12.5} color={sq.red} numberOfLines={2}>
          MM: {t.reviewNote}
        </T>
      ) : null}
      {t.status === 'approved' && !ind ? (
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
  rowTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dash: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  dashCell: { width: '23%', flexGrow: 1, backgroundColor: sq.page, borderRadius: 8, paddingVertical: 8, alignItems: 'center' },
  adminBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: sq.lime, alignItems: 'center', justifyContent: 'center' },
});
