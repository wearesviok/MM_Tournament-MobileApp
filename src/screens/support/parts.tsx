import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import type { SupportAbout, SupportStatus } from '@/organise/types';
import { T } from '@/screens/onboarding/kit';
import { fk } from '@/screens/organise/flowKit';
import { useOnNotification } from '@/services/notifyCenter';
import { refreshSupportUnread, useSupportUnread } from '@/services/support';
import { useSession } from '@/state/session';
import { SUPPORT_STATUS } from '@/support/config';

type Icon = keyof typeof Ionicons.glyphMap;

/** Sent · Replied · Closed: a word on a tint, read out as "Status: …". */
export function SupportStatusPill({ s }: { s: SupportStatus }) {
  const p = SUPPORT_STATUS[s];
  return (
    <View style={[st.pill, { backgroundColor: p.bg }]} accessible accessibilityLabel={`Status: ${p.label}`}>
      <T size={11.5} w={800} color={p.fg} numberOfLines={1}>
        {p.label}
      </T>
    </View>
  );
}

/** 40 pt rounded tile with an icon. */
export function IconTile({ icon, size = 40 }: { icon: Icon; size?: number }) {
  return (
    <View style={[st.tile, { width: size, height: size, borderRadius: size * 0.3 }]}>
      <Ionicons name={icon} size={size * 0.5} color={fk.navy} />
    </View>
  );
}

/** A tappable row: tile, title, line, optional trailing (pill) and chevron. */
export function NavRow({
  icon,
  title,
  line,
  trailing,
  onPress,
  a11y,
  divider,
}: {
  icon?: Icon;
  title: string;
  line: string;
  trailing?: ReactNode;
  onPress: () => void;
  a11y?: string;
  divider?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? `${title}. ${line}`}
      style={({ pressed }) => [st.row, divider && st.divider, pressed && { opacity: 0.7 }]}
    >
      {icon ? <IconTile icon={icon} /> : null}
      <View style={st.flex}>
        <T size={15} w={800} color={fk.navy} numberOfLines={1}>
          {title}
        </T>
        <T size={13} w={500} color={fk.meta} numberOfLines={2} lh={17}>
          {line}
        </T>
      </View>
      {trailing}
      <Ionicons name="chevron-forward" size={18} color={fk.label} />
    </Pressable>
  );
}

/** Profile › Help & support: the last row, for everyone. A blue pill counts support replies not read yet. */
export function ProfileSupportRow() {
  const { user, isGuest } = useSession();
  const signedIn = !!user && !isGuest;
  const replies = useSupportUnread();
  useFocusEffect(
    useCallback(() => {
      if (signedIn) refreshSupportUnread();
    }, [signedIn]),
  );
  useOnNotification(
    useCallback(() => {
      if (signedIn) refreshSupportUnread();
    }, [signedIn]),
  );
  const n = signedIn ? replies : 0;
  const label = `${n} ${n === 1 ? 'reply' : 'replies'}`;
  return (
    <View style={st.card}>
      <NavRow
        icon="help-buoy-outline"
        title="Help & support"
        line="Questions and problems"
        a11y={`Help & support. Questions and problems${n ? `. ${label} not read` : ''}`}
        onPress={() => router.push('/support')}
        trailing={
          n ? (
            <View style={[st.pill, st.replyPill]}>
              <T size={11.5} w={800} color={fk.blue} numberOfLines={1}>
                {label}
              </T>
            </View>
          ) : null
        }
      />
    </View>
  );
}

/** Opens the support form about something: Topic = Tournaments & matches, About = it. */
export const getHelpAbout = (about: SupportAbout) =>
  router.push({ pathname: '/support/new', params: { topic: 'tournament', aboutType: about.type, aboutId: about.id, aboutLabel: about.label } });

/**
 * The "⋯" button for a screen header, with "Get help" (and any extra items). `light` for navy headers.
 */
export function HeaderMenu({ about, items = [], light }: { about: SupportAbout; items?: { icon: Icon; label: string; onPress: () => void }[]; light?: boolean }) {
  const [open, setOpen] = useState(false);
  const all = [...items, { icon: 'help-buoy-outline' as Icon, label: 'Get help', onPress: () => getHelpAbout(about) }];
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="More options"
        hitSlop={6}
        style={({ pressed }) => [st.menuBtn, light && st.menuBtnLight, pressed && { opacity: 0.7 }]}
      >
        <Ionicons name="ellipsis-horizontal" size={20} color={light ? fk.white : fk.navy} />
      </Pressable>
      <BottomSheet visible={open} onClose={() => setOpen(false)} accessibilityLabel="More options">
        <View style={st.menu}>
          {all.map((it, i) => (
            <Pressable
              key={it.label}
              onPress={() => {
                setOpen(false);
                it.onPress();
              }}
              accessibilityRole="button"
              style={({ pressed }) => [st.menuRow, i > 0 && st.divider, pressed && { opacity: 0.7 }]}
            >
              <IconTile icon={it.icon} size={36} />
              <T size={15} w={800} color={fk.navy} style={st.flex}>
                {it.label}
              </T>
            </Pressable>
          ))}
        </View>
      </BottomSheet>
    </>
  );
}

const st = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  card: { backgroundColor: fk.white, borderWidth: 1.5, borderColor: '#E3E8F2', borderRadius: 18, paddingHorizontal: 14 },
  row: { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  divider: { borderTopWidth: 1, borderTopColor: '#EEF1F6' },
  tile: { backgroundColor: '#EEF2FB', alignItems: 'center', justifyContent: 'center' },
  pill: { minHeight: 24, paddingHorizontal: 10, borderRadius: 12, justifyContent: 'center' },
  replyPill: { backgroundColor: '#E9EFFD' },
  menuBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#ECEFF5', alignItems: 'center', justifyContent: 'center' },
  menuBtnLight: { backgroundColor: 'rgba(255,255,255,0.14)' },
  menu: { paddingBottom: 8 },
  menuRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
});
