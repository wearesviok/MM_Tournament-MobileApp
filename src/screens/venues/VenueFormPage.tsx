import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableScale } from '@/components/ui/Pressable';
import { ApiError } from '@/api/errors';
import { useAsync } from '@/data/useAsync';
import { T } from '@/screens/onboarding/kit';
import { addVenuePhoto, adminVenues, editVenue, photoUri, pickVenuePhotos, removeVenuePhoto, sendVenue, venueErrorText } from '@/services/venues';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { mainSport, sportNames } from '@/venues/config';
import { changedDetails, cleanPhone, EMPTY_VENUE, hourLabel, venueErrors, type VenueErrors } from '@/venues/rules';
import type { AdminVenue, VenueDetails } from '@/venues/types';
import { BigButton, Court, DayRows, FacilityList, GreyButton, HourRow, LineInput, Note, PAD, RoundButton, SportTiles, SwitchRow, Title, UnderTabs, vn } from './kit';
import { PlaceInput } from './PlaceInput';

const MAX_PHOTOS = 6;
type Photo = { uri: string; /** Set once it is on the server. */ id?: string };
type FormErrors = VenueErrors & { runsIt?: string };
const goBack = () => (router.canGoBack() ? router.back() : router.replace('/venues'));

/** /venues/new: a player sends a venue. With ?id= (from Venue checks) MM Admin edits it. */
export function VenueFormPage() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  // Opened directly (a link, a reload): wait until the saved sign-in has loaded.
  const { hydrated } = useSession();
  if (!hydrated) return null;
  return id ? <EditVenue id={id} /> : <VenueForm />;
}

function EditVenue({ id }: { id: string }) {
  const insets = useSafeAreaInsets();
  const list = useAsync(adminVenues, [id]);
  const venue = list.status === 'success' ? list.data.find((v) => v.id === id) : undefined;
  if (venue) return <VenueForm venue={venue} />;
  return (
    <View style={[styles.root, styles.wait, { paddingTop: insets.top + 12 }]}>
      <StatusBar style="dark" />
      <RoundButton icon="chevron-back" label="Back" onPress={goBack} />
      {list.status === 'loading' ? (
        <ActivityIndicator color={vn.navy} />
      ) : (
        <>
          <T size={16} lh={22} w={600} color={vn.navy}>
            {list.status === 'error' ? venueErrorText(list.error) : 'This venue isn’t there any more.'}
          </T>
          <GreyButton label="Try again" onPress={list.reload} />
        </>
      )}
    </View>
  );
}

const detailsOf = (v: AdminVenue): VenueDetails => ({
  name: v.name,
  address: v.address,
  area: v.area,
  city: v.city,
  lat: v.lat,
  lng: v.lng,
  sports: v.sports,
  setting: v.setting,
  facilities: v.facilities,
  pricePerHour: v.pricePerHour,
  maxPlayers: v.maxPlayers,
  contactPhone: v.contactPhone,
  description: v.description,
  surface: v.surface,
  boundaryM: v.boundaryM,
  seating: v.seating,
  eveningPrice: v.eveningPrice,
  fullDayPrice: v.fullDayPrice,
  opensAt: v.opensAt,
  eveningFrom: v.eveningFrom,
  closesAt: v.closesAt,
  publicPhone: v.publicPhone,
  lengthM: v.lengthM,
  widthM: v.widthM,
  openDays: v.openDays,
  hideAddress: v.addressHidden,
});

function VenueForm({ venue }: { venue?: AdminVenue }) {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [before] = useState<VenueDetails>(venue ? detailsOf(venue) : EMPTY_VENUE);
  const [v, setV] = useState(before);
  const [runsIt, setRunsIt] = useState<'me' | 'other' | null>(null);
  const [verified, setVerified] = useState(venue?.verified ?? false);
  const [featured, setFeatured] = useState(venue?.featured ?? false);
  const [photos, setPhotos] = useState<Photo[]>(venue ? venue.photos.map((p) => ({ id: p.id, uri: photoUri(p.url) })) : []);
  const [gone, setGone] = useState<string[]>([]);
  /** What the server refused, until the next try. Our own checks show after the first try and clear as they are fixed. */
  const [refused, setRefused] = useState<FormErrors>({});
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  /** The new venue reached the server; only photos are left if a later step fails. */
  const [sentId, setSentId] = useState<string | null>(null);

  const set = (p: Partial<VenueDetails>) => setV((x) => ({ ...x, ...p }));
  const number = (t: string) => {
    const digits = t.replace(/\D/g, '').slice(0, 6);
    return digits ? Number(digits) : null;
  };

  const addPhotos = async () => {
    try {
      const picked = await pickVenuePhotos(MAX_PHOTOS - photos.length);
      setPhotos((x) => [...x, ...picked.map((uri) => ({ uri }))].slice(0, MAX_PHOTOS));
    } catch {
      toast.show('Couldn’t open your photos. Check the app’s photo permission.');
    }
  };
  const dropPhoto = (p: Photo) => {
    if (p.id) setGone((x) => [...x, p.id!]);
    setPhotos((x) => x.filter((y) => y !== p));
  };

  const findErrors = () => {
    const e: FormErrors = venueErrors(v, photos.length);
    if (venue) {
      // Older venues have gaps: only what the admin changed has to be right.
      const changed = changedDetails(before, v);
      for (const k of Object.keys(e) as (keyof VenueErrors)[]) {
        const hours = (k === 'closesAt' || k === 'eveningFrom') && ['opensAt', 'closesAt', 'eveningFrom', 'eveningPrice'].some((x) => x in changed);
        if (!(k in changed) && !hours && !(k === 'location' && 'lat' in changed)) delete e[k];
      }
    } else if (!runsIt) e.runsIt = 'Choose who runs it.';
    return e;
  };
  const errors: FormErrors = tried ? { ...refused, ...findErrors() } : refused;

  const save = async () => {
    setTried(true);
    setRefused({});
    if (Object.keys(findErrors()).length) {
      toast.show('Please fix the details marked in red.');
      return;
    }
    setBusy(true);
    let id = venue?.id ?? sentId;
    try {
      if (venue) {
        const changed = { ...changedDetails(before, v), ...(verified !== venue.verified && { verified }), ...(featured !== venue.featured && { featured }) };
        if (Object.keys(changed).length) await editVenue(venue.id, changed);
        for (const p of gone) {
          await removeVenuePhoto(p);
          setGone((x) => x.filter((y) => y !== p));
        }
      } else if (!id) {
        id = (await sendVenue({ ...v, runsIt: runsIt === 'me' })).id;
        setSentId(id);
      }
      for (const p of photos.filter((x) => !x.id)) {
        await addVenuePhoto(id!, p.uri);
        setPhotos((x) => x.map((y) => (y === p ? { ...y, id: 'sent' } : y)));
      }
      toast.show(venue ? 'Saved' : 'Sent. We’ll tell you when it’s listed.');
      goBack();
    } catch (e) {
      if (e instanceof ApiError && e.fields) setRefused({ ...e.fields, location: e.fields.lat ?? e.fields.lng, photos: e.fields.photo });
      toast.show(id && !venue ? `The venue was sent, but a photo wasn’t. ${venueErrorText(e)}` : venueErrorText(e));
    } finally {
      setBusy(false);
    }
  };

  const sports = sportNames(v.sports);
  // Once the venue is sent, its details can't change here; only the photos are still to go.
  const locked = !!sentId;
  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar style="light" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <View style={[styles.hero, { paddingTop: insets.top + 12 }]}>
          <RoundButton dark icon="chevron-back" label="Back" onPress={goBack} />
          <Title size={34} color={vn.white} style={styles.heroTitle}>
            {venue ? 'Edit venue' : 'Send a new venue'}
          </Title>
          <T size={15} w={500} color={vn.mutedOnNavy}>
            {venue ? 'Players see changes straight away.' : 'We check it before players see it.'}
          </T>
          <View style={styles.court}>
            <Court sport={v.sports.length ? mainSport(v.sports) : 'football'} width={280} color={vn.lime} stroke={0.7} />
          </View>
          <T size={24} lh={28} w={800} numberOfLines={2}>
            {v.name.trim() || 'Your venue'}
          </T>
          <T size={14.5} w={600} color={vn.mutedOnNavy}>
            {[sports.join(', '), v.setting === 'indoor' ? 'Indoor' : v.setting === 'outdoor' ? 'Outdoor' : ''].filter(Boolean).join(' · ') || 'Fill in the details below'}
          </T>
        </View>

        <View style={[styles.body, locked && styles.locked]} pointerEvents={locked ? 'none' : 'auto'}>
          {venue ? (
            <View>
              <Title style={styles.gap}>Shown to players</Title>
              <SwitchRow label="Verified" hint="You checked who runs this venue" value={verified} onChange={setVerified} />
              <SwitchRow label="Featured" hint="Can be shown at the top of Explore Venues" value={featured} onChange={setFeatured} />
              <SwitchRow label="Hide the exact address" hint="Players see only the area and a rough place" value={v.hideAddress} onChange={(hideAddress) => set({ hideAddress })} />
            </View>
          ) : null}

          <View style={styles.block}>
            <Title>Where is it</Title>
            <LineInput label="Venue name" value={v.name} onChange={(name) => set({ name })} placeholder="Town Hall Ground" maxLength={120} error={errors.name} />
            <LineInput label="Street address" value={v.address} onChange={(address) => set({ address })} placeholder="Building, street" maxLength={200} error={errors.address} />
            <View style={styles.two}>
              <LineInput style={styles.flex} label="Area" value={v.area} onChange={(area) => set({ area })} placeholder="Kakkanad" maxLength={80} error={errors.area} />
              <LineInput style={styles.flex} label="Town or city" value={v.city} onChange={(city) => set({ city })} placeholder="Kochi" maxLength={80} error={errors.city} />
            </View>
            <PlaceInput lat={v.lat} lng={v.lng} onChange={set} error={errors.location} />
          </View>

          <View style={styles.block}>
            <Title>Sports played here</Title>
            <SportTiles value={v.sports} onChange={(x) => set({ sports: x })} />
            <Note error={errors.sports} />
          </View>

          <View style={styles.block}>
            <Title>Indoor or outdoor</Title>
            <UnderTabs
              value={v.setting}
              options={[
                { v: 'indoor', label: 'Indoor' },
                { v: 'outdoor', label: 'Outdoor' },
              ]}
              onChange={(setting) => set({ setting })}
            />
            <Note error={errors.setting} />
          </View>

          <View style={styles.block}>
            <Title>Price and size</Title>
            <View style={styles.two}>
              <LineInput
                style={styles.flex}
                label="From ₹ per hour"
                value={v.pricePerHour === null ? '' : String(v.pricePerHour)}
                onChange={(t) => set({ pricePerHour: number(t) })}
                placeholder="If you know"
                keyboardType="number-pad"
                error={errors.pricePerHour}
              />
              <LineInput
                style={styles.flex}
                label="Players, up to"
                value={v.maxPlayers === null ? '' : String(v.maxPlayers)}
                onChange={(t) => set({ maxPlayers: number(t) })}
                placeholder="If you know"
                keyboardType="number-pad"
                error={errors.maxPlayers}
              />
            </View>
          </View>

          {venue ? (
            <View style={styles.block}>
              <Title>Evening and full day</Title>
              <View style={styles.two}>
                <LineInput style={styles.flex} label="Evening ₹ per hour" value={v.eveningPrice === null ? '' : String(v.eveningPrice)} onChange={(t) => set({ eveningPrice: number(t) })} placeholder="Same price" keyboardType="number-pad" error={errors.eveningPrice} />
                <LineInput style={styles.flex} label="Full day ₹" value={v.fullDayPrice === null ? '' : String(v.fullDayPrice)} onChange={(t) => set({ fullDayPrice: number(t) })} placeholder="Not offered" keyboardType="number-pad" error={errors.fullDayPrice} />
              </View>
              <View>
                <HourRow label="Opens" value={v.opensAt} start={6} min={0} max={23} onChange={(opensAt) => set({ opensAt })} />
                <HourRow label="Evening starts" value={v.eveningFrom} start={17} min={1} max={23} onChange={(eveningFrom) => set({ eveningFrom })} error={errors.eveningFrom} />
                <HourRow label="Closes" value={v.closesAt} start={22} min={1} max={24} onChange={(closesAt) => set({ closesAt })} error={errors.closesAt} />
              </View>
              <DayRows value={v.openDays} hours={v.opensAt !== null && v.closesAt !== null ? `${hourLabel(v.opensAt)} to ${hourLabel(v.closesAt)}` : 'Open'} off={v.openDays.length ? 'Closed' : 'Not set'} onChange={(openDays) => set({ openDays })} />
            </View>
          ) : null}

          <View style={styles.block}>
            <Title>About it</Title>
            <LineInput label="A few words for players" value={v.description} onChange={(description) => set({ description })} placeholder="What it’s like to play here" multiline maxLength={600} error={errors.description} />
            {venue ? (
              <>
                <LineInput label="Playing surface" value={v.surface} onChange={(surface) => set({ surface })} placeholder="Natural turf" maxLength={60} error={errors.surface} />
                <View style={styles.two}>
                  <LineInput style={styles.flex} label="Length, metres" value={v.lengthM === null ? '' : String(v.lengthM)} onChange={(t) => set({ lengthM: number(t) })} placeholder="If you know" keyboardType="number-pad" error={errors.lengthM} />
                  <LineInput style={styles.flex} label="Width, metres" value={v.widthM === null ? '' : String(v.widthM)} onChange={(t) => set({ widthM: number(t) })} placeholder="If you know" keyboardType="number-pad" error={errors.widthM} />
                </View>
                <View style={styles.two}>
                  <LineInput style={styles.flex} label="Boundary, metres" value={v.boundaryM === null ? '' : String(v.boundaryM)} onChange={(t) => set({ boundaryM: number(t) })} placeholder="Cricket only" keyboardType="number-pad" error={errors.boundaryM} />
                  <LineInput style={styles.flex} label="Seats for spectators" value={v.seating === null ? '' : String(v.seating)} onChange={(t) => set({ seating: number(t) })} placeholder="If you know" keyboardType="number-pad" error={errors.seating} />
                </View>
              </>
            ) : null}
          </View>

          <View style={styles.block}>
            <Title>Facilities</Title>
            <FacilityList value={v.facilities} onChange={(facilities) => set({ facilities })} />
          </View>

          <View style={styles.block}>
            <Title>Who runs it</Title>
            {venue ? null : (
              <>
                <UnderTabs
                  value={runsIt}
                  options={[
                    { v: 'me', label: 'I do' },
                    { v: 'other', label: 'Someone else' },
                  ]}
                  onChange={setRunsIt}
                />
                <Note error={errors.runsIt} />
              </>
            )}
            <LineInput
              label="Venue phone"
              value={v.contactPhone}
              onChange={(t) => set({ contactPhone: cleanPhone(t) })}
              placeholder="Phone number"
              keyboardType="phone-pad"
              maxLength={16}
              error={errors.contactPhone}
              hint="Only Mera Maidaan sees this number."
            />
            {venue ? (
              <LineInput
                label="Phone for players"
                value={v.publicPhone}
                onChange={(t) => set({ publicPhone: cleanPhone(t) })}
                placeholder="Leave empty for none"
                keyboardType="phone-pad"
                maxLength={16}
                error={errors.publicPhone}
                hint="Shown to everyone on the venue’s page. Add it only if the venue agrees."
              />
            ) : null}
          </View>
        </View>

        <View style={[styles.body, styles.photosBlock]}>
          <Title>Photos</Title>
          <View style={styles.photos}>
            {photos.map((p) => (
              <View key={p.uri} style={styles.photo}>
                <Image source={{ uri: p.uri }} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityLabel="Venue photo" />
                {p.id === 'sent' ? null : (
                  <Pressable onPress={() => dropPhoto(p)} disabled={busy} accessibilityRole="button" accessibilityLabel="Remove this photo" hitSlop={8} style={styles.drop}>
                    <Ionicons name="close" size={17} color={vn.white} />
                  </Pressable>
                )}
              </View>
            ))}
            {photos.length < MAX_PHOTOS ? (
              <PressableScale onPress={addPhotos} disabled={busy} accessibilityRole="button" accessibilityLabel="Add photos" style={[styles.addPhoto, photos.length ? styles.photo : styles.addWide]}>
                <Ionicons name={photos.length ? 'add' : 'camera-outline'} size={26} color={vn.navy} />
                {photos.length ? null : (
                  <>
                    <T size={16} w={800} color={vn.navy}>
                      Add photos
                    </T>
                    <T size={14} w={500} color={vn.muted} align="center">
                      At least one of the playing area
                    </T>
                  </>
                )}
              </PressableScale>
            ) : null}
          </View>
          <Note error={errors.photos} />
        </View>
      </ScrollView>
      <View style={[styles.foot, { paddingBottom: insets.bottom + 14 }]}>
        <BigButton label={busy ? (venue ? 'Saving…' : 'Sending…') : venue ? 'Save changes' : locked ? 'Send the photos again' : 'Send for review'} busy={busy} onPress={save} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: vn.white },
  wait: { paddingHorizontal: PAD, gap: 24 },
  flex: { flex: 1, minWidth: 0 },
  scroll: { paddingBottom: 36 },
  hero: { backgroundColor: vn.navy, paddingHorizontal: PAD, paddingBottom: 26 },
  heroTitle: { marginTop: 16, marginBottom: 2 },
  court: { alignItems: 'center', marginVertical: 26 },
  body: { paddingHorizontal: PAD, paddingTop: 30, gap: 36 },
  locked: { opacity: 0.45 },
  block: { gap: 18 },
  gap: { marginBottom: 12 },
  two: { flexDirection: 'row', gap: 16 },
  photosBlock: { gap: 14, paddingTop: 36 },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  photo: { width: '31%', aspectRatio: 0.82, borderRadius: 12, overflow: 'hidden', backgroundColor: vn.grey },
  drop: { position: 'absolute', top: 6, right: 6, width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(11,22,51,0.8)', alignItems: 'center', justifyContent: 'center' },
  addPhoto: { borderWidth: 2, borderStyle: 'dashed', borderColor: '#7F8CAB', backgroundColor: vn.white, alignItems: 'center', justifyContent: 'center', gap: 4 },
  addWide: { width: '100%', minHeight: 132, borderRadius: 16 },
  foot: { paddingHorizontal: PAD, paddingTop: 14, borderTopWidth: 1, borderTopColor: vn.line, backgroundColor: vn.white },
});
