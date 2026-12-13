import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { memo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type AccessibilityActionEvent } from 'react-native';
import { UserBadge, type BadgeUser } from '@/components/ui/UserBadge';
import { initialsColorOn, sportBadgeImage, sportLabel, TIER_STYLE, type BadgeTier } from '@/config/squad';
import { T } from '@/screens/onboarding/kit';
import { tiersSpoken } from '@/squad/tiers';
import { fontFamily } from '@/theme';
import { sq } from './kit';

/** Card colours from the approved Squad canvas. */
export const card = {
  ink: '#0B1C46',
  muted: '#5B6A94',
  faint: '#A9B3D1',
  border: '#E1E6F0',
  lime: '#D7FF00',
  navy: '#0B1633',
  green: '#15803D',
  grey: '#9AA3BC',
  red: '#C8323B',
} as const;

export type CardBadge = { sport: string; tier: BadgeTier };

/** The round action on the right. Each kind has its own look; the label is what a screen reader says. */
export type CardActionKind = 'connect' | 'join' | 'accept' | 'open' | 'invited' | 'sent' | 'connected' | 'member' | 'locked' | 'remove' | 'captain' | 'message';
export type CardAction = { kind: CardActionKind; label: string; onPress: () => void; busy?: boolean };

const ACTION: Record<CardActionKind, { bg: string; fg: string; icon: keyof typeof Ionicons.glyphMap }> = {
  connect: { bg: card.navy, fg: card.lime, icon: 'person-add' },
  join: { bg: card.navy, fg: card.lime, icon: 'enter-outline' },
  // Someone asked to connect: lime so it stands out from Connect.
  accept: { bg: card.lime, fg: card.navy, icon: 'checkmark' },
  open: { bg: card.navy, fg: card.lime, icon: 'chevron-forward' },
  invited: { bg: card.navy, fg: card.lime, icon: 'mail-unread-outline' },
  sent: { bg: '#FEF3C7', fg: '#B45309', icon: 'time-outline' },
  connected: { bg: '#DCFCE7', fg: card.green, icon: 'checkmark' },
  member: { bg: '#DCFCE7', fg: card.green, icon: 'checkmark' },
  locked: { bg: '#ECEFF5', fg: card.grey, icon: 'lock-closed' },
  remove: { bg: '#FDECEC', fg: card.red, icon: 'close' },
  captain: { bg: card.lime, fg: card.navy, icon: 'star' },
  message: { bg: card.navy, fg: card.lime, icon: 'chatbubble-ellipses' },
};

/** Who the card is about: a person (their badge) or a squad (logo, else initials on the squad colour). */
export type CardWho = { kind: 'person'; user: BadgeUser } | { kind: 'squad'; name: string; initials: string; color: string; logo: string | null };

export type SquadCardProps = {
  who: CardWho;
  name: string;
  /** Up to 3, in order (gold, silver, bronze, then grey). Squads: one lime badge for the squad's sport. */
  badges: CardBadge[];
  /** Second line: sport · role · place. */
  sub: string;
  /** Third line, after a dot: "Available", "Looking for players · 9/16", "2 join requests"… */
  status: { text: string; color: string };
  /** A number shows the rank; null shows "–"; undefined leaves the column blank. */
  rank?: number | null;
  wins: number;
  points: number;
  onOpen: () => void;
  /** Overrides the default "Open {name} · Cricket gold, Badminton silver". */
  openLabel?: string;
  action?: CardAction;
  /** Extra screen-reader actions on the open area (e.g. "Manage {name}" in the captain view). */
  extraActions?: { name: string; label: string; run: () => void }[];
  onLongPress?: () => void;
};

/**
 * The one list card in Squad: Find Players, Explore Teams, My Squads, a squad's "Captain & members" and the
 * captain's Members list. Rank · 50 pt badge with a lime ring · name + sport badges / sub / status · wins and points ·
 * one round action. The whole left part opens the profile; the action has its own label.
 */
export const SquadCard = memo(function SquadCard(p: SquadCardProps) {
  const spoken = tiersSpoken(p.badges, sportLabel);
  const openLabel = p.openLabel ?? `Open ${p.name}${spoken ? ` · ${spoken}` : ''}`;
  const top = typeof p.rank === 'number' && p.rank <= 3;
  const a = p.action ? ACTION[p.action.kind] : null;
  const onA11yAction = p.extraActions?.length ? (e: AccessibilityActionEvent) => p.extraActions!.find((x) => x.name === e.nativeEvent.actionName)?.run() : undefined;
  return (
    <View style={styles.card}>
      <T size={20} w={800} color={top ? card.ink : card.faint} style={styles.rank} align="center" accessible={false} maxFontSizeMultiplier={1}>
        {p.rank === undefined ? '' : p.rank === null ? '–' : String(p.rank)}
      </T>
      <Pressable
        onPress={p.onOpen}
        onLongPress={p.onLongPress}
        accessibilityRole="button"
        accessibilityLabel={openLabel}
        accessibilityActions={p.extraActions?.map((x) => ({ name: x.name, label: x.label }))}
        onAccessibilityAction={onA11yAction}
        style={({ pressed }) => [styles.open, pressed && styles.pressed]}
      >
        {p.who.kind === 'person' ? <UserBadge user={p.who.user} size={50} ring={{ width: 3, color: card.lime }} /> : <SquadCrest {...p.who} size={50} ring={3} />}
        <View style={styles.text}>
          <View style={styles.nameRow}>
            <T size={17} w={800} color={card.ink} numberOfLines={1} style={styles.name} maxFontSizeMultiplier={1.2}>
              {p.name}
            </T>
            {p.badges.length ? (
              <View style={styles.badges}>
                {p.badges.slice(0, 3).map((b) => (
                  <SportBadge key={b.sport} sport={b.sport} tier={b.tier} size={21} />
                ))}
              </View>
            ) : null}
          </View>
          <T size={14} w={500} color={card.muted} numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {p.sub}
          </T>
          <T size={13} w={800} color={p.status.color} numberOfLines={1} style={styles.status} maxFontSizeMultiplier={1.2}>
            ● {p.status.text}
          </T>
        </View>
      </Pressable>
      <View style={styles.score} accessible accessibilityLabel={`${p.wins} wins, ${p.points} points`}>
        <T size={24} w={800} color={card.ink} numberOfLines={1} style={styles.wins} maxFontSizeMultiplier={1}>
          {p.wins}
          <T size={11} w={700} color={card.ink} em={0.04} maxFontSizeMultiplier={1}>
            {' '}
            WIN
          </T>
        </T>
        <T size={13} w={500} color={card.muted} numberOfLines={1} maxFontSizeMultiplier={1}>
          {p.points} pts
        </T>
      </View>
      {p.action && a ? (
        <Pressable
          onPress={p.action.onPress}
          disabled={p.action.busy}
          accessibilityRole="button"
          accessibilityLabel={p.action.label}
          accessibilityState={{ busy: !!p.action.busy }}
          hitSlop={4}
          style={({ pressed }) => [styles.act, { backgroundColor: a.bg }, pressed && styles.pressed]}
        >
          {p.action.busy ? <ActivityIndicator size="small" color={a.fg} /> : <Ionicons name={a.icon} size={20} color={a.fg} />}
        </Pressable>
      ) : null}
    </View>
  );
});

/** A round sport badge image (gold / silver / bronze / lime / grey). Decorative: the card's label says the tiers. */
export function SportBadge({ sport, tier, size }: { sport: string; tier: BadgeTier; size: number }) {
  const src = sportBadgeImage(sport, tier);
  if (!src) return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: TIER_STYLE[tier].ring }} />;
  return <Image source={src} style={{ width: size, height: size, borderRadius: size / 2 }} contentFit="cover" accessible={false} />;
}

/** Squad crest as a circle: the logo, else its initials on the squad colour. */
export function SquadCrest({ name, initials, color, logo, size, ring = 0 }: { name: string; initials: string; color: string; logo: string | null; size: number; ring?: number }) {
  const box = { width: size, height: size, borderRadius: size / 2, borderWidth: ring, borderColor: card.lime, backgroundColor: color, overflow: 'hidden' as const, alignItems: 'center' as const, justifyContent: 'center' as const };
  if (logo) return <Image source={{ uri: logo }} style={box} contentFit="cover" accessibilityLabel={`${name} logo`} />;
  return (
    <View style={box} accessible={false}>
      <T size={Math.round(size * (initials.length > 2 ? 0.26 : 0.32))} w={800} color={initialsColorOn(color)} maxFontSizeMultiplier={1}>
        {initials}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingLeft: 4,
    paddingRight: 8,
    borderRadius: 18,
    backgroundColor: sq.white,
    borderWidth: 1,
    borderColor: card.border,
    boxShadow: '0px 2px 8px rgba(10,20,51,0.05)',
  },
  rank: { minWidth: 18, fontFamily: fontFamily.bodyHeavyItalic },
  open: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  pressed: { opacity: 0.85 },
  text: { flex: 1, minWidth: 0 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5, minWidth: 0 },
  name: { flexShrink: 1, minWidth: 0 },
  badges: { flexDirection: 'row', gap: 2, flexShrink: 0 },
  status: { marginTop: 1 },
  // 44 (not the canvas's 50) so "Vishnu S." + 3 badges fits on one line at 375 pt.
  score: { minWidth: 44, alignItems: 'center', flexShrink: 0 },
  wins: { fontFamily: fontFamily.bodyHeavyItalic },
  act: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
});
