import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PHOTO_POSITION, venuePhoto } from '@/components/live/LiveMatchCard';
import { PressableScale } from '@/components/ui/Pressable';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import { AREAS } from '@/screens/join/HelloHeader';
import { useAsync } from '@/data/useAsync';
import { AreaSheet } from '@/screens/join/parts';
import { T } from '@/screens/onboarding/kit';
import { listVenues, myListings, venueErrorText } from '@/services/venues';
import { useJoin } from '@/state/join';
import { useLoginGate } from '@/state/loginGate';
import { useSession } from '@/state/session';
import { fontFamily } from '@/theme';
import { mainSport, sportNames, VENUE_SPORTS } from '@/venues/config';
import { filterCount, kmLabel, matchVenues, NO_FILTERS, recentVenues, rupees } from '@/venues/rules';
import { listingStatus } from '@/venues/listing';
import type { Listing, Venue } from '@/venues/types';
import { FiltersPage } from './FiltersPage';
import { BigButton, GreyButton, PAD, PhotoFade, photoOf, RoundButton, SportButton, Tick, Title, vn } from './kit';

const PHOTO_H = 400;
const FIRST = 10;

/** /venues: grounds and courts near the player, with search and filters. */
export function ExploreScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const dockSpace = useTabBarSpace();
  const { requireAuth } = useLoginGate();
  const j = useJoin();
  const { lat, lng } = j.centre;
  const list = useAsync(() => listVenues({ lat, lng }), [lat, lng]);
  const [f, setF] = useState(NO_FILTERS);
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  const { hydrated, isGuest } = useSession();
  const [mine, setMine] = useState<Listing[]>([]);
  // Again after coming back: a listing may have been sent or answered. Without an answer the page just shows no "Your grounds".
  useFocusEffect(
    useCallback(() => {
      if (!hydrated) return;
      if (isGuest) setMine([]);
      else myListings().then(setMine, () => {});
    }, [hydrated, isGuest]),
  );
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [areaOpen, setAreaOpen] = useState(false);
  const { ensureLocation } = j;
  useEffect(ensureLocation, [ensureLocation]);

  const venues = list.status === 'success' ? list.data : [];
  const place = j.gps ? 'Near you' : j.placeLabel;
  const shown = matchVenues(venues, f, q);
  const filters = filterCount(f);
  const plain = !filters && !q.trim() && !f.sports.length;
  const bySport = matchVenues(venues, { ...NO_FILTERS, sports: f.sports });
  const star = bySport.find((v) => v.featured) ?? bySport[0];
  const recent = plain && venues.length > 3 ? recentVenues(venues) : [];
  const hero = star ? photoOf(star) : venuePhoto(mainSport(f.sports));

  const open = (v: Venue) => router.push({ pathname: '/venues/[id]', params: { id: v.id } });
  const clear = () => {
    setF(NO_FILTERS);
    setQ('');
  };
  const listGround = () => requireAuth('account', () => router.push('/venues/list'));
  const addVenue = () => requireAuth('account', () => router.push('/venues/new'));

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ paddingBottom: dockSpace + 24 }} keyboardShouldPersistTaps="handled">
        <View style={[styles.hero, { paddingTop: insets.top + 12 }]}>
          <Image source={hero} style={styles.heroPhoto} contentFit="cover" contentPosition={PHOTO_POSITION} transition={200} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
          <PhotoFade width={width} height={PHOTO_H + 1} />
          <View style={styles.heroTop}>
            <RoundButton dark icon="chevron-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))} />
            <PressableScale onPress={() => setAreaOpen(true)} accessibilityRole="button" accessibilityLabel={`Location: ${place}. Change`} style={styles.place}>
              <Ionicons name="location-outline" size={17} color={vn.white} />
              <T size={14.5} w={700} numberOfLines={1} style={styles.shrink}>
                {place}
              </T>
              <Ionicons name="chevron-down" size={15} color={vn.white} />
            </PressableScale>
          </View>
          <Title size={46} color={vn.white} style={styles.heroTitle}>
            {'Explore\nVenues'}
          </Title>
          {star ? (
            <PressableScale onPress={() => open(star)} accessibilityRole="button" accessibilityLabel={`${star.name}. View details`} style={styles.star}>
              <View style={styles.flex}>
                <View style={styles.starTop}>
                  {star.verified ? <Tick size={20} /> : null}
                  <T size={14} w={700}>
                    {[star.featured ? 'Featured' : 'Closest to you', star.distanceKm !== null && `${kmLabel(star.distanceKm)} away`].filter(Boolean).join(', ')}
                  </T>
                </View>
                <T size={27} lh={31} w={800} numberOfLines={2}>
                  {star.name}
                </T>
                {star.pricePerHour !== null ? (
                  <T size={14.5} w={600} style={styles.starPrice}>
                    From {rupees(star.pricePerHour)} / hour
                  </T>
                ) : null}
              </View>
              <View style={styles.go}>
                <Ionicons name="chevron-forward" size={24} color={vn.navy} />
              </View>
            </PressableScale>
          ) : null}
        </View>

        <View style={styles.search}>
          <Ionicons name="search" size={21} color={vn.muted} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Search name or place"
            placeholderTextColor={vn.muted}
            accessibilityLabel="Search venues"
            returnKeyType="search"
            autoCorrect={false}
            maxFontSizeMultiplier={1.3}
            style={styles.searchInput}
          />
          {q ? (
            <Pressable onPress={() => setQ('')} accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={10}>
              <Ionicons name="close-circle" size={20} color={vn.muted} />
            </Pressable>
          ) : null}
          <PressableScale
            onPress={() => setFiltersOpen(true)}
            disabled={list.status !== 'success'}
            accessibilityRole="button"
            accessibilityLabel={filters ? `Filters, ${filters} on` : 'Filters'}
            style={[styles.filterBtn, !!filters && { backgroundColor: vn.navy }]}
          >
            <Ionicons name="options-outline" size={23} color={filters ? vn.lime : vn.navy} />
            {filters ? (
              <View style={styles.badge}>
                <T size={11} w={800} color={vn.navy}>
                  {filters}
                </T>
              </View>
            ) : null}
          </PressableScale>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sports} accessibilityRole="radiogroup">
          <SportButton radio sport="all" label="All" on={!f.sports.length} onPress={() => setF({ ...f, sports: [] })} />
          {VENUE_SPORTS.map((s) => (
            <SportButton radio key={s.id} sport={s.id} label={s.label} on={f.sports.includes(s.id)} onPress={() => setF({ ...f, sports: [s.id] })} />
          ))}
        </ScrollView>

        <View style={styles.body}>
          {list.status === 'loading' ? (
            <ActivityIndicator color={vn.navy} style={styles.state} accessibilityLabel="Loading venues" />
          ) : list.status === 'error' ? (
            <View style={styles.state}>
              <T size={16} lh={22} w={600} color={vn.navy} align="center">
                {venueErrorText(list.error)}
              </T>
              <GreyButton label="Try again" onPress={list.reload} />
            </View>
          ) : !shown.length ? (
            <View style={styles.state}>
              <Title>{venues.length ? 'No venues match' : 'No venues yet'}</Title>
              <T size={15} w={500} color={vn.muted} align="center">
                {venues.length ? 'Try another sport, or clear your search.' : 'Know a good ground? Send it to us.'}
              </T>
              {venues.length ? <BigButton label={filters ? 'Clear search and filters' : 'Clear search'} onPress={clear} /> : null}
            </View>
          ) : (
            <>
              <Title>{plain ? 'Nearby' : `${shown.length} ${shown.length === 1 ? 'venue' : 'venues'}`}</Title>
              {(all ? shown : shown.slice(0, FIRST)).map((v) => (
                <VenueRow key={v.id} v={v} onPress={() => open(v)} />
              ))}
              {!all && shown.length > FIRST ? <GreyButton label={`Show all ${shown.length}`} onPress={() => setAll(true)} style={styles.more} /> : null}
              {recent.length ? (
                <>
                  <Title style={styles.second}>Recently added</Title>
                  {recent.map((v) => (
                    <VenueRow key={v.id} v={v} onPress={() => open(v)} />
                  ))}
                </>
              ) : null}
            </>
          )}
          {mine.length ? (
            <View style={styles.second}>
              <Title>Your grounds</Title>
              {mine.map((v) => (
                <Pressable key={v.id} onPress={() => router.push({ pathname: '/venues/mine/[id]', params: { id: v.id } })} accessibilityRole="button" style={styles.mine}>
                  <View style={styles.flex}>
                    <T size={17} lh={22} w={800} color={vn.navy}>
                      {v.name}
                    </T>
                    <T size={14.5} lh={20} w={600} color={vn.muted}>
                      {listingStatus(v).tag}
                    </T>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={vn.navy} />
                </Pressable>
              ))}
            </View>
          ) : null}
          <PressableScale onPress={listGround} accessibilityRole="button" accessibilityLabel="Have a ground or turf? List it" style={styles.own}>
            <View style={styles.flex}>
              <Title size={21} color={vn.white}>
                Have a ground or turf?
              </Title>
              <T size={15} lh={21} w={500} color="#D5DCEC">
                List it so players can find it
              </T>
            </View>
            <View style={styles.ownBtn}>
              <T size={15.5} w={800} color={vn.navy}>
                List it
              </T>
            </View>
          </PressableScale>
          <Pressable onPress={addVenue} accessibilityRole="button" style={styles.add}>
            <View style={styles.flex}>
              <T size={16} w={800} color={vn.navy}>
                Can’t find your venue?
              </T>
              <T size={14.5} w={500} color={vn.muted}>
                Send it to us
              </T>
            </View>
            <Ionicons name="add" size={26} color={vn.navy} />
          </Pressable>
        </View>
      </ScrollView>
      <AppDock />
      <FiltersPage
        visible={filtersOpen}
        venues={venues}
        search={q}
        value={f}
        place={j.gps ? 'where you are' : j.placeLabel}
        onApply={(next) => {
          setF(next);
          setFiltersOpen(false);
        }}
        onClose={() => setFiltersOpen(false)}
      />
      <AreaSheet
        visible={areaOpen}
        areas={AREAS}
        value={j.area}
        usingGps={!!j.gps}
        onPick={(a) => {
          j.pickArea(a);
          setAreaOpen(false);
        }}
        onGps={() => {
          j.useMyLocation();
          setAreaOpen(false);
        }}
        onClose={() => setAreaOpen(false)}
      />
    </View>
  );
}

function VenueRow({ v, onPress }: { v: Venue; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityHint="View details" style={styles.row}>
      <Image source={photoOf(v)} style={styles.photo} contentFit="cover" contentPosition={PHOTO_POSITION} transition={150} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
      <View style={styles.flex}>
        <View style={styles.name}>
          <T size={18} lh={22} w={800} color={vn.navy} numberOfLines={2} style={styles.flex}>
            {v.name}
          </T>
          {v.verified ? <Tick /> : null}
        </View>
        <View style={styles.meta}>
          <T size={14} w={600} color={vn.muted} numberOfLines={1} style={styles.shrink}>
            {[v.area, kmLabel(v.distanceKm)].filter(Boolean).join(', ')}
          </T>
          {v.rating !== null ? <Ionicons name="star" size={13} color={vn.navy} accessibilityLabel="Rated" /> : null}
          <T size={14} w={800} color={vn.navy}>
            {v.rating !== null ? v.rating.toFixed(1) : 'New'}
          </T>
        </View>
        <T size={14} lh={19} w={500} color={vn.muted} numberOfLines={1} style={styles.sportsLine}>
          {sportNames(v.sports).join(', ')}
        </T>
        <T size={14} lh={19} w={500} color={vn.muted} numberOfLines={1}>
          {v.facilities.join(', ')}
        </T>
        <View style={styles.bottom}>
          {v.pricePerHour !== null ? (
            <T size={20} w={800} color={vn.navy}>
              {rupees(v.pricePerHour)}
              <T size={13} w={600} color={vn.muted}>
                {' '}
                / hour
              </T>
            </T>
          ) : (
            <T size={14} w={700} color={vn.navy}>
              Ask for price
            </T>
          )}
          <View style={styles.details}>
            <T size={13.5} w={800} color={vn.navy}>
              View Details
            </T>
            <Ionicons name="chevron-forward" size={15} color={vn.navy} />
          </View>
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: vn.white },
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  hero: { minHeight: 520, backgroundColor: vn.navy, paddingHorizontal: PAD, paddingBottom: 50 },
  heroPhoto: { position: 'absolute', top: 0, left: 0, right: 0, height: PHOTO_H },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  place: { minHeight: 46, borderRadius: 23, backgroundColor: vn.onPhoto, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 16, flexShrink: 1 },
  heroTitle: { marginTop: 18 },
  star: { marginTop: 'auto', paddingTop: 60, flexDirection: 'row', alignItems: 'flex-end', gap: 14 },
  starTop: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  starPrice: { marginTop: 5 },
  go: { width: 60, height: 60, borderRadius: 30, backgroundColor: vn.lime, alignItems: 'center', justifyContent: 'center' },
  search: { marginTop: -28, marginHorizontal: PAD, minHeight: 58, borderRadius: 16, backgroundColor: vn.white, boxShadow: '0 8px 24px rgba(11,22,51,0.16)', flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 16, paddingRight: 6 },
  searchInput: { flex: 1, minWidth: 0, height: 56, color: vn.navy, fontFamily: fontFamily.bodySemiBold, fontSize: 16 },
  filterBtn: { width: 46, height: 46, borderRadius: 12, backgroundColor: vn.grey, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -5, right: -3, minWidth: 19, height: 19, borderRadius: 10, backgroundColor: vn.lime, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  sports: { paddingHorizontal: PAD, paddingTop: 24, paddingBottom: 4, gap: 22 },
  body: { paddingHorizontal: PAD, paddingTop: 26 },
  state: { paddingVertical: 36, gap: 14, alignItems: 'stretch' },
  row: { flexDirection: 'row', gap: 16, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: vn.line },
  photo: { width: 118, height: 152, borderRadius: 14, backgroundColor: vn.navy },
  name: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  sportsLine: { marginTop: 4 },
  bottom: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 6 },
  details: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingBottom: 3 },
  more: { marginTop: 16 },
  second: { marginTop: 34 },
  add: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  mine: { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: vn.line },
  own: { marginTop: 28, minHeight: 92, borderRadius: 16, backgroundColor: vn.navy, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 18, paddingVertical: 14 },
  ownBtn: { minHeight: 44, borderRadius: 12, backgroundColor: vn.lime, justifyContent: 'center', paddingHorizontal: 18 },
});
