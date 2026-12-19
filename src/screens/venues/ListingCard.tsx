import { Image, type ImageSource } from 'expo-image';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { T } from '@/screens/onboarding/kit';
import { hourLabel, rupees } from '@/venues/rules';
import type { ListingDetails } from '@/venues/types';
import { PAD, PhotoFade, vn } from './kit';

const PHOTO_H = 210;

/** A listing as players will see it: its photo, then price, size and hours where the owner gave them. */
export function ListingCard({ v, photo, outlined }: { v: Pick<ListingDetails, 'name' | 'area' | 'city' | 'pricePerHour' | 'lengthM' | 'widthM' | 'opensAt' | 'closesAt'>; photo: ImageSource | number; outlined?: boolean }) {
  const { width } = useWindowDimensions();
  const figures: [string, string][] = [];
  if (v.pricePerHour !== null) figures.push([rupees(v.pricePerHour), 'per hour, from']);
  if (v.lengthM && v.widthM) figures.push([`${v.lengthM} × ${v.widthM}`, 'metres']);
  if (v.opensAt !== null && v.closesAt !== null) figures.push([hourLabel(v.opensAt), `to ${hourLabel(v.closesAt)}`]);
  return (
    <View style={[styles.card, outlined && styles.outlined]}>
      <View style={styles.top}>
        <Image source={photo} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} accessibilityLabel={`Photo of ${v.name}`} />
        <PhotoFade width={width - PAD * 2} height={PHOTO_H} />
        <T size={27} lh={31} w={800} numberOfLines={2}>
          {v.name}
        </T>
        <T size={15} w={600}>
          {[v.area, v.city].filter(Boolean).join(', ')}
        </T>
      </View>
      <View style={styles.figures}>
        {figures.map(([a, b]) => (
          <View key={b} style={styles.figure}>
            <T size={21} lh={26} w={800} color={vn.navy} numberOfLines={1} adjustsFontSizeToFit>
              {a}
            </T>
            <T size={13.5} lh={18} w={500} color={vn.muted}>
              {b}
            </T>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, overflow: 'hidden', backgroundColor: vn.white },
  outlined: { borderWidth: 1, borderColor: vn.line },
  top: { height: PHOTO_H, justifyContent: 'flex-end', paddingHorizontal: 18, paddingBottom: 14, backgroundColor: vn.navy },
  figures: { flexDirection: 'row', gap: 10, paddingHorizontal: 18, paddingVertical: 16 },
  figure: { flex: 1, minWidth: 0 },
});
