import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Linking, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { T } from '@/screens/onboarding/kit';
import { adminVenues, openPaper, photoUri, reviewVenue, venueErrorText } from '@/services/venues';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { mainSport, sportNames } from '@/venues/config';
import { rupees, venueChecks } from '@/venues/rules';
import type { AdminVenue, Paper, VenueStatus } from '@/venues/types';
import { BigButton, Court, GreyButton, LineInput, PAD, RoundButton, Title, UnderTabs, vn } from './kit';

type Tab = 'pending' | 'active' | 'suspended';
const EMPTY: Record<Tab, string> = { pending: 'No new venues to check.', active: 'No venues are listed yet.', suspended: 'No venues are suspended.' };

/** /venues/checks: MM Admin approves venues players sent, and edits or suspends listed ones. The server checks the role. */
export function VenueChecksScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [list, setList] = useState<AdminVenue[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('pending');
  const [busy, setBusy] = useState<string | null>(null);

  // Opened directly (a link, a reload): wait until the saved sign-in has loaded.
  const { hydrated, isGuest } = useSession();
  const load = useCallback(() => {
    if (!hydrated) return;
    adminVenues()
      .then((l) => {
        setList(l);
        setError(null);
      })
      .catch((e) => setError(venueErrorText(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- again when somebody signs in or out
  }, [hydrated, isGuest]);
  // Again after coming back from the edit page.
  useFocusEffect(load);

  const act = async (v: AdminVenue, action: Parameters<typeof reviewVenue>[1], done: string, note?: string) => {
    setBusy(v.id);
    try {
      const next = await reviewVenue(v.id, action, note);
      setList((l) => l && l.map((x) => (x.id === v.id ? next : x)));
      toast.show(`${v.name}: ${done}`);
    } catch (e) {
      toast.show(venueErrorText(e));
      load();
    } finally {
      setBusy(null);
    }
  };

  const of = (s: VenueStatus) => (list ?? []).filter((v) => v.status === s);
  const rows = of(tab);
  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 32 }} keyboardShouldPersistTaps="handled">
        <View style={[styles.head, { paddingTop: insets.top + 12 }]}>
          <View style={styles.top}>
            <RoundButton icon="chevron-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/mm-admin'))} />
            <GreyButton icon="add" label="Add a venue" onPress={() => router.push('/venues/new')} />
          </View>
          <Title size={36}>Venue checks</Title>
          <T size={15} w={500} color={vn.muted}>
            MM Admin
          </T>
        </View>
        {error ? (
          <View style={styles.state}>
            <T size={16} lh={22} w={600} color={vn.navy}>
              {error}
            </T>
            <GreyButton label="Try again" onPress={load} />
          </View>
        ) : !list ? (
          <ActivityIndicator color={vn.navy} style={styles.state} />
        ) : (
          <>
            <View style={styles.tabs}>
              <UnderTabs
                value={tab}
                options={[
                  { v: 'pending', label: 'New', count: of('pending').length },
                  { v: 'active', label: 'Active', count: of('active').length },
                  { v: 'suspended', label: 'Suspended', count: of('suspended').length },
                ]}
                onChange={setTab}
              />
            </View>
            {rows.length ? (
              rows.map((v) => <Item key={v.id} v={v} busy={busy === v.id} act={act} />)
            ) : (
              <T size={16} w={600} color={vn.muted} style={styles.state}>
                {EMPTY[tab]}
              </T>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function Item({ v, busy, act }: { v: AdminVenue; busy: boolean; act: (v: AdminVenue, action: Parameters<typeof reviewVenue>[1], done: string, note?: string) => void }) {
  const [rejecting, setRejecting] = useState(false);
  const [why, setWhy] = useState('');
  const pending = v.status === 'pending';
  return (
    <View style={styles.item}>
      <View style={styles.itemHead}>
        <View style={styles.icon}>
          <Court sport={mainSport(v.sports)} width={50} color={vn.lime} />
        </View>
        <View style={styles.flex}>
          <T size={18.5} lh={23} w={800} color={vn.navy}>
            {v.name}
          </T>
          <T size={14.5} lh={20} w={500} color={vn.muted}>
            {[sportNames(v.sports).join(', '), v.area].filter(Boolean).join(', ')}
            {v.submittedBy ? `. From ${v.submittedBy}` : ''}
          </T>
        </View>
      </View>
      {pending ? (
        <>
          <T size={15} lh={21} w={600} color={vn.navy}>
            {[v.address, v.area, v.city].filter(Boolean).join(', ')}
          </T>
          {v.photos.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photos}>
              {v.photos.map((p) => (
                <Image key={p.id} source={{ uri: photoUri(p.url) }} style={styles.photo} contentFit="cover" accessibilityLabel={`Photo of ${v.name}`} />
              ))}
            </ScrollView>
          ) : null}
          <View style={styles.checks}>
            {venueChecks(v).map((c) => (
              <View key={c.text} style={styles.check} accessible accessibilityLabel={`${c.ok ? 'OK' : 'Look closer'}: ${c.text}`}>
                {c.ok ? (
                  <Ionicons name="checkmark" size={20} color={vn.green} />
                ) : (
                  <T size={18} w={900} color={vn.amber} align="center" style={styles.bang}>
                    !
                  </T>
                )}
                <T size={15.5} w={700} color={vn.navy}>
                  {c.text}
                </T>
              </View>
            ))}
          </View>
          {v.papers.length ? <Papers v={v} /> : null}
          <View style={styles.two}>
            <GreyButton style={styles.flex} icon="map-outline" label="Map" onPress={() => Linking.openURL(`https://www.google.com/maps?q=${v.lat},${v.lng}`)} />
            {v.contactPhone ? <GreyButton style={styles.flex} icon="call-outline" label="Call" onPress={() => Linking.openURL(`tel:${v.contactPhone}`)} /> : null}
          </View>
          {rejecting ? (
            <>
              <LineInput label="Why? The sender sees this." value={why} onChange={setWhy} placeholder="Address not found" maxLength={300} />
              <View style={styles.two}>
                <GreyButton style={styles.flex} label="Cancel" onPress={() => setRejecting(false)} />
                <GreyButton style={styles.flex} label="Reject venue" color={vn.red} disabled={busy || !why.trim()} onPress={() => act(v, 'reject', 'rejected', why.trim())} />
              </View>
            </>
          ) : (
            <View style={styles.two}>
              <View style={styles.approve}>
                <BigButton label={v.listedBy ? 'Approve and verify' : 'Approve'} busy={busy} onPress={() => act(v, 'approve', 'now listed')} />
              </View>
              <GreyButton style={styles.flex} label="Reject" color={vn.red} disabled={busy} onPress={() => setRejecting(true)} />
            </View>
          )}
        </>
      ) : (
        <View style={styles.status}>
          <T size={15} w={700} color={vn.navy} style={styles.flex}>
            {[v.pricePerHour !== null ? `${rupees(v.pricePerHour)} / hour` : 'No price', v.verified && 'Verified', v.featured && 'Featured'].filter(Boolean).join(' · ')}
          </T>
          {v.status === 'active' ? (
            <GreyButton label="Suspend" color={vn.red} disabled={busy} onPress={() => act(v, 'suspend', 'suspended. Players can’t see it.')} />
          ) : (
            <GreyButton label="Make active" disabled={busy} onPress={() => act(v, 'activate', 'listed again')} />
          )}
        </View>
      )}
      <Pressable onPress={() => router.push({ pathname: '/venues/new', params: { id: v.id } })} accessibilityRole="button" accessibilityLabel={`Open and edit ${v.name}`} style={styles.edit}>
        <T size={15} w={800} color={vn.navy}>
          Open and edit
        </T>
        <Ionicons name="chevron-forward" size={19} color={vn.navy} />
      </Pressable>
    </View>
  );
}

/** The owner's private papers. Fetched only when asked for, and dropped when the page closes. */
function Papers({ v }: { v: AdminVenue }) {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [open, setOpen] = useState<{ kind: Paper; image: string } | null>(null);
  const [loading, setLoading] = useState<Paper | null>(null);
  const show = async (kind: Paper) => {
    setLoading(kind);
    try {
      setOpen({ kind, image: await openPaper(v.id, kind) });
    } catch (e) {
      toast.show(venueErrorText(e));
    } finally {
      setLoading(null);
    }
  };
  const title = (k: Paper) => (k === 'id' ? 'Photo ID' : 'Ownership paper');
  return (
    <View style={styles.two}>
      {v.papers.map((k) => (
        <GreyButton key={k} style={styles.flex} icon="document-text-outline" label={loading === k ? 'Opening…' : k === 'id' ? 'Photo ID' : 'Ownership'} disabled={!!loading} onPress={() => show(k)} />
      ))}
      <Modal visible={!!open} animationType="fade" onRequestClose={() => setOpen(null)}>
        {open ? (
          <View style={[styles.paper, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.paperTop}>
              <RoundButton dark icon="close" label="Close" onPress={() => setOpen(null)} />
              <View style={styles.flex}>
                <T size={18} w={800}>
                  {title(open.kind)}
                </T>
                <T size={14.5} w={500} color={vn.mutedOnNavy}>
                  Listed by {v.ownerName}
                </T>
              </View>
            </View>
            <ScrollView style={styles.flex} contentContainerStyle={styles.paperScroll} maximumZoomScale={5} minimumZoomScale={1} centerContent>
              <Image source={{ uri: open.image }} style={styles.paperImage} contentFit="contain" cachePolicy="none" accessibilityLabel={title(open.kind)} />
            </ScrollView>
          </View>
        ) : null}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  paper: { flex: 1, backgroundColor: vn.navy, gap: 16 },
  paperTop: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: PAD },
  paperScroll: { flexGrow: 1 },
  paperImage: { flex: 1, minHeight: 420 },
  root: { flex: 1, backgroundColor: vn.white },
  flex: { flex: 1, minWidth: 0 },
  head: { paddingHorizontal: PAD, gap: 2 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  tabs: { paddingHorizontal: PAD, paddingTop: 14 },
  state: { paddingHorizontal: PAD, paddingVertical: 32, gap: 16 },
  item: { paddingHorizontal: PAD, paddingTop: 22, gap: 14, borderBottomWidth: 10, borderBottomColor: vn.grey },
  itemHead: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  icon: { width: 76, height: 76, borderRadius: 14, backgroundColor: vn.navy, alignItems: 'center', justifyContent: 'center' },
  photos: { gap: 8 },
  photo: { width: 128, height: 96, borderRadius: 12, backgroundColor: vn.grey },
  checks: { gap: 10 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bang: { width: 20 },
  two: { flexDirection: 'row', gap: 10 },
  approve: { flex: 1.7 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  edit: { minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
