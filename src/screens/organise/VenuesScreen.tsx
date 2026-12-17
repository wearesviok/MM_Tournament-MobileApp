import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import { AUTH_KINDS, sportName, venueTypeLabel } from '@/organise/config';
import type { MyOrganisation, Venue } from '@/organise/types';
import { T } from '@/screens/onboarding/kit';
import { Btn, Card, EmptyNote, ErrorNote, Loading, Pill, sq, SubHeader } from '@/screens/squad/kit';
import { errorText, organise } from '@/services/organise';
import { useToast } from '@/state/toast';
import { useOrganiseSession, VenueStatusPill } from './kit';

/** /organise/venues?orgId: the organisation's own and external venues, each verified by MM on its own. */
export function VenuesScreen() {
  const dockSpace = useTabBarSpace();
  const { orgId } = useLocalSearchParams<{ orgId: string }>();
  useOrganiseSession();
  const toast = useToast();
  const [org, setOrg] = useState<MyOrganisation | null>(null);
  const [venues, setVenues] = useState<Venue[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  const load = useCallback(() => {
    Promise.all([organise.getOrganisation(orgId), organise.listVenues(orgId, true)])
      .then(([o, v]) => {
        setOrg(o);
        setVenues(v);
      })
      .catch((e) => setError(errorText(e)));
  }, [orgId]);
  useFocusEffect(load);

  const canManage = !!org?.permissions.includes('manage_venues');
  const archive = async (v: Venue, archived: boolean) => {
    try {
      await organise.archiveVenue(orgId, v.id, archived);
      load();
      toast.show(archived ? 'Venue archived' : 'Venue restored');
    } catch (e) {
      toast.show(errorText(e));
    }
  };
  const shown = venues?.filter((v) => v.archived === showArchived) ?? [];

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <SubHeader title="Venues" sub={org?.name} onBack={() => router.back()} />
      {error ? (
        <View style={styles.body}>
          <ErrorNote text={error} onRetry={load} />
        </View>
      ) : !venues ? (
        <Loading />
      ) : (
        <ScrollView contentContainerStyle={[styles.body, { paddingBottom: dockSpace }]}>
          <T size={13} color={sq.muted} lh={18}>
            Add the grounds you own and the ones you book. Mera Maidaan checks each venue and your right to use it, separately from your organisation’s verification.
          </T>
          {canManage && <Btn icon="add" label="Add venue" onPress={() => router.push({ pathname: '/organise/venue', params: { orgId } })} />}
          {shown.length === 0 ? (
            <EmptyNote title={showArchived ? 'No archived venues' : 'No venues yet'} body={showArchived ? undefined : 'Add a venue to use it in your tournaments.'} />
          ) : null}
          {shown.map((v) => (
            <Card
              key={v.id}
              style={styles.card}
              onPress={canManage && !v.archived ? () => router.push({ pathname: '/organise/venue', params: { orgId, id: v.id } }) : undefined}
              accessibilityLabel={`Edit ${v.name}`}
            >
              <View style={styles.row}>
                <View style={styles.flex}>
                  <T size={15.5} w={800} color={sq.text}>
                    {v.name}
                  </T>
                  <T size={12.5} color={sq.muted} numberOfLines={2}>
                    {venueTypeLabel(v.type)} · {v.address.city} · {v.sports.map(sportName).join(', ')}
                  </T>
                </View>
                <VenueStatusPill s={v.status} />
              </View>
              <View style={styles.pills}>
                <Pill
                  label={v.ownership === 'organisation' ? 'Organisation venue' : 'External venue'}
                  tone={v.ownership === 'organisation' ? 'navy' : 'grey'}
                  icon={v.ownership === 'organisation' ? 'home' : 'swap-horizontal'}
                />
                <Pill label={AUTH_KINDS.find((k) => k.id === v.authorisation.kind)?.label ?? ''} />
              </View>
              {v.status === 'rejected' && v.reviewNote ? (
                <T size={12.5} color={sq.red}>
                  MM: {v.reviewNote}
                </T>
              ) : null}
              {canManage && (
                <View style={styles.actionsRow}>
                  <Btn small kind="ghost" icon={v.archived ? 'refresh' : 'archive-outline'} label={v.archived ? 'Restore' : 'Archive'} onPress={() => archive(v, !v.archived)} />
                </View>
              )}
            </Card>
          ))}
          {venues.some((v) => v.archived) || showArchived ? (
            <Btn kind="ghost" label={showArchived ? 'Show active venues' : 'Show archived venues'} onPress={() => setShowArchived((x) => !x)} />
          ) : null}
        </ScrollView>
      )}
      <AppDock />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: sq.page },
  body: { padding: 18, gap: 12 },
  card: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  actionsRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  flex: { flex: 1, minWidth: 0 },
});
