import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { T } from '@/screens/onboarding/kit';
import { KM_RANGE, matchVenues, NO_FILTERS, PLAYERS_RANGE, PRICE_RANGE, rupees, type VenueFilters } from '@/venues/rules';
import type { Venue } from '@/venues/types';
import { BigButton, FacilityList, PAD, RoundButton, Slider, SportTiles, SwitchRow, Title, UnderTabs, vn } from './kit';

/** Full-page filters. Nothing changes on the list until "Show … venues". */
export function FiltersPage({ visible, venues, search, value, place, onApply, onClose }: { visible: boolean; venues: Venue[]; search: string; value: VenueFilters; place: string; onApply: (f: VenueFilters) => void; onClose: () => void }) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible ? <Body venues={venues} search={search} value={value} place={place} onApply={onApply} onClose={onClose} /> : null}
    </Modal>
  );
}

function Body({ venues, search, value, place, onApply, onClose }: { venues: Venue[]; search: string; value: VenueFilters; place: string; onApply: (f: VenueFilters) => void; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const [f, setF] = useState(value);
  const set = (p: Partial<VenueFilters>) => setF((x) => ({ ...x, ...p }));
  const n = matchVenues(venues, f, search).length;
  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={[styles.top, { paddingTop: insets.top + 12 }]}>
        <RoundButton icon="chevron-back" label="Close filters" onPress={onClose} />
        <Pressable onPress={() => setF(NO_FILTERS)} accessibilityRole="button" hitSlop={12}>
          <T size={15.5} w={800} color={vn.navy}>
            Clear all
          </T>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <Title size={36}>Filters</Title>
        <View style={styles.block}>
          <Title>Sport</Title>
          <SportTiles value={f.sports} onChange={(sports) => set({ sports })} />
        </View>
        <View style={styles.block}>
          <Title>How far</Title>
          <Slider
            label={`From ${place}`}
            {...KM_RANGE}
            value={f.withinKm ?? KM_RANGE.max}
            text={f.withinKm === null ? 'Any' : `${f.withinKm} km`}
            onChange={(v) => set({ withinKm: v === KM_RANGE.max ? null : v })}
          />
        </View>
        <View style={styles.block}>
          <Title>Price and size</Title>
          <Slider
            label="Price per hour, up to"
            {...PRICE_RANGE}
            value={f.maxPrice ?? PRICE_RANGE.max}
            text={f.maxPrice === null ? 'Any' : rupees(f.maxPrice)}
            onChange={(v) => set({ maxPrice: v === PRICE_RANGE.max ? null : v })}
          />
          <Slider
            label="Players, at least"
            {...PLAYERS_RANGE}
            value={f.minPlayers ?? PLAYERS_RANGE.min}
            text={f.minPlayers === null ? 'Any' : String(f.minPlayers)}
            onChange={(v) => set({ minPlayers: v === PLAYERS_RANGE.min ? null : v })}
          />
        </View>
        <View style={styles.block}>
          <Title>Indoor or outdoor</Title>
          <UnderTabs
            value={f.setting ?? 'either'}
            options={[
              { v: 'either', label: 'Either' },
              { v: 'indoor', label: 'Indoor' },
              { v: 'outdoor', label: 'Outdoor' },
            ]}
            onChange={(v) => set({ setting: v === 'either' ? null : v })}
          />
        </View>
        <View style={styles.block}>
          <Title>Facilities</Title>
          <FacilityList value={f.facilities} onChange={(facilities) => set({ facilities })} />
        </View>
        <View style={styles.block}>
          <Title>Only show</Title>
          <SwitchRow label="Verified venues" hint="Checked by Mera Maidaan" value={f.verifiedOnly} onChange={(verifiedOnly) => set({ verifiedOnly })} />
        </View>
      </ScrollView>
      <View style={[styles.foot, { paddingBottom: insets.bottom + 14 }]}>
        <BigButton label={n ? `Show ${n} ${n === 1 ? 'venue' : 'venues'}` : 'No venues fit. Try fewer filters.'} disabled={!n} onPress={() => onApply(f)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: vn.white },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: PAD, paddingBottom: 12 },
  body: { paddingHorizontal: PAD, paddingBottom: 32, gap: 34 },
  block: { gap: 14 },
  foot: { paddingHorizontal: PAD, paddingTop: 14, borderTopWidth: 1, borderTopColor: vn.line },
});
