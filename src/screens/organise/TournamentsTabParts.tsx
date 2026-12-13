import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { MyEntry, MyOrganisation, OrgTournamentSummary } from '@/organise/types';
import { sportName } from '@/organise/config';
import { T } from '@/screens/onboarding/kit';
import { select } from '@/screens/join/parts';
import { Btn, EmptyNote, ErrorNote, Loading, NavyFill, sq } from '@/screens/squad/kit';
import { errorText, organise } from '@/services/organise';
import { fontFamily } from '@/theme';
import { useOrganiseSession } from './kit';
import { TournamentCard } from './OrganiseHomeScreen';

export type TournamentsMode = 'explore' | 'mine';

/** Navy "neumorphic" card on the Tournaments page: entry to organising. */
export function OrganiseCard() {
  return (
    <Pressable
      onPress={() => {
        select();
        router.push('/organise');
      }}
      accessibilityRole="button"
      accessibilityLabel="Organise a tournament. Register your organisation and run verified tournaments."
      style={({ pressed }) => [styles.card, pressed && { transform: [{ scale: 0.985 }] }]}
    >
      <NavyFill radius={18} />
      <View style={styles.icon}>
        <MaterialCommunityIcons name="trophy-outline" size={24} color={sq.navy} />
      </View>
      <View style={styles.flex}>
        <T size={17} w={800} color={sq.white} style={{ fontFamily: fontFamily.bodyHeavyItalic }}>
          Organise a tournament
        </T>
        <T size={12.5} color={sq.mutedOnNavy} lh={17} numberOfLines={2}>
          Register your organisation, get MM verified and run your own events.
        </T>
      </View>
      <View style={styles.go}>
        <Ionicons name="arrow-forward" size={18} color={sq.navy} />
      </View>
    </Pressable>
  );
}

/** Explore | My Tournaments switch, same look as the Squad inner tabs. */
export function ModeSwitch({ value, onChange }: { value: TournamentsMode; onChange: (m: TournamentsMode) => void }) {
  return (
    <View style={styles.track} accessibilityRole="tablist">
      {(
        [
          ['explore', 'Explore'],
          ['mine', 'My Tournaments'],
        ] as const
      ).map(([id, label]) => {
        const on = value === id;
        return (
          <Pressable
            key={id}
            onPress={() => {
              select();
              onChange(id);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            aria-selected={on}
            style={[styles.seg, on && styles.segOn]}
          >
            <T size={14} w={on ? 800 : 600} color={sq.navy} numberOfLines={1}>
              {label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** My Tournaments: tournaments you organise (with their status) and a link to the ones you play in. */
export function MyTournamentsPane() {
  const { me } = useOrganiseSession();
  const [orgs, setOrgs] = useState<MyOrganisation[] | null>(null);
  const [list, setList] = useState<OrgTournamentSummary[]>([]);
  const [entries, setEntries] = useState<MyEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const meId = me?.id ?? null;
  const load = useCallback(() => {
    if (!meId) return;
    setError(null);
    Promise.all([organise.myOrganisations(), organise.listOrgTournaments(), organise.myEntries()])
      .then(([o, t, e]) => {
        setOrgs(o);
        setList(t);
        setEntries(e);
      })
      .catch((e) => setError(errorText(e)));
  }, [meId]);
  useFocusEffect(load);

  const verified = orgs?.find((o) => o.status === 'verified' && o.permissions.includes('create_tournament'));
  return (
    <View style={styles.pane}>
      <Pressable
        onPress={() => router.push({ pathname: '/my-tournaments', params: { sub: 'upcoming' } })}
        style={styles.playing}
        accessibilityRole="button"
        accessibilityLabel="Playing: tournaments you registered for"
      >
        <MaterialCommunityIcons name="ticket-confirmation-outline" size={22} color={sq.navy} />
        <View style={styles.flex}>
          <T size={15} w={800} color={sq.text}>
            Playing
          </T>
          <T size={12.5} color={sq.muted}>
            Tournaments you registered for
          </T>
        </View>
        <Ionicons name="chevron-forward" size={18} color={sq.muted} />
      </Pressable>

      {entries.map((e) => (
        <Pressable
          key={e.id}
          onPress={() => router.push({ pathname: '/tournament/[id]', params: { id: e.tournamentId } })}
          style={styles.playing}
          accessibilityRole="button"
          accessibilityLabel={`${e.tournamentName}, ${e.name}, ${e.status}`}
        >
          <MaterialCommunityIcons name="shield-account-outline" size={22} color={sq.navy} />
          <View style={styles.flex}>
            <T size={14.5} w={800} color={sq.text} numberOfLines={1}>
              {e.tournamentName}
            </T>
            <T size={12.5} color={sq.muted} numberOfLines={1}>
              {e.name} · {sportName(e.sport)} · {e.status === 'approved' ? 'Confirmed' : e.status === 'pending' ? 'Waiting for approval' : 'Not accepted'}
            </T>
          </View>
          <Ionicons name="chevron-forward" size={18} color={sq.muted} />
        </Pressable>
      ))}

      <View style={styles.headRow}>
        <T size={17} w={800} color={sq.text} upper style={{ fontFamily: fontFamily.bodyHeavyItalic }} accessibilityRole="header">
          Organising
        </T>
        {verified ? <Btn small icon="add" label="New" onPress={() => router.push({ pathname: '/organise/new', params: { orgId: verified.id } })} /> : null}
      </View>
      {!me ? (
        <EmptyNote title="Log in to organise tournaments" action="Log in" onAction={() => router.push('/auth/sign-in')} />
      ) : error ? (
        <ErrorNote text={error} onRetry={load} />
      ) : !orgs ? (
        <Loading />
      ) : orgs.length === 0 ? (
        <EmptyNote
          title="You don’t organise any tournaments yet"
          body="Register your club, academy or school to run verified tournaments."
          action="Get started"
          onAction={() => router.push('/organise')}
        />
      ) : list.length === 0 ? (
        <EmptyNote
          title="No tournaments yet"
          body={verified ? 'Create one: it saves as a draft until you submit it.' : 'You can create tournaments after Mera Maidaan verifies your organisation.'}
          action="Open Organise"
          onAction={() => router.push('/organise')}
        />
      ) : (
        list.map((t) => <TournamentCard key={t.id} t={t} showOrg={orgs.length > 1} />)
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  card: {
    marginHorizontal: 20,
    marginTop: 16,
    borderRadius: 18,
    minHeight: 84,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    overflow: 'hidden',
    boxShadow: '0px 10px 24px rgba(11,22,51,0.28), inset 0px 1px 0px rgba(255,255,255,0.08)',
  },
  icon: { width: 46, height: 46, borderRadius: 14, backgroundColor: sq.lime, alignItems: 'center', justifyContent: 'center' },
  go: { width: 34, height: 34, borderRadius: 17, backgroundColor: sq.lime, alignItems: 'center', justifyContent: 'center' },
  track: { marginHorizontal: 20, marginTop: 16, height: 52, borderRadius: 14, backgroundColor: '#E3E9F5', padding: 4, flexDirection: 'row', gap: 4 },
  seg: { flex: 1, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  segOn: { backgroundColor: sq.lime },
  pane: { paddingHorizontal: 20, paddingTop: 18, gap: 12 },
  playing: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: sq.white, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: sq.border },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6, minHeight: 36 },
});
