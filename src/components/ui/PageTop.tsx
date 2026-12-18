import { useId, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useScrollUnder } from '@/components/ui/useScrollUnder';
import { T } from '@/screens/onboarding/kit';
import { ch, fontFamily, lv } from '@/theme';

const FADE = 14;

/**
 * The part of a main page that never scrolls: the profile header (`children`), then the page's name and its short
 * line. Put it above the page's list, not in it. One component, so the spacing is the same on every page;
 * the list's first block starts PAGE_TOP_GAP below it.
 */
export const PAGE_TOP_GAP = 8;
export function PageTop({ title, about, children }: { title?: string; about?: string; children: ReactNode }) {
  const { top } = useSafeAreaInsets();
  const under = useScrollUnder();
  // Gradient ids are global on web: one per instance.
  const id = `pageTop${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View ref={under} style={[styles.box, { paddingTop: top + 12 }]}>
      {children}
      {!!title && (
        <View style={styles.name}>
          <T size={34} lh={40} color={ch.navy} accessibilityRole="header" style={styles.title}>
            {title}
          </T>
          {!!about && (
            <T size={13} w={500} color={ch.muted} style={styles.about}>
              {about}
            </T>
          )}
        </View>
      )}
      {/* The list fades out as it goes under, instead of being cut by a hard edge. */}
      <View pointerEvents="none" style={styles.fade}>
        <Svg width="100%" height={FADE}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={lv.pageTop} />
              <Stop offset="1" stopColor={lv.pageTop} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height={FADE} fill={`url(#${id})`} />
        </Svg>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { zIndex: 1, paddingBottom: 8 },
  name: { paddingHorizontal: 20, marginTop: 18 },
  title: { fontFamily: fontFamily.bodyHeavyItalic },
  about: { marginTop: 2 },
  fade: { position: 'absolute', left: 0, right: 0, bottom: -FADE, height: FADE },
});
