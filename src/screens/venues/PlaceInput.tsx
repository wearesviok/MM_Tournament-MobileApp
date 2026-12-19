import * as Location from 'expo-location';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useToast } from '@/state/toast';
import { parseCoords } from '@/venues/rules';
import { GreyButton, LineInput } from './kit';

/** The venue's place on the map: where the phone is now, or numbers copied from Google Maps. */
export function PlaceInput({ lat, lng, onChange, error }: { lat: number | null; lng: number | null; onChange: (p: { lat: number | null; lng: number | null }) => void; error?: string }) {
  const toast = useToast();
  const [text, setText] = useState(lat !== null && lng !== null ? `${lat}, ${lng}` : '');
  const [locating, setLocating] = useState(false);

  const locate = async () => {
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        toast.show('Allow location, or paste the place from Google Maps.');
        return;
      }
      const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const at = { lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) };
      onChange(at);
      setText(`${at.lat}, ${at.lng}`);
    } catch {
      toast.show('Couldn’t find where you are. Paste the place from Google Maps.');
    } finally {
      setLocating(false);
    }
  };

  return (
    <>
      <LineInput
        label="Place on the map"
        value={text}
        onChange={(t) => {
          setText(t);
          onChange(parseCoords(t) ?? { lat: null, lng: null });
        }}
        placeholder="10.0159, 76.3419"
        keyboardType="numbers-and-punctuation"
        error={error}
        hint="Stand at the venue and use your location, or paste the numbers Google Maps shows for the place."
      />
      <View style={styles.two}>
        <GreyButton style={styles.flex} icon="navigate-outline" label={locating ? 'Finding…' : 'I’m here now'} onPress={locate} disabled={locating} />
        {lat !== null && lng !== null ? <GreyButton style={styles.flex} icon="map-outline" label="See on map" onPress={() => Linking.openURL(`https://www.google.com/maps?q=${lat},${lng}`)} /> : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1, minWidth: 0 }, two: { flexDirection: 'row', gap: 16 } });
