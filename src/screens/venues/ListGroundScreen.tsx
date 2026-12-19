import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState, type ReactNode } from 'react';
import { ActivityIndicator, BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isApiError } from '@/api/errors';
import { PHOTO_POSITION, venuePhoto } from '@/components/live/LiveMatchCard';
import { PressableScale } from '@/components/ui/Pressable';
import type { CoreSport } from '@/data/types';
import { useAsync } from '@/data/useAsync';
import { select } from '@/screens/join/parts';
import { T } from '@/screens/onboarding/kit';
import { addPaper, addVenuePhoto, myListing, photoUri, pickVenuePhotos, removeVenuePhoto, saveListing, submitListing, venueErrorText } from '@/services/venues';
import { useLoginGate } from '@/state/loginGate';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { fontFamily } from '@/theme';
import { mainSport, sportNames } from '@/venues/config';
import { CERTIFICATE, detailsOfListing, EMPTY_LISTING, HOLDS, ID_NAMES, listingBody, listingErrors, pageOf, SHOTS, SIZE_START, STEPS, type ListingErrors, type Shot } from '@/venues/listing';
import { cleanPhone, daysLabel, hourLabel, rupees } from '@/venues/rules';
import type { Holds, IdType, Listing, ListingDetails, Paper } from '@/venues/types';
import { BigButton, Court, DayRows, FacilityList, GreyButton, HourRow, LineInput, Note, PAD, PhotoFade, PickList, RoundButton, Slider, SportTiles, SwitchRow, Title, UnderTabs, vn } from './kit';
import { ListingCard } from './ListingCard';
import { PlaceInput } from './PlaceInput';

const HERO_H = 350;
const leave = () => (router.canGoBack() ? router.back() : router.replace('/venues'));
const KINDS: { v: ListingDetails['kind']; sport: CoreSport }[] = [
  { v: 'Ground', sport: 'cricket' },
  { v: 'Turf', sport: 'football' },
  { v: 'Court', sport: 'badminton' },
];

/** /venues/list: somebody lists their own ground, turf or court. With ?id= they finish or fix one. */
export function ListGroundScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  // Opened directly (a link, a reload): wait until the saved sign-in has loaded.
  const { hydrated } = useSession();
  if (!hydrated) return null;
  return id ? <Saved id={id} /> : <Wizard />;
}

function Saved({ id }: { id: string }) {
  const insets = useSafeAreaInsets();
  const saved = useAsync(() => myListing(id), [id]);
  if (saved.status === 'success' && (saved.data.status === 'draft' || saved.data.status === 'rejected')) return <Wizard saved={saved.data} />;
  return (
    <View style={[styles.root, styles.wait, { paddingTop: insets.top + 12 }]}>
      <StatusBar style="dark" />
      <RoundButton icon="chevron-back" label="Back" onPress={leave} />
      {saved.status === 'loading' ? (
        <ActivityIndicator color={vn.navy} accessibilityLabel="Loading your listing" />
      ) : (
        <>
          <T size={16} lh={22} w={600} color={vn.navy}>
            {saved.status === 'error' ? venueErrorText(saved.error) : 'This listing has been sent. You can’t change it now.'}
          </T>
          {saved.status === 'error' ? <GreyButton label="Try again" onPress={saved.reload} /> : null}
        </>
      )}
    </View>
  );
}

type Photo = { uri: string; /** Set once it is on the server. */ id?: string };
const ON_SERVER = 'server';

function Wizard({ saved }: { saved?: Listing }) {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { user } = useSession();
  const { requireAuth } = useLoginGate();
  const [step, setStep] = useState(saved ? 1 : 0);
  const [d, setD] = useState<ListingDetails>(() => (saved ? detailsOfListing(saved) : { ...EMPTY_LISTING, ownerName: user?.name ?? '' }));
  const [papers, setPapers] = useState<Partial<Record<Paper, string>>>(() => Object.fromEntries((saved?.papers ?? []).map((k) => [k, ON_SERVER])));
  const [photos, setPhotos] = useState<Partial<Record<Shot, Photo>>>(() =>
    Object.fromEntries((saved?.photos ?? []).filter((p) => p.label).map((p) => [p.label, { id: p.id, uri: photoUri(p.url) }])),
  );
  const [gone, setGone] = useState<string[]>([]);
  const [listingId, setListingId] = useState(saved?.id ?? null);
  /** Pages the owner tried to leave: their gaps show in red and clear as they are filled. */
  const [tried, setTried] = useState<number[]>([]);
  const [refused, setRefused] = useState<Record<string, string>>({});
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const set = (p: Partial<ListingDetails>) => {
    setD((x) => ({ ...x, ...p }));
    setRefused((r) => (Object.keys(p).some((k) => k in r) ? Object.fromEntries(Object.entries(r).filter(([k]) => !(k in p))) : r));
  };
  const has = { papers: Object.keys(papers) as Paper[], whole: !!photos.whole };
  const errorsOn = (n: number) => listingErrors(n, d, has);
  const errors: ListingErrors = { ...(refused as ListingErrors), ...(tried.includes(step) ? errorsOn(step) : {}) };

  const back = useCallback(() => {
    if (busy) return;
    if (step > (saved ? 1 : 0)) setStep(step - 1);
    else leave();
  }, [busy, step, saved]);
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => (back(), true));
      return () => sub.remove();
    }, [back]),
  );

  const next = () => {
    if (Object.keys(errorsOn(step)).length) {
      setTried((x) => [...x, step]);
      toast.show('Please fix the details marked in red.');
      return;
    }
    setStep(step + 1);
  };
  const pick = async (done: (uri: string) => void) => {
    try {
      const [uri] = await pickVenuePhotos(1);
      if (uri) done(uri);
    } catch {
      toast.show('Couldn’t open your photos. Check the app’s photo permission.');
    }
  };
  /** A different kind of paper is needed now, so the one that was added no longer counts. */
  const dropPaper = (kind: Paper) => setPapers(({ [kind]: _, ...rest }) => rest);

  const send = async () => {
    const bad = [1, 2, 3, 4].find((n) => Object.keys(errorsOn(n)).length);
    if (bad) {
      setTried([1, 2, 3, 4]);
      setStep(bad);
      toast.show('Please fix the details marked in red.');
      return;
    }
    setRefused({});
    try {
      // Every part that reached the server is remembered, so trying again carries on from there.
      setBusy('Saving…');
      const { id } = await saveListing(listingBody(d), listingId);
      setListingId(id);
      for (const p of gone) {
        await removeVenuePhoto(p).catch((e) => {
          if (!isApiError(e) || e.status !== 404) throw e; // already gone
        });
        setGone((x) => x.filter((y) => y !== p));
      }
      setBusy('Adding photos…');
      for (const { label } of SHOTS) {
        const p = photos[label];
        if (!p || p.id) continue;
        const photoId = (await addVenuePhoto(id, p.uri, label)) ?? ON_SERVER;
        setPhotos((x) => ({ ...x, [label]: { ...p, id: photoId } }));
      }
      setBusy('Adding papers…');
      for (const kind of ['id', 'proof'] as const) {
        const uri = papers[kind];
        if (!uri || uri === ON_SERVER) continue;
        await addPaper(id, kind, uri);
        setPapers((x) => ({ ...x, [kind]: ON_SERVER }));
      }
      setBusy('Sending…');
      await submitListing(id);
      router.replace({ pathname: '/venues/mine/[id]', params: { id } });
    } catch (e) {
      setBusy(null);
      if (isApiError(e) && e.fields) {
        const f = e.fields;
        setRefused({ ...f, ...((f.lat ?? f.lng) && { location: f.lat ?? f.lng }), ...(f.photo && { whole: f.photo }) });
        const page = pageOf(f);
        if (page) setStep(page);
      }
      toast.show(venueErrorText(e));
    }
  };

  const foot =
    step === 0 ? (
      <BigButton label="Start" onPress={() => requireAuth('account', () => setStep(1))} />
    ) : step < 5 ? (
      <BigButton label="Next" onPress={next} />
    ) : (
      <BigButton label={busy ?? (agreed ? 'Send to Mera Maidaan' : 'Tick the box to send')} busy={!!busy} disabled={!agreed} onPress={send} />
    );
  const page = { d, set, errors };
  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ gestureEnabled: step === 0 }} />
      <StatusBar style={step ? 'dark' : 'light'} />
      {/* A new page starts at its top. */}
      <ScrollView key={step} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        {step === 0 ? (
          <Start {...page} top={insets.top + 12} />
        ) : (
          <>
            <StepHead step={step} top={insets.top + 12} onBack={back} />
            {step === 1 ? (
              <AboutYou
                {...page}
                papers={papers}
                onPaper={(kind) => pick((uri) => setPapers((x) => ({ ...x, [kind]: uri })))}
                onDrop={dropPaper}
              />
            ) : step === 2 ? (
              <ThePlace {...page} />
            ) : step === 3 ? (
              <Photos
                photos={photos}
                error={errors.whole}
                onPick={(label) => pick((uri) => setPhotos((x) => ({ ...x, [label]: { uri } })))}
                onDrop={(label) => {
                  const { [label]: p, ...rest } = photos;
                  if (p?.id && p.id !== ON_SERVER) setGone((x) => [...x, p.id!]);
                  setPhotos(rest);
                }}
              />
            ) : step === 4 ? (
              <TimesAndPrice {...page} />
            ) : (
              <Check {...page} photo={photos.whole?.uri} agreed={agreed} setAgreed={setAgreed} go={busy ? () => {} : setStep} />
            )}
          </>
        )}
      </ScrollView>
      <View style={[styles.foot, { paddingBottom: insets.bottom + 14 }]}>{foot}</View>
    </KeyboardAvoidingView>
  );
}

type PageProps = { d: ListingDetails; set: (p: Partial<ListingDetails>) => void; errors: ListingErrors };

const HINTS = ['We check this once. Players don’t see your papers.', 'Drag the size until the drawing looks like yours.', 'Show players what the place is really like.', 'Set when players can use it, and for how much.', 'This is how players will see it.'];
function StepHead({ step, top, onBack }: { step: number; top: number; onBack: () => void }) {
  return (
    <View style={[styles.head, { paddingTop: top }]}>
      <View style={styles.headTop}>
        <RoundButton icon="chevron-back" label="Back" onPress={onBack} />
        <View style={styles.bars} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {STEPS.map((s, i) => (
            <View key={s} style={[styles.bar, i < step - 1 && { backgroundColor: vn.navy }, i === step - 1 && { backgroundColor: vn.lime }]} />
          ))}
        </View>
        <T size={15} w={800} color={vn.navy}>
          {step} of {STEPS.length}
        </T>
      </View>
      <Title size={36} style={styles.headTitle}>
        {STEPS[step - 1]}
      </Title>
      <T size={15} lh={21} w={500} color={vn.muted}>
        {HINTS[step - 1]}
      </T>
    </View>
  );
}

const Block = ({ title, children }: { title: string; children: ReactNode }) => (
  <View style={styles.block}>
    <Title>{title}</Title>
    {children}
  </View>
);

function Start({ d, set, top }: PageProps & { top: number }) {
  const { width } = useWindowDimensions();
  const org = d.listedBy === 'organisation';
  const ready: { icon: keyof typeof Ionicons.glyphMap; text: string }[] = [
    { icon: 'person-outline', text: org ? 'Photo ID of the person in charge' : 'A photo of your ID' },
    { icon: 'document-text-outline', text: org ? 'Registration certificate' : 'Land tax receipt, rent agreement or a letter from the owner' },
    { icon: 'camera-outline', text: 'Photos of the place' },
  ];
  return (
    <>
      <View style={[styles.hero, { paddingTop: top }]}>
        <Image source={venuePhoto('football')} style={styles.heroPhoto} contentFit="cover" contentPosition={PHOTO_POSITION} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
        <PhotoFade width={width} height={HERO_H + 1} />
        <RoundButton dark icon="chevron-back" label="Back" onPress={leave} />
        <View style={styles.heroText}>
          <Title size={44} color={vn.white}>
            Have a ground? List it.
          </Title>
          <T size={16} lh={22} w={500} color="#D5DCEC">
            Your own land, a rented turf or a court at home. You choose the times and the price.
          </T>
        </View>
      </View>
      <View style={styles.body}>
        <Block title="Who is listing it">
          <PickList
            value={d.listedBy}
            options={[
              { v: 'person', label: 'I am, as a private person', hint: 'No company or club needed' },
              { v: 'organisation', label: 'A club or organisation', hint: 'A registered club, school or company' },
            ]}
            onChange={(listedBy) => set({ listedBy })}
          />
        </Block>
        <Block title="What is it">
          <View style={styles.kinds} accessibilityRole="radiogroup">
            {KINDS.map((k) => {
              const on = d.kind === k.v;
              return (
                <PressableScale
                  key={k.v}
                  onPress={() => {
                    select();
                    set({ kind: k.v });
                  }}
                  accessibilityRole="radio"
                  accessibilityLabel={k.v}
                  accessibilityState={{ checked: on }}
                  style={styles.kind}
                >
                  <View style={[styles.kindBox, on && { backgroundColor: vn.navy }]}>
                    <Court sport={k.sport} width={78} color={on ? vn.lime : vn.navy} />
                  </View>
                  <T size={15.5} w={on ? 800 : 600} color={vn.navy} align="center">
                    {k.v}
                  </T>
                </PressableScale>
              );
            })}
          </View>
        </Block>
        <View>
          <Title>Keep these ready</Title>
          {ready.map((r) => (
            <View key={r.text} style={styles.ready}>
              <Ionicons name={r.icon} size={23} color={vn.navy} />
              <T size={16} lh={21} w={700} color={vn.navy} style={styles.flex}>
                {r.text}
              </T>
            </View>
          ))}
        </View>
      </View>
    </>
  );
}

function PaperRow({ ask, done, added, onPress, error }: { ask: string; done: string; added: boolean; onPress: () => void; error?: string }) {
  return (
    <View>
      <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={added ? `${done}. Change` : ask} style={[styles.paper, added && styles.paperDone, !!error && { borderColor: vn.red }]}>
        {added ? <Ionicons name="checkmark-circle" size={25} color={vn.navy} /> : <Ionicons name="camera-outline" size={25} color={vn.navy} />}
        <T size={16} lh={21} w={800} color={vn.navy} style={styles.flex}>
          {added ? done : ask}
        </T>
        {added ? (
          <T size={15} w={700} color={vn.navy} style={styles.under}>
            Change
          </T>
        ) : (
          <Ionicons name="add" size={24} color={vn.navy} />
        )}
      </PressableScale>
      <Note error={error} />
    </View>
  );
}

function AboutYou({ d, set, errors, papers, onPaper, onDrop }: PageProps & { papers: Partial<Record<Paper, string>>; onPaper: (k: Paper) => void; onDrop: (k: Paper) => void }) {
  const org = d.listedBy === 'organisation';
  const proof = org ? CERTIFICATE : d.holds ? HOLDS[d.holds] : null;
  return (
    <View style={styles.body}>
      <Block title="Your details">
        {org ? <LineInput label="Club or organisation" value={d.organisation} onChange={(organisation) => set({ organisation })} placeholder="Aluva Sports Club" maxLength={120} error={errors.organisation} /> : null}
        <LineInput label={org ? 'Person in charge, as on their ID' : 'Full name, as on your ID'} value={d.ownerName} onChange={(ownerName) => set({ ownerName })} placeholder="Full name" maxLength={120} error={errors.ownerName} />
        <LineInput label="Phone" value={d.contactPhone} onChange={(t) => set({ contactPhone: cleanPhone(t) })} placeholder="Phone number" keyboardType="phone-pad" maxLength={16} error={errors.contactPhone} hint="We call this number if something isn’t clear." />
      </Block>
      <Block title={org ? 'Proof of the organisation' : 'Your link to the place'}>
        {org ? null : (
          <View>
            <PickList
              value={d.holds}
              options={(Object.keys(HOLDS) as Holds[]).map((v) => ({ v, label: HOLDS[v].label, hint: HOLDS[v].hint }))}
              onChange={(holds) => {
                if (holds !== d.holds) onDrop('proof');
                set({ holds });
              }}
            />
            <Note error={errors.holds} />
          </View>
        )}
        {proof ? <PaperRow ask={proof.ask} done={proof.added} added={!!papers.proof} onPress={() => onPaper('proof')} error={errors.proof} /> : null}
      </Block>
      <Block title={org ? 'Their photo ID' : 'Your photo ID'}>
        <UnderTabs
          value={d.idType}
          options={(Object.keys(ID_NAMES) as IdType[]).map((v) => ({ v, label: ID_NAMES[v] }))}
          onChange={(idType) => {
            if (idType !== d.idType) onDrop('id');
            set({ idType });
          }}
        />
        <View>
          <PaperRow ask="Add a photo of it" done={`${d.idType ? ID_NAMES[d.idType] : 'ID'} added`} added={!!papers.id} onPress={() => onPaper('id')} error={errors.id} />
          {d.idType === 'aadhaar' ? <Note hint="Cover the first 8 digits. We only need the last 4." /> : null}
        </View>
      </Block>
      <View>
        <Title style={styles.gap}>Your privacy</Title>
        <SwitchRow label="Show my number to players" hint="If this is off, players can’t contact you until booking opens in the app" value={d.showPhone} onChange={(showPhone) => set({ showPhone })} />
        <SwitchRow label="Hide the exact address" hint="Players see only the area and a rough place on the map" value={d.hideAddress} onChange={(hideAddress) => set({ hideAddress })} />
      </View>
    </View>
  );
}

function ThePlace({ d, set, errors }: PageProps) {
  const start = SIZE_START[d.kind];
  const [len, wid] = [d.lengthM ?? start[0], d.widthM ?? start[1]];
  const told = d.lengthM !== null;
  // The first drag sets both sides, so the drawing and the numbers always say the same.
  const size = (p: Partial<Pick<ListingDetails, 'lengthM' | 'widthM'>>) => set({ lengthM: len, widthM: wid, ...p });
  return (
    <>
      <SizePlan len={len} wid={wid} told={told} />
      <View style={[styles.body, styles.afterPlan]}>
        <View style={styles.sizes}>
          <Slider label="Length" value={Math.min(len, 160)} min={5} max={160} step={1} text={told ? `${len} m` : 'Not set'} onChange={(lengthM) => size({ lengthM })} />
          <Slider label="Width" value={Math.min(wid, 150)} min={4} max={150} step={1} text={told ? `${wid} m` : 'Not set'} onChange={(widthM) => size({ widthM })} />
        </View>
        <Block title="Name and address">
          <LineInput label="Name players will see" value={d.name} onChange={(name) => set({ name })} placeholder="Green Corner Turf" maxLength={120} error={errors.name} />
          <LineInput label="Street address" value={d.address} onChange={(address) => set({ address })} placeholder="Building, street" maxLength={200} error={errors.address} />
          <View style={styles.two}>
            <LineInput style={styles.flex} label="Area" value={d.area} onChange={(area) => set({ area })} placeholder="Edappally" maxLength={80} error={errors.area} />
            <LineInput style={styles.flex} label="Town or city" value={d.city} onChange={(city) => set({ city })} placeholder="Kochi" maxLength={80} error={errors.city} />
          </View>
          <PlaceInput lat={d.lat} lng={d.lng} onChange={set} error={errors.location} />
        </Block>
        <Block title="Sports played here">
          <View>
            <SportTiles value={d.sports} onChange={(sports) => set({ sports })} />
            <Note error={errors.sports} />
          </View>
        </Block>
        <Block title="Indoor or outdoor">
          <View>
            <UnderTabs
              value={d.setting}
              options={[
                { v: 'indoor', label: 'Indoor' },
                { v: 'outdoor', label: 'Outdoor' },
              ]}
              onChange={(setting) => set({ setting })}
            />
            <Note error={errors.setting} />
          </View>
        </Block>
        <View>
          <Title>What’s there</Title>
          <FacilityList value={d.facilities} onChange={(facilities) => set({ facilities })} />
        </View>
      </View>
    </>
  );
}

/** The place from above, to its own proportions. */
function SizePlan({ len, wid, told }: { len: number; wid: number; told: boolean }) {
  const { width } = useWindowDimensions();
  const k = Math.min((width - PAD * 4) / len, 186 / wid);
  const [w, h] = [len * k, wid * k];
  const ring = Math.min(46, w * 0.6, h * 0.6);
  return (
    <View style={styles.plan} accessible accessibilityLabel={told ? `Drawing of a ${len} by ${wid} metre playing area` : 'Drawing of the playing area. Size not set'}>
      <View style={[styles.planBox, { width: w, height: h }]}>
        <View style={styles.planLine} />
        <View style={{ width: ring, height: ring, borderRadius: ring / 2, borderWidth: 2, borderColor: vn.lime }} />
      </View>
      <T size={16.5} w={800}>
        {told ? `${len} m × ${wid} m` : 'Drag to set the size'}
      </T>
    </View>
  );
}

function Photos({ photos, error, onPick, onDrop }: { photos: Partial<Record<Shot, Photo>>; error?: string; onPick: (s: Shot) => void; onDrop: (s: Shot) => void }) {
  return (
    <View style={[styles.body, styles.shots]}>
      {SHOTS.map((s) => {
        const p = photos[s.label];
        return (
          <View key={s.label}>
            {p ? (
              <View>
                <PressableScale onPress={() => onPick(s.label)} accessibilityRole="button" accessibilityLabel={`${s.title}. Change the photo`} style={styles.shot}>
                  <Image source={{ uri: p.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
                  <View style={styles.shotName}>
                    <Ionicons name="checkmark-circle" size={21} color={vn.lime} />
                    <T size={16} w={800} style={styles.flex}>
                      {s.title}
                    </T>
                    <T size={14.5} w={700} style={styles.under}>
                      Change
                    </T>
                  </View>
                </PressableScale>
                {s.label === 'whole' ? null : (
                  <Pressable onPress={() => onDrop(s.label)} accessibilityRole="button" accessibilityLabel={`Remove ${s.title}`} hitSlop={8} style={styles.drop}>
                    <Ionicons name="close" size={19} color={vn.white} />
                  </Pressable>
                )}
              </View>
            ) : (
              <PressableScale onPress={() => onPick(s.label)} accessibilityRole="button" accessibilityLabel={`Add a photo: ${s.title}. ${s.hint}`} style={[styles.empty, s.label === 'whole' && !!error && { borderColor: vn.red }]}>
                <Ionicons name="camera-outline" size={32} color={vn.navy} />
                <View style={styles.flex}>
                  <T size={17} lh={22} w={800} color={vn.navy}>
                    {s.title}
                  </T>
                  <T size={14.5} lh={20} w={500} color={vn.muted}>
                    {s.hint}
                  </T>
                </View>
              </PressableScale>
            )}
            {s.label === 'whole' ? <Note error={error} /> : null}
          </View>
        );
      })}
    </View>
  );
}

const digits = (t: string, max = 6) => {
  const x = t.replace(/\D/g, '').slice(0, max);
  return x ? Number(x) : null;
};

function PriceBox({ label, value, onChange, dark, placeholder, error }: { label: string; value: number | null; onChange: (v: number | null) => void; dark?: boolean; placeholder: string; error?: boolean }) {
  return (
    <View style={[styles.price, dark && styles.priceDark, error && { borderColor: vn.red }]}>
      <View style={styles.priceLine}>
        <T size={23} w={800} color={dark ? vn.lime : vn.navy}>
          ₹
        </T>
        <TextInput
          value={value === null ? '' : String(value)}
          onChangeText={(t) => onChange(digits(t))}
          placeholder={placeholder}
          placeholderTextColor={dark ? '#A9B5D6' : '#67728D'}
          keyboardType="number-pad"
          accessibilityLabel={`${label}, rupees per hour`}
          maxFontSizeMultiplier={1.2}
          style={[styles.priceInput, { color: dark ? vn.lime : vn.navy, borderColor: dark ? '#8D9CC6' : '#8592AF' }]}
        />
      </View>
      <T size={14} w={600} color={dark ? vn.white : vn.navy}>
        {label}, per hour
      </T>
    </View>
  );
}

function TimesAndPrice({ d, set, errors }: PageProps) {
  return (
    <View style={styles.body}>
      <View>
        <Title style={styles.gap}>Price through the day</Title>
        <View style={styles.prices}>
          <PriceBox label="Day" value={d.pricePerHour} onChange={(pricePerHour) => set({ pricePerHour })} placeholder="Price" error={!!errors.pricePerHour} />
          <PriceBox dark label="Evening" value={d.eveningPrice} onChange={(eveningPrice) => set({ eveningPrice })} placeholder="Same" error={!!errors.eveningPrice} />
        </View>
        <Note error={errors.pricePerHour ?? errors.eveningPrice} hint="Leave the evening empty if the price is the same all day." />
        <LineInput
          style={styles.fullDay}
          label="Full day for tournaments, if you allow it"
          value={d.fullDayPrice === null ? '' : `₹${d.fullDayPrice}`}
          onChange={(t) => set({ fullDayPrice: digits(t) })}
          placeholder="Not offered"
          keyboardType="number-pad"
          error={errors.fullDayPrice}
        />
      </View>
      <View>
        <Title style={styles.gap}>Hours</Title>
        <HourRow label="Opens" value={d.opensAt} start={6} min={0} max={23} onChange={(opensAt) => set({ opensAt })} />
        {d.eveningPrice === null ? null : <HourRow label="Evening price starts" value={d.eveningFrom} start={17} min={1} max={23} onChange={(eveningFrom) => set({ eveningFrom })} error={errors.eveningFrom} />}
        <HourRow label="Closes" value={d.closesAt} start={22} min={1} max={24} onChange={(closesAt) => set({ closesAt })} error={errors.closesAt} />
      </View>
      <View>
        <Title>Days it’s open</Title>
        <T size={15} lh={21} w={500} color={vn.muted} style={styles.gap}>
          Tap a day to keep it for yourself.
        </T>
        <DayRows value={d.openDays} hours={hoursText(d)} off="For me only" onChange={(openDays) => set({ openDays })} />
        <Note error={errors.openDays} />
      </View>
    </View>
  );
}

const hoursText = (d: Pick<ListingDetails, 'opensAt' | 'closesAt'>) => (d.opensAt !== null && d.closesAt !== null ? `${hourLabel(d.opensAt)} to ${hourLabel(d.closesAt)}` : 'Open');

function Check({ d, photo, agreed, setAgreed, go }: PageProps & { photo?: string; agreed: boolean; setAgreed: (v: boolean) => void; go: (step: number) => void }) {
  const rows: [string, string, number][] = [
    ['Listed by', d.listedBy === 'organisation' ? `${d.organisation}, ${d.ownerName}` : `${d.ownerName}, private owner`, 1],
    ['Phone', d.showPhone ? `${d.contactPhone}, shown to players` : 'Hidden from players', 1],
    ['Address', d.hideAddress ? `Players see ${d.area}, ${d.city}` : [d.address, d.area, d.city].join(', '), 1],
    ['Sports', `${sportNames(d.sports).join(', ')}. ${d.setting === 'indoor' ? 'Indoor' : 'Outdoor'}`, 2],
    ['What’s there', d.facilities.join(', ') || 'Nothing added', 2],
    ['Open', `${daysLabel(d.openDays)}, ${hoursText(d)}`, 4],
    ['Evening price', d.eveningPrice !== null && d.eveningFrom !== null ? `${rupees(d.eveningPrice)} from ${hourLabel(d.eveningFrom)}` : 'Same all day', 4],
    ['Full day', d.fullDayPrice === null ? 'Not offered' : rupees(d.fullDayPrice), 4],
  ];
  return (
    <View style={[styles.body, styles.check]}>
      <ListingCard v={d} photo={photo ? { uri: photo } : venuePhoto(mainSport(d.sports))} outlined />
      <View>
        {rows.map(([a, b, to]) => (
          <Pressable key={a} onPress={() => go(to)} accessibilityRole="button" accessibilityLabel={`${a}: ${b}. Edit`} style={styles.row}>
            <View style={styles.flex}>
              <T size={14} lh={18} w={500} color={vn.muted}>
                {a}
              </T>
              <T size={16} lh={21} w={700} color={vn.navy}>
                {b}
              </T>
            </View>
            <T size={15} w={800} color={vn.navy} style={styles.under}>
              Edit
            </T>
          </Pressable>
        ))}
      </View>
      <Pressable
        onPress={() => {
          select();
          setAgreed(!agreed);
        }}
        accessibilityRole="checkbox"
        accessibilityLabel="These details are true and I’m allowed to rent out this place."
        accessibilityState={{ checked: agreed }}
        style={styles.agree}
      >
        <View style={[styles.box, agreed && { backgroundColor: vn.lime, borderColor: vn.lime }]}>{agreed ? <Ionicons name="checkmark" size={20} color={vn.navy} /> : null}</View>
        <T size={16} lh={22} w={600} color={vn.navy} style={styles.flex}>
          These details are true and I’m allowed to rent out this place.
        </T>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: vn.white },
  flex: { flex: 1, minWidth: 0 },
  wait: { paddingHorizontal: PAD, gap: 24 },
  scroll: { paddingBottom: 36 },
  under: { textDecorationLine: 'underline' },
  gap: { marginBottom: 14 },
  two: { flexDirection: 'row', gap: 16 },
  head: { paddingHorizontal: PAD, gap: 4 },
  headTop: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  headTitle: { marginTop: 16 },
  bars: { flex: 1, flexDirection: 'row', gap: 5 },
  bar: { flex: 1, height: 5, borderRadius: 3, backgroundColor: vn.line },
  hero: { minHeight: 390, backgroundColor: vn.navy, paddingHorizontal: PAD, paddingBottom: 26, justifyContent: 'space-between', gap: 110 },
  heroPhoto: { position: 'absolute', top: 0, left: 0, right: 0, height: HERO_H },
  heroText: { gap: 10 },
  body: { paddingHorizontal: PAD, paddingTop: 28, gap: 36 },
  block: { gap: 16 },
  kinds: { flexDirection: 'row', gap: 10 },
  kind: { flex: 1, gap: 7 },
  kindBox: { height: 86, borderRadius: 14, backgroundColor: vn.grey, alignItems: 'center', justifyContent: 'center' },
  ready: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: vn.line },
  paper: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 2, borderStyle: 'dashed', borderColor: '#7F8CAB', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10 },
  paperDone: { borderColor: vn.grey, borderStyle: 'solid', backgroundColor: vn.grey },
  afterPlan: { paddingTop: 20 },
  sizes: { gap: 14 },
  plan: { minHeight: 262, marginTop: 20, backgroundColor: vn.navy, alignItems: 'center', justifyContent: 'center', gap: 14, paddingVertical: 20 },
  planBox: { borderWidth: 2.5, borderColor: vn.lime, backgroundColor: '#16285A', alignItems: 'center', justifyContent: 'center' },
  planLine: { position: 'absolute', top: 0, bottom: 0, left: '50%', width: 2, marginLeft: -1, backgroundColor: vn.lime },
  shots: { gap: 14 },
  shot: { height: 190, borderRadius: 16, overflow: 'hidden', backgroundColor: vn.navy, justifyContent: 'flex-end' },
  shotName: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 11, backgroundColor: 'rgba(11,22,51,0.82)' },
  drop: { position: 'absolute', top: 10, right: 10, width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(11,22,51,0.82)', alignItems: 'center', justifyContent: 'center' },
  empty: { minHeight: 112, flexDirection: 'row', alignItems: 'center', gap: 16, borderWidth: 2, borderStyle: 'dashed', borderColor: '#7F8CAB', borderRadius: 16, paddingHorizontal: 20, paddingVertical: 14 },
  prices: { flexDirection: 'row', gap: 4 },
  price: { flex: 1, minWidth: 0, minHeight: 100, gap: 8, backgroundColor: vn.grey, borderWidth: 2, borderColor: vn.grey, borderRadius: 4, borderTopLeftRadius: 14, borderBottomLeftRadius: 14, paddingHorizontal: 13, paddingVertical: 10 },
  priceDark: { backgroundColor: vn.navy, borderColor: vn.navy, borderTopLeftRadius: 4, borderBottomLeftRadius: 4, borderTopRightRadius: 14, borderBottomRightRadius: 14 },
  priceLine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  priceInput: { flex: 1, minWidth: 0, minHeight: 44, padding: 0, borderBottomWidth: 1.5, fontFamily: fontFamily.bodyHeavy, fontSize: 23 },
  fullDay: { marginTop: 22 },
  check: { paddingTop: 22, gap: 20 },
  row: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: vn.line },
  agree: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 14 },
  box: { width: 30, height: 30, borderRadius: 9, borderWidth: 2, borderColor: '#8592AF', alignItems: 'center', justifyContent: 'center' },
  foot: { paddingHorizontal: PAD, paddingTop: 14, borderTopWidth: 1, borderTopColor: vn.line, backgroundColor: vn.white },
});
