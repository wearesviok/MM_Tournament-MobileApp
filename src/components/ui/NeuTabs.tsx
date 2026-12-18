import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { PAGE_TOP_GAP } from '@/components/ui/PageTop';
import { select } from '@/screens/join/parts';
import { T } from '@/screens/onboarding/kit';
import { NavyFill } from '@/screens/squad/kit';
import { ch } from '@/theme';

const R = 20;

/** Two neumorphic cards as tabs, right under a page's top (Highlights, Messages). The chosen one is lime. */
export function NeuTabs<V extends string>({ value, onChange, items }: { value: V; onChange: (v: V) => void; items: { v: V; label: string; icon: ComponentProps<typeof Ionicons>['name']; count?: number }[] }) {
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {items.map(({ v, label, icon, count }) => {
        const on = v === value;
        const ink = on ? ch.navy : ch.white;
        return (
          <Pressable
            key={v}
            onPress={() => {
              select();
              onChange(v);
            }}
            accessibilityRole="tab"
            accessibilityLabel={count ? `${label}, ${count} unread` : label}
            accessibilityState={{ selected: on }}
            aria-selected={on}
            style={styles.tab}
          >
            {({ pressed }) => (
              <>
                {/* The fill, then the light and shade on top of it (as the Start a challenge cards). */}
                {on ? <View style={[styles.layer, styles.on]} /> : <NavyFill radius={R} />}
                <View pointerEvents="none" style={[styles.layer, { boxShadow: on ? (pressed ? ch.limePressed : ch.limeRaised) : pressed ? ch.startPressed : ch.startRaised }]} />
                <Ionicons name={icon} size={21} color={on ? ch.navy : ch.lime} />
                <T size={14.5} w={800} color={ink} numberOfLines={1} maxFontSizeMultiplier={1.1}>
                  {label}
                </T>
                {!!count && (
                  <View style={[styles.count, { backgroundColor: on ? ch.navy : ch.lime }]}>
                    <T size={12} w={800} color={on ? ch.lime : ch.navy} maxFontSizeMultiplier={1}>
                      {count}
                    </T>
                  </View>
                )}
              </>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 14, marginTop: PAGE_TOP_GAP },
  tab: { flex: 1, minHeight: 64, borderRadius: R, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  layer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: R },
  on: { backgroundColor: ch.lime },
  count: { minWidth: 21, height: 21, borderRadius: 11, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' },
});
