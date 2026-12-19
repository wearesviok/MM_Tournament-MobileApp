import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { ac } from '@/theme';
import { AT } from './AccountText';

type Icon = ComponentProps<typeof Ionicons>['name'];

/** Round 42 pt navy button: diagonal gradient, slightly sunken, lime chevron that turns (only the chevron, 0.2 s). */
function ExpandButton({ open, link }: { open: boolean; link?: boolean }) {
  const reduced = useReducedMotion();
  const r = useSharedValue(link ? -90 : open ? 180 : 0);
  useEffect(() => {
    r.value = withTiming(link ? -90 : open ? 180 : 0, { duration: reduced ? 0 : 200 });
  }, [open, link, reduced, r]);
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value}deg` }] }));
  return (
    <View style={st.xWrap} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Svg width={42} height={42} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="xg" x1="0.08" y1="0.08" x2="0.96" y2="0.96">
            <Stop offset="0" stopColor="#0C173B" />
            <Stop offset="0.52" stopColor="#12204C" />
            <Stop offset="1" stopColor="#1C2F67" />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={42} height={42} rx={21} fill="url(#xg)" />
      </Svg>
      {/* Soft dark inner shadow at the top, drawn over the gradient. */}
      <View style={st.xInset} pointerEvents="none" />
      <Animated.View style={turn}>
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Path d="M6 9l6 6 6-6" stroke={ac.lime} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </Animated.View>
    </View>
  );
}

/** White expandable card. The whole header (at least 76 pt) toggles it and announces expanded / collapsed. */
export function ExpandCard({
  icon,
  title,
  sub,
  tag,
  open,
  onToggle,
  children,
}: {
  icon: Icon;
  title: string;
  sub: string;
  /** "3 to do": shown only while closed. */
  tag?: string | null;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <View style={st.card}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        aria-expanded={open}
        accessibilityLabel={[title, sub, !open && tag ? tag : null].filter(Boolean).join('. ')}
        style={st.head}
      >
        <View style={st.headIcon}>
          <Ionicons name={icon} size={21} color={ac.lime} />
        </View>
        <View style={st.flex}>
          <AT size={18} w={800} lh={1.2}>
            {title}
          </AT>
          <AT size={13} lh={1.25} color={ac.text2} style={st.mt2}>
            {sub}
          </AT>
        </View>
        {!open && tag ? <Tag text={tag} /> : null}
        <ExpandButton open={open} />
      </Pressable>
      {open ? <View style={st.body}>{children}</View> : null}
    </View>
  );
}

/** The same card, opening a page instead of unfolding: its chevron points right. */
export function LinkCard({ icon, title, sub, onPress }: { icon: Icon; title: string; sub: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}. ${sub}`} style={({ pressed }) => [st.card, st.head, pressed && st.rowPressed]}>
      <View style={st.headIcon}>
        <Ionicons name={icon} size={21} color={ac.lime} />
      </View>
      <View style={st.flex}>
        <AT size={18} w={800} lh={1.2}>
          {title}
        </AT>
        <AT size={13} lh={1.25} color={ac.text2} numberOfLines={1} style={st.mt2}>
          {sub}
        </AT>
      </View>
      <ExpandButton open={false} link />
    </Pressable>
  );
}

export function Tag({ text }: { text: string }) {
  return (
    <View style={st.tag}>
      <AT size={12} w={700} numberOfLines={1} maxFontSizeMultiplier={1.3}>
        {text}
      </AT>
    </View>
  );
}

/** Compact row: small navy icon, title, one short line, optional lime tag, chevron. Thin separator above. */
export function AccountRow({ icon, title, sub, tag, onPress }: { icon: Icon; title: string; sub: string; tag?: string | null; onPress: () => void }) {
  return (
    <View>
      <View style={st.sep} />
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={[title, sub, tag].filter(Boolean).join('. ')}
        style={({ pressed }) => [st.row, pressed && st.rowPressed]}
      >
        <View style={st.rowIcon}>
          <Ionicons name={icon} size={18} color={ac.lime} />
        </View>
        <View style={st.flex}>
          <AT size={15} w={700} lh={1.25}>
            {title}
          </AT>
          <AT size={13} lh={1.25} color={ac.text2} numberOfLines={1} style={st.mt1}>
            {sub}
          </AT>
        </View>
        {tag ? <Tag text={tag} /> : null}
        <Ionicons name="chevron-forward" size={18} color={ac.icon} />
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: ac.white, borderWidth: 1, borderColor: ac.border, borderRadius: 20, boxShadow: ac.card, paddingHorizontal: 14 },
  head: { minHeight: 76, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  headIcon: { width: 46, height: 46, borderRadius: 13, backgroundColor: ac.navy, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0 },
  mt1: { marginTop: 1 },
  mt2: { marginTop: 2 },
  xWrap: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', boxShadow: ac.expandDrop },
  xInset: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 21, boxShadow: ac.expandInset },
  tag: { height: 26, paddingHorizontal: 11, borderRadius: 13, backgroundColor: ac.lime, justifyContent: 'center' },
  body: { paddingBottom: 6 },
  sep: { position: 'absolute', top: 0, left: 46, right: 0, height: 1, backgroundColor: ac.border },
  row: { minHeight: 58, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowPressed: { opacity: 0.7 },
  rowIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: ac.navy, alignItems: 'center', justifyContent: 'center' },
});
