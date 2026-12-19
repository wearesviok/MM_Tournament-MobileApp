import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { flag, searchCountries, type Country } from '@/data/countries';
import { fontFamily, ob } from '@/theme';
import { T } from './kit';

const ROW = 52;

/** Pick the country of the mobile number: search by name or code, India first. */
export function CountrySheet({ visible, selected, onPick, onClose }: { visible: boolean; selected: Country; onPick: (c: Country) => void; onClose: () => void }) {
  const { height } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const list = useMemo(() => searchCountries(query), [query]);
  const close = () => {
    setQuery('');
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={close} title="Country">
      {/* Tall enough for the list to stay visible above the keyboard. */}
      <View style={{ height: Math.round(height * 0.72) }}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search country or code"
          placeholderTextColor={ob.kicker}
          autoCorrect={false}
          accessibilityLabel="Search country or code"
          style={styles.search}
        />
        <FlatList
          style={styles.list}
          data={list}
          keyExtractor={(c) => c.iso}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          initialNumToRender={14}
          getItemLayout={(_, index) => ({ length: ROW, offset: ROW * index, index })}
          ListEmptyComponent={
            <T size={15} color={ob.kicker} align="center" style={styles.empty}>
              No country found
            </T>
          }
          renderItem={({ item }) => {
            const on = item.iso === selected.iso;
            return (
              <Pressable
                onPress={() => {
                  onPick(item);
                  close();
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${item.name}, plus ${item.dial}`}
                style={[styles.row, on && styles.rowOn]}
              >
                <T size={22} color={ob.ink} align="center" style={styles.flag}>
                  {flag(item.iso)}
                </T>
                <T size={16} w={on ? 800 : 600} color={ob.ink} numberOfLines={1} style={styles.name}>
                  {item.name}
                </T>
                <T size={16} w={700} color={ob.ink}>
                  +{item.dial}
                </T>
              </Pressable>
            );
          }}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  search: {
    outlineWidth: 0,
    height: 48,
    flexShrink: 0,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: ob.disabled,
    paddingHorizontal: 14,
    marginBottom: 8,
    fontFamily: fontFamily.bodySemiBold,
    fontSize: 16,
    color: ob.ink,
  },
  row: { height: ROW, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8, borderRadius: 12 },
  rowOn: { backgroundColor: ob.cool },
  list: { flex: 1 },
  flag: { width: 32 },
  name: { flex: 1, minWidth: 0 },
  empty: { marginTop: 24 },
});
