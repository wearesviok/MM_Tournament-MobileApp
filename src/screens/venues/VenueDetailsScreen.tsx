import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Ellipse, Path, Rect } from 'react-native-svg';
import { isApiError } from '@/api/errors';
import { PHOTO_POSITION, venuePhoto } from '@/components/live/LiveMatchCard';
import { TileMap } from '@/components/map/TileMap';
import { PressableScale } from '@/components/ui/Pressable';
import type { CoreSport } from '@/data/types';
import { useAsync } from '@/data/useAsync';
import { T } from '@/screens/onboarding/kit';
import { getVenue, photoUri, venueErrorText } from '@/services/venues';
import { useJoin } from '@/state/join';
import { useToast } from '@/state/toast';
import { COURT_SIZE, mainSport, sportNames, VENUE_FACILITIES, VENUE_SPORTS } from '@/venues/config';
import { daysLabel, hourLabel, kmLabel, priceBlocks, rupees } from '@/venues/rules';
import type { VenuePage } from '@/venues/types';
import { BigButton, Court, GreyButton, PAD, PhotoFade, RoundButton, Tick, Title, vn } from './kit';

const PHOTO_H = 400;
const goBack = () => (router.canGoBack() ? router.back() : router.replace('/venues'));

/** /venues/[id]: everything the venue has told us. Parts it hasn't filled in are left out, never guessed. */
export function VenueDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { centre } = useJoin();
  const { lat, lng } = centre;
  const page = useAsync(() => getVenue(id, { lat, lng }), [id, lat, lng]);
  if (page.status === 'success') return <Page v={page.data} />;
  const gone = page.status === 'error' && isApiError(page.error) && page.error.status === 404;
  return (
    <View style={[styles.root, styles.wait, { paddingTop: insets.top + 12 }]}>
      <StatusBar style="dark" />
      <RoundButton icon="chevron-back" label="Back" onPress={goBack} />
      {page.status === 'loading' ? (
        <ActivityIndicator color={vn.navy} accessibilityLabel="Loading the venue" />
      ) : (
        <>
          <T size={17} lh={24} w={700} color={vn.navy}>
            {gone ? 'This venue isn’t listed any more.' : venueErrorText(page.error)}
          </T>
          {gone ? <GreyButton label="See other venues" onPress={() => router.replace('/venues')} /> : <GreyButton label="Try again" onPress={page.reload} />}
        </>
      )}
    </View>
  );
}

function Page({ v }: { v: VenuePage }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const toast = useToast();
  const place = [v.area, v.city].filter(Boolean).join(', ');
  const hidden = v.addressHidden;
  // Older addresses already end with the area and city.
  const address = v.address.includes(v.area) ? v.address : [v.address, place].filter(Boolean).join(', ');
  const blocks = priceBlocks(v);
  const facilities = VENUE_FACILITIES.filter((f) => v.facilities.includes(f.id));
  const mapW = width - PAD * 2;

  const directions = () => {
    const web = `https://www.google.com/maps/dir/?api=1&destination=${v.lat},${v.lng}`;
    Linking.openURL(Platform.OS === 'ios' ? `maps://?daddr=${v.lat},${v.lng}&q=${encodeURIComponent(v.name)}` : web)
      .catch(() => Linking.openURL(web))
      .catch(() => toast.show('Couldn’t open a map on this phone.'));
  };
  const call = () => Linking.openURL(`tel:${v.publicPhone}`).catch(() => toast.show(`Call ${v.publicPhone}`));

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Hero v={v} width={width} top={insets.top + 12} />

        <View style={styles.intro}>
          <View style={styles.figures}>
            <Figure big={v.pricePerHour === null ? 'Ask' : rupees(v.pricePerHour)} small={v.pricePerHour === null ? 'for the price' : 'per hour, from'} />
            <Figure big={v.rating === null ? 'New' : v.rating.toFixed(1)} small={v.rating === null ? 'not rated yet' : 'rating, out of 5'} />
            {v.distanceKm === null ? null : <Figure big={kmLabel(v.distanceKm)} small={place} />}
          </View>
          {v.description ? (
            <T size={17} lh={24} w={500} color={vn.navy}>
              {v.description}
            </T>
          ) : null}
        </View>

        <Ground v={v} width={mapW} />

        <View style={styles.body}>
          {facilities.length ? (
            <View>
              <Title>Facilities</Title>
              <View style={styles.facilities}>
                {facilities.map((f) => (
                  <View key={f.id} style={styles.facility}>
                    <Ionicons name={f.icon} size={29} color={vn.navy} />
                    <T size={15} lh={19} w={600} color={vn.navy}>
                      {f.id}
                    </T>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {blocks || v.fullDayPrice !== null ? (
            <View>
              <Title style={styles.gap}>Price through the day</Title>
              {blocks ? <PriceBar blocks={blocks} /> : null}
              {v.fullDayPrice !== null ? <Fact a="Full day for tournaments" b={rupees(v.fullDayPrice)} /> : null}
              {v.opensAt !== null && v.closesAt !== null ? <Fact a="Open" b={[daysLabel(v.openDays), `${hourLabel(v.opensAt)} to ${hourLabel(v.closesAt)}`].filter(Boolean).join(', ')} /> : null}
            </View>
          ) : null}

          <View>
            <Title style={styles.gap}>Find it</Title>
            <PressableScale onPress={directions} disabled={hidden} accessibilityRole={hidden ? 'image' : 'button'} accessibilityLabel={hidden ? `Map of the area around ${v.name}` : `Map. Directions to ${v.name}`} style={styles.map}>
              <TileMap center={{ lat: v.lat, lng: v.lng }} zoom={hidden ? 13 : 15} width={mapW} height={170} />
              {hidden ? (
                <View pointerEvents="none" style={styles.about} />
              ) : (
                <View pointerEvents="none" style={styles.pin}>
                  <Ionicons name="location" size={42} color={vn.navy} />
                </View>
              )}
            </PressableScale>
            {hidden ? (
              <T size={15} lh={21} w={500} color={vn.muted} style={styles.address}>
                Somewhere in this area. The owner keeps the exact address private.
              </T>
            ) : null}
            {address ? (
              <T size={16} lh={22} w={600} color={vn.navy} style={styles.address}>
                {address}
              </T>
            ) : null}
            {/* Without a number, directions are the big button below. */}
            {v.publicPhone && !hidden ? (
              <View style={styles.two}>
                <PressableScale onPress={directions} accessibilityRole="button" style={styles.directions}>
                  <Ionicons name="navigate-outline" size={20} color={vn.lime} />
                  <T size={15.5} w={800} color={vn.lime}>
                    Directions
                  </T>
                </PressableScale>
                <GreyButton style={styles.flex} icon="call-outline" label="Call" onPress={call} />
              </View>
            ) : null}
          </View>
        </View>
      </ScrollView>
      {/* TODO(venues): step 3 makes this "Check availability". Until times come from the server, players ask the venue. */}
      <View style={[styles.foot, { paddingBottom: insets.bottom + 14 }]}>
        {v.publicPhone ? (
          <BigButton label="Call to ask for a time" onPress={call} />
        ) : hidden ? (
          <T size={15} lh={21} w={600} color={vn.navy} align="center">
            The owner hasn’t shared a number or address yet.
          </T>
        ) : (
          <BigButton label="Get directions" onPress={directions} />
        )}
      </View>
    </View>
  );
}

function Hero({ v, width, top }: { v: VenuePage; width: number; top: number }) {
  const [i, setI] = useState(0);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const n = v.photos.length;
  return (
    <View style={[styles.hero, { paddingTop: top }]}>
      {n ? (
        <ScrollView
          ref={scroll}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={32}
          onScroll={(e) => setI(Math.max(0, Math.min(n - 1, Math.round(e.nativeEvent.contentOffset.x / width))))}
          style={styles.heroPhotos}
        >
          {v.photos.map((p, k) => (
            <Image key={p.id} source={{ uri: photoUri(p.url) }} style={{ width, height: PHOTO_H }} contentFit="cover" transition={200} accessibilityLabel={`Photo ${k + 1} of ${v.name}`} />
          ))}
        </ScrollView>
      ) : (
        <Image source={venuePhoto(mainSport(v.sports))} style={styles.heroPhotos} contentFit="cover" contentPosition={PHOTO_POSITION} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
      )}
      <PhotoFade width={width} height={PHOTO_H + 1} />
      <View style={styles.heroTop} pointerEvents="box-none">
        <RoundButton dark icon="chevron-back" label="Back" onPress={goBack} />
        {n > 1 ? (
          <T size={15} w={700}>
            Photo {i + 1} of {n}
          </T>
        ) : null}
      </View>
      <View style={styles.heroText} pointerEvents="box-none">
        {v.verified ? (
          <View style={styles.verified} pointerEvents="none">
            <Tick />
            <T size={15} w={700}>
              Verified by Mera Maidaan
            </T>
          </View>
        ) : null}
        <View pointerEvents="none">
          <Title size={42} color={vn.white}>
            {v.name}
          </Title>
        </View>
        {n > 1 ? (
          <View style={styles.bars}>
            {v.photos.map((p, k) => (
              <Pressable key={p.id} onPress={() => scroll.current?.scrollTo({ x: k * width, animated: true })} accessibilityRole="button" accessibilityLabel={`Photo ${k + 1}`} style={styles.barTouch}>
                <View style={[styles.bar, k === i && { backgroundColor: vn.lime }]} />
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** The playing area from above. Sizes only where the venue told us, or where the sport's rules fix them. */
function Ground({ v, width }: { v: VenuePage; width: number }) {
  const sports = VENUE_SPORTS.filter((s) => v.sports.includes(s.id));
  const [sport, setSport] = useState<CoreSport>(mainSport(v.sports));
  const facts: [string, string][] = [
    [sports.length === 1 ? 'Sport' : 'Sports', sportNames(v.sports).join(', ')],
    ['Size', v.lengthM && v.widthM ? `${v.lengthM} m × ${v.widthM} m` : ''],
    ['Playing surface', [v.surface, v.setting && (v.surface ? v.setting : v.setting === 'indoor' ? 'Indoor' : 'Outdoor')].filter(Boolean).join(', ')],
    ['Players', v.maxPlayers === null ? '' : `Up to ${v.maxPlayers}`],
    ['Seating', v.seating ? `${v.seating.toLocaleString('en-IN')} people` : ''],
  ];
  const size = COURT_SIZE[sport];
  return (
    <View style={styles.ground}>
      <Title color={vn.white}>The ground</Title>
      {sports.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pickRow} contentContainerStyle={styles.pick} accessibilityRole="tablist">
          {sports.map((s) => (
            <Pressable key={s.id} onPress={() => setSport(s.id)} accessibilityRole="tab" accessibilityState={{ selected: s.id === sport }} style={[styles.pickTab, s.id === sport && { borderBottomColor: vn.lime }]}>
              <T size={15.5} w={800} color={s.id === sport ? vn.white : vn.mutedOnNavy}>
                {s.label}
              </T>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      <View style={styles.plan}>
        {sport === 'cricket' ? (
          <CricketPlan width={width} boundary={v.boundaryM} />
        ) : (
          <>
            <Court sport={sport} width={Math.min(width, 320)} color={vn.lime} stroke={0.6} />
            {size ? (
              <T size={15} w={700} align="center">
                Standard court, {size}
              </T>
            ) : null}
          </>
        )}
      </View>
      {facts.map(([a, b]) => (b ? <Fact key={a} dark a={a} b={b} /> : null))}
    </View>
  );
}

function CricketPlan({ width, boundary }: { width: number; boundary: number | null }) {
  const k = width / 350;
  return (
    <View accessible accessibilityLabel={`Cricket ground plan. Pitch 20.12 by 3.05 metres.${boundary ? ` Boundary ${boundary} metres.` : ''}`} style={{ width, height: 262 * k }}>
      <Svg width={width} height={262 * k} viewBox="0 0 350 262">
        <Ellipse cx={175} cy={131} rx={170} ry={126} fill="#16285A" stroke={vn.lime} strokeWidth={3} />
        <Ellipse cx={175} cy={131} rx={80} ry={62} fill="none" stroke="#8D9CC6" strokeWidth={1.5} strokeDasharray="5 6" />
        <Rect x={141} y={120} width={68} height={22} fill="#E9D9A8" />
        <Path d="M148 117v28M202 117v28" stroke={vn.navy} strokeWidth={1.5} />
        {boundary ? <Path d="M215 131H343M337 126l7 5-7 5" stroke={vn.lime} strokeWidth={2} fill="none" /> : null}
      </Svg>
      <View style={[styles.planText, { left: 0, right: 0, top: 148 * k }]}>
        <T size={15} lh={18} w={800} maxFontSizeMultiplier={1}>
          20.12 m × 3.05 m
        </T>
        <T size={13} lh={17} w={600} maxFontSizeMultiplier={1}>
          pitch
        </T>
      </View>
      {boundary ? (
        <View style={[styles.planText, { left: 250 * k, width: 76 * k, top: 101 * k }]}>
          <T size={20} lh={24} w={800} maxFontSizeMultiplier={1}>
            {boundary} m
          </T>
          <T size={13} lh={17} w={600} maxFontSizeMultiplier={1} style={styles.under}>
            boundary
          </T>
        </View>
      ) : null}
    </View>
  );
}

function PriceBar({ blocks }: { blocks: NonNullable<ReturnType<typeof priceBlocks>> }) {
  return (
    <View style={styles.day}>
      {blocks.map((b, i) => (
        <View key={b.from} style={{ flexGrow: b.to - b.from, flexBasis: 100, flexShrink: 1 }}>
          <View style={[styles.block, b.evening && { backgroundColor: vn.navy }, i === 0 && styles.blockFirst, i === blocks.length - 1 && styles.blockLast]}>
            <T size={24} lh={30} w={800} color={b.evening ? vn.lime : vn.navy} numberOfLines={1} adjustsFontSizeToFit>
              {rupees(b.price)}
            </T>
            <T size={14} lh={18} w={600} color={b.evening ? vn.white : vn.muted}>
              {blocks.length === 1 ? 'per hour, all day' : b.evening ? 'per hour, evening' : 'per hour, day'}
            </T>
          </View>
          <View style={styles.hours}>
            <T size={14} w={700} color={vn.navy}>
              {hourLabel(b.from)}
            </T>
            {i === blocks.length - 1 ? (
              <T size={14} w={700} color={vn.navy}>
                {hourLabel(b.to)}
              </T>
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}

const Figure = ({ big, small }: { big: string; small: string }) => (
  <View style={styles.flex}>
    <T size={24} lh={29} w={800} color={vn.navy} numberOfLines={1} adjustsFontSizeToFit>
      {big}
    </T>
    <T size={13.5} lh={18} w={500} color={vn.muted}>
      {small}
    </T>
  </View>
);

const Fact = ({ a, b, dark }: { a: string; b: string; dark?: boolean }) => (
  <View style={[styles.fact, dark && { borderTopColor: 'rgba(255,255,255,0.16)' }]}>
    <T size={15} lh={20} w={500} color={dark ? '#C3CBE2' : vn.muted}>
      {a}
    </T>
    <T size={15} lh={20} w={700} color={dark ? vn.white : vn.navy} align="right" style={styles.flex}>
      {b}
    </T>
  </View>
);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: vn.white },
  flex: { flex: 1, minWidth: 0 },
  wait: { paddingHorizontal: PAD, gap: 24 },
  scroll: { paddingBottom: 36 },
  hero: { minHeight: 480, backgroundColor: vn.navy, justifyContent: 'space-between', gap: 90 },
  heroPhotos: { position: 'absolute', top: 0, left: 0, right: 0, height: PHOTO_H },
  heroTop: { paddingHorizontal: PAD, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroText: { paddingHorizontal: PAD, paddingBottom: 24, gap: 8 },
  verified: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  bars: { flexDirection: 'row', gap: 6 },
  barTouch: { flex: 1, height: 44, justifyContent: 'center' },
  bar: { height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.4)' },
  intro: { paddingHorizontal: PAD, paddingTop: 24, paddingBottom: 28, gap: 20 },
  figures: { flexDirection: 'row', gap: 10 },
  ground: { backgroundColor: vn.navy, paddingHorizontal: PAD, paddingTop: 30, paddingBottom: 20 },
  pickRow: { marginTop: 10, flexGrow: 0 },
  pick: { gap: 22 },
  pickTab: { minHeight: 44, justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: 'transparent' },
  plan: { alignItems: 'center', gap: 14, marginVertical: 20 },
  planText: { position: 'absolute', alignItems: 'center' },
  under: { marginTop: 10 },
  body: { paddingHorizontal: PAD, paddingTop: 32, gap: 36 },
  gap: { marginBottom: 16 },
  facilities: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 22, marginTop: 18 },
  facility: { width: '33.333%', gap: 7, paddingRight: 8 },
  day: { flexDirection: 'row', gap: 3, marginBottom: 10 },
  block: { minHeight: 92, borderRadius: 4, backgroundColor: vn.grey, padding: 14 },
  blockFirst: { borderTopLeftRadius: 14, borderBottomLeftRadius: 14 },
  blockLast: { borderTopRightRadius: 14, borderBottomRightRadius: 14 },
  hours: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 7 },
  fact: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: vn.line },
  map: { height: 170, borderRadius: 16, overflow: 'hidden', backgroundColor: vn.grey },
  // The pin's tip, not its middle, marks the place.
  pin: { position: 'absolute', left: 0, right: 0, top: 170 / 2 - 40, alignItems: 'center' },
  // About a kilometre either way at zoom 13.
  about: { position: 'absolute', left: '50%', top: 170 / 2 - 56, width: 112, height: 112, marginLeft: -56, borderRadius: 56, borderWidth: 2, borderColor: vn.navy, backgroundColor: 'rgba(11,22,51,0.14)' },
  address: { marginTop: 12 },
  two: { flexDirection: 'row', gap: 10, marginTop: 14 },
  directions: { flex: 1, minHeight: 52, borderRadius: 14, backgroundColor: vn.navy, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  foot: { paddingHorizontal: PAD, paddingTop: 14, borderTopWidth: 1, borderTopColor: vn.line, backgroundColor: vn.white },
});
