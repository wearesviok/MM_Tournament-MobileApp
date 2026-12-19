import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableScale } from '@/components/ui/Pressable';
import { T } from '@/screens/onboarding/kit';
import { deleteListing, myListing, venueErrorText } from '@/services/venues';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { listingStatus } from '@/venues/listing';
import type { Listing } from '@/venues/types';
import { BigButton, PAD, photoOf, RoundButton, Title, vn } from './kit';
import { ListingCard } from './ListingCard';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/venues'));
const BAR = { done: vn.lime, fix: '#FFB020', off: 'rgba(255,255,255,0.25)' };
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** /venues/mine/[id]: what is happening with a ground I listed. */
export function MyListingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { hydrated, isGuest } = useSession();
  const [v, setV] = useState<Listing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pulling, setPulling] = useState(false);
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!hydrated) return;
    try {
      setV(await myListing(id));
      setError(null);
    } catch (e) {
      setError(venueErrorText(e));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- again when somebody signs in or out
  }, [id, hydrated, isGuest]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const remove = async () => {
    setDeleting(true);
    try {
      await deleteListing(id);
      toast.show('Listing deleted, with its photos and papers.');
      router.replace('/venues');
    } catch (e) {
      toast.show(venueErrorText(e));
      setDeleting(false);
      void load();
    }
  };

  const s = v && listingStatus(v);
  const mine = v?.status === 'draft' || v?.status === 'rejected';
  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32, paddingHorizontal: PAD }}
        refreshControl={
          <RefreshControl
            refreshing={pulling}
            tintColor={vn.lime}
            onRefresh={() => {
              setPulling(true);
              void load().finally(() => setPulling(false));
            }}
          />
        }
      >
        <View style={styles.top}>
          <RoundButton dark icon="chevron-back" label="Back" onPress={goBack} />
          <Title size={27} color={vn.white}>
            Your listing
          </Title>
        </View>
        {error && !v ? (
          <View style={styles.state}>
            <T size={16} lh={22} w={600}>
              {error}
            </T>
            <BigButton label="Try again" onPress={load} />
          </View>
        ) : !v || !s ? (
          <ActivityIndicator color={vn.lime} style={styles.state} accessibilityLabel="Loading your listing" />
        ) : (
          <>
            <View style={styles.card}>
              <ListingCard v={v} photo={photoOf(v)} />
            </View>
            <View style={styles.bars} accessible accessibilityLabel={`Status: ${s.tag}`}>
              {[
                ['Sent', v.sentAt && v.status !== 'draft' ? when(v.sentAt) : 'Not yet'],
                ['Checked', v.status === 'draft' ? 'ID, papers, photos' : v.status === 'pending' ? 'In progress' : v.reviewedAt ? when(v.reviewedAt) : ''],
                ['Listed', v.status === 'active' ? 'Players see it' : v.status === 'suspended' ? 'Hidden for now' : 'Not yet'],
              ].map(([a, b], i) => (
                <View key={a} style={styles.flex}>
                  <View style={[styles.bar, { backgroundColor: BAR[s.bars[i]!] }]} />
                  <T size={15} lh={19} w={800}>
                    {a}
                  </T>
                  <T size={13.5} lh={18} w={500} color="#C3CBE2">
                    {b}
                  </T>
                </View>
              ))}
            </View>
            <View style={styles.words} accessibilityLiveRegion="polite">
              <Title size={30} color={vn.white}>
                {s.title}
              </Title>
              <T size={17} lh={24} w={500} color="#D5DCEC">
                {s.text}
              </T>
            </View>
            {s.action === 'fix' ? (
              <BigButton label={v.status === 'draft' ? 'Finish and send' : 'Fix it and send again'} onPress={() => router.push({ pathname: '/venues/list', params: { id: v.id } })} />
            ) : s.action === 'open' ? (
              <BigButton label="See its page" onPress={() => router.push({ pathname: '/venues/[id]', params: { id: v.id } })} />
            ) : (
              <BigButton label="Back to venues" onPress={() => router.replace('/venues')} />
            )}
            {mine ? (
              asking ? (
                <View style={styles.ask}>
                  <T size={16} lh={22} w={700}>
                    Delete {v.name}? Its photos and papers go too. You can’t undo this.
                  </T>
                  <View style={styles.two}>
                    <PressableScale onPress={() => setAsking(false)} disabled={deleting} accessibilityRole="button" style={styles.quiet}>
                      <T size={15.5} w={800}>
                        Keep it
                      </T>
                    </PressableScale>
                    <PressableScale onPress={remove} disabled={deleting} accessibilityRole="button" style={[styles.quiet, styles.danger]}>
                      <T size={15.5} w={800} color={vn.red}>
                        {deleting ? 'Deleting…' : 'Delete'}
                      </T>
                    </PressableScale>
                  </View>
                </View>
              ) : (
                <Pressable onPress={() => setAsking(true)} accessibilityRole="button" style={styles.delete}>
                  <T size={15.5} w={700} color="#C3CBE2">
                    Delete this listing
                  </T>
                </Pressable>
              )
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: vn.navy },
  flex: { flex: 1, minWidth: 0 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  state: { paddingTop: 60, gap: 20 },
  card: { marginTop: 24 },
  bars: { flexDirection: 'row', gap: 6, marginTop: 28 },
  bar: { height: 5, borderRadius: 3, marginBottom: 10 },
  words: { gap: 8, marginTop: 30, marginBottom: 24 },
  delete: { minHeight: 52, marginTop: 10, alignItems: 'center', justifyContent: 'center' },
  ask: { marginTop: 28, gap: 16 },
  two: { flexDirection: 'row', gap: 10 },
  quiet: { flex: 1, minHeight: 52, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  danger: { backgroundColor: vn.white },
});
