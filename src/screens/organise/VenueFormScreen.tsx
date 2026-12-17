import Ionicons from '@expo/vector-icons/Ionicons';
import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import { AUTH_KINDS, FACILITIES, KERALA_DISTRICTS, TOURNAMENT_SPORTS, VENUE_TYPES, type VenueOwnership } from '@/organise/config';
import { addDays, venueIssues, ymd } from '@/organise/rules';
import type { Venue, VenueInput } from '@/organise/types';
import { T } from '@/screens/onboarding/kit';
import { Btn, Card, ErrorNote, Loading, SectionLabel, sq, SubHeader } from '@/screens/squad/kit';
import { errorText, isOrganiseError, organise } from '@/services/organise';
import { useToast } from '@/state/toast';
import { Banner, Chips, DateField, Field, FileRow, Input, NumberInput, pickFile, Segments, Select, useOrganiseSession, VenueStatusPill } from './kit';

const EMPTY: VenueInput = {
  name: '',
  type: 'ground',
  ownership: 'organisation',
  sports: [],
  address: { line: '', city: '', district: 'Ernakulam', state: 'Kerala', pin: '' },
  location: null,
  photos: [],
  facilities: [],
  capacity: null,
  contactName: '',
  contactPhone: '',
  authorisation: { kind: 'owned', reference: '', validUntil: null, document: null },
};

/** /organise/venue?orgId[&id]: add or edit a venue. Changing the address, location or authorisation sends it back to MM. */
export function VenueFormScreen() {
  const dockSpace = useTabBarSpace();
  const { orgId, id } = useLocalSearchParams<{ orgId: string; id?: string }>();
  useOrganiseSession();
  const toast = useToast();
  const [venue, setVenue] = useState<Venue | null>(null);
  const [v, setV] = useState<VenueInput>(EMPTY);
  const [loading, setLoading] = useState(!!id);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [coords, setCoords] = useState('');

  useEffect(() => {
    if (!id) return;
    organise
      .listVenues(orgId, true)
      .then((list) => {
        const found = list.find((x) => x.id === id);
        if (!found) throw new Error('Venue not found.');
        setVenue(found);
        setV(found);
        if (found.location) setCoords(`${found.location.lat}, ${found.location.lng}`);
      })
      .catch((e) => setError(errorText(e)))
      .finally(() => setLoading(false));
  }, [id, orgId]);

  const set = (p: Partial<VenueInput>) => setV((x) => ({ ...x, ...p }));
  const addr = (p: Partial<VenueInput['address']>) => setV((x) => ({ ...x, address: { ...x.address, ...p } }));
  const auth = (p: Partial<VenueInput['authorisation']>) => setV((x) => ({ ...x, authorisation: { ...x.authorisation, ...p } }));
  const setOwnership = (ownership: VenueOwnership) => set({ ownership, authorisation: { ...v.authorisation, kind: ownership === 'organisation' ? 'owned' : 'booking' } });

  const locate = async () => {
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        toast.show('Allow location to pin the venue, or enter the coordinates.');
        return;
      }
      const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const loc = { lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) };
      set({ location: loc });
      setCoords(`${loc.lat}, ${loc.lng}`);
    } catch {
      toast.show('Couldn’t get your location. Enter the coordinates instead.');
    } finally {
      setLocating(false);
    }
  };

  const save = async () => {
    const issues = venueIssues(v);
    setErrors(issues);
    if (Object.keys(issues).length) {
      toast.show('Complete the highlighted details first.');
      return;
    }
    setBusy(true);
    try {
      const saved = await organise.saveVenue(orgId, v, venue?.id);
      toast.show(saved.status === 'pending' ? 'Saved: sent to Mera Maidaan for venue verification' : 'Saved');
      router.back();
    } catch (e) {
      if (isOrganiseError(e) && e.fields) setErrors(e.fields);
      toast.show(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const kinds = AUTH_KINDS.filter((k) => k.ownership === v.ownership);
  const today = ymd(new Date());
  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <SubHeader title={venue ? 'Edit venue' : 'Add venue'} sub={venue?.name} onBack={() => router.back()} right={venue ? <VenueStatusPill s={venue.status} /> : undefined} />
      {loading ? (
        <Loading />
      ) : error ? (
        <View style={styles.body}>
          <ErrorNote text={error} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={[styles.body, { paddingBottom: dockSpace }]} keyboardShouldPersistTaps="handled">
          {venue?.status === 'verified' && (
            <Banner tone="green" icon="shield-checkmark" title="Verified venue" body="Changing the address, map location or authorisation sends it to Mera Maidaan again." />
          )}
          {venue?.status === 'rejected' && <Banner tone="red" icon="alert-circle" title="Mera Maidaan rejected this venue" body={venue.reviewNote} />}

          <SectionLabel>Venue</SectionLabel>
          <Card style={styles.card}>
            <Segments
              label="Whose venue is it?"
              value={v.ownership}
              options={[
                { label: 'Our organisation’s', v: 'organisation' },
                { label: 'External (booked)', v: 'external' },
              ]}
              onChange={setOwnership}
            />
            <Input label="Venue name" required value={v.name} onChange={(name) => set({ name })} error={errors.name} />
            <Select label="Type" required value={v.type} options={VENUE_TYPES.map((t) => ({ label: t.label, v: t.id }))} onChange={(type) => set({ type })} />
            <Chips
              label="Sports played here"
              required
              value={v.sports}
              options={TOURNAMENT_SPORTS.map((s) => ({ label: s.name, v: s.id }))}
              onChange={(sports) => set({ sports })}
              error={errors.sports}
            />
            <Chips label="Facilities" value={v.facilities} options={FACILITIES.map((f) => ({ label: f, v: f }))} onChange={(facilities) => set({ facilities })} />
            <NumberInput label="Spectator capacity" value={v.capacity ?? 0} onChange={(n) => set({ capacity: n || null })} error={errors.capacity} />
          </Card>

          <SectionLabel>Address and map</SectionLabel>
          <Card style={styles.card}>
            <Input label="Address" required value={v.address.line} onChange={(line) => addr({ line })} error={errors['address.line']} />
            <Input label="City / town" required value={v.address.city} onChange={(city) => addr({ city })} error={errors['address.city']} />
            <View style={styles.two}>
              <View style={styles.flex}>
                <Select
                  label="District"
                  required
                  value={v.address.district}
                  options={KERALA_DISTRICTS.map((d) => ({ label: d, v: d as string }))}
                  onChange={(district) => addr({ district })}
                />
              </View>
              <View style={styles.flex}>
                <Input
                  label="PIN code"
                  required
                  value={v.address.pin}
                  onChange={(pin) => addr({ pin: pin.replace(/\D/g, '') })}
                  keyboardType="number-pad"
                  maxLength={6}
                  error={errors['address.pin']}
                />
              </View>
            </View>
            <Field label="Map location" required error={errors.location} hint="Stand at the venue and tap Use my location, or paste the coordinates from Google Maps.">
              <View style={[styles.mapBox, !!errors.location && { borderColor: sq.red }]}>
                <Ionicons name={v.location ? 'location' : 'location-outline'} size={22} color={v.location ? sq.green : sq.muted} />
                <T size={14} w={700} color={v.location ? sq.text : sq.muted} style={styles.flex}>
                  {v.location ? `${v.location.lat.toFixed(5)}, ${v.location.lng.toFixed(5)}` : 'Not set'}
                </T>
                {v.location ? (
                  <Pressable onPress={() => Linking.openURL(`https://www.google.com/maps?q=${v.location!.lat},${v.location!.lng}`)} accessibilityRole="link" hitSlop={8}>
                    <T size={12.5} w={800} color={sq.navy}>
                      View map
                    </T>
                  </Pressable>
                ) : null}
              </View>
              <View style={styles.two}>
                <Btn small kind="navy" icon="navigate" label="Use my location" onPress={locate} busy={locating} flex />
              </View>
              <Input
                label="Coordinates"
                value={coords}
                onChange={(t) => {
                  setCoords(t);
                  const m = t.match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
                  set({ location: m ? { lat: Number(m[1]), lng: Number(m[2]) } : null });
                }}
                placeholder="10.0159, 76.3419"
                keyboardType="numbers-and-punctuation"
              />
            </Field>
          </Card>

          <SectionLabel>Contact and authorisation</SectionLabel>
          <Card style={styles.card}>
            <Input label="Venue contact person" required value={v.contactName} onChange={(contactName) => set({ contactName })} error={errors.contactName} />
            <Input label="Contact phone" required value={v.contactPhone} onChange={(contactPhone) => set({ contactPhone })} keyboardType="phone-pad" error={errors.contactPhone} />
            <Select
              label={v.ownership === 'external' ? 'How you may use it' : 'How you hold it'}
              required
              value={v.authorisation.kind}
              options={kinds.map((k) => ({ label: k.label, v: k.id }))}
              onChange={(kind) => auth({ kind })}
              error={errors['authorisation.kind']}
            />
            {v.ownership === 'external' && (
              <>
                <Input
                  label="Booking / permission reference"
                  required
                  value={v.authorisation.reference}
                  onChange={(reference) => auth({ reference })}
                  error={errors['authorisation.reference']}
                  hint="We don’t assume you own an external venue: show us the booking."
                />
                <DateField
                  label="Valid until"
                  value={v.authorisation.validUntil ?? addDays(today, 60)}
                  min={today}
                  max={addDays(today, 730)}
                  onChange={(validUntil) => auth({ validUntil })}
                />
              </>
            )}
            <FileRow
              label={v.ownership === 'external' ? 'Booking confirmation or permission letter' : 'Ownership or lease document (optional)'}
              file={v.authorisation.document}
              onPick={async () => {
                const f = await pickFile('document');
                if (f) auth({ document: f });
              }}
              onRemove={() => auth({ document: null })}
            />
          </Card>

          <Btn label={venue ? 'Save venue' : 'Add venue'} onPress={save} busy={busy} />
        </ScrollView>
      )}
      <AppDock />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: sq.page },
  body: { padding: 18, gap: 14 },
  card: { gap: 14 },
  flex: { flex: 1, minWidth: 0 },
  two: { flexDirection: 'row', gap: 10 },
  mapBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    borderRadius: sq.radius,
    borderWidth: 1.5,
    borderColor: sq.border,
    backgroundColor: '#F4F7FC',
    paddingHorizontal: 12,
  },
});
