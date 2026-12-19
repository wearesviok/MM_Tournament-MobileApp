import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState, type ComponentProps, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { SKILL_LEVELS, type SkillLevel } from '@/components/ui/SkillLevel';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import { T } from '@/screens/onboarding/kit';
import type { Denied, Done } from '@/services/challengeRules';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { ch, fontFamily } from '@/theme';
import { Heavy } from './ChallengeSheet';
import { MyAvatar } from '@/components/ui/MyAvatar';
import { Crest } from './Crest';

/**
 * Shared parts of the Players, Open and Fitness challenge pages, taken from the Team challenge page
 * (TeamChallengesScreen) so all four categories look the same.
 */
export const PAD = 18;
export type Icon = ComponentProps<typeof Ionicons>['name'];
export const BAR = { bar: true, lift: 72 } as const;
export const BAD = { ...BAR, alert: true, ms: 5000 } as const;
const fixOf = (d: Denied) => (d.code === 'verify' ? ('/profile/details' as const) : d.code === 'guardian' ? ('/profile/guardian' as const) : null);
export const goBack = (to: '/challenges' | '/challenge/team' | '/challenge/players' | '/challenge/open' | '/challenge/fitness' = '/challenges') => (router.canGoBack() ? router.back() : router.replace(to));

/** White rounded header with a back button, the scrolling page, and the dock or a fixed footer. */
export function Page({
  title,
  sub,
  onBack,
  steps,
  footer,
  floating,
  bottom,
  children,
  backLabel = 'Back',
}: {
  title: string;
  sub?: string;
  onBack?: () => void;
  /** Form steps: [current, total]. */
  steps?: [number, number];
  /** Fixed bottom bar in place of the dock. */
  footer?: ReactNode;
  /** One button floating above the dock. */
  floating?: ReactNode;
  /** The page's main button (BottomBar) in place of the dock, with nothing behind it. */
  bottom?: ReactNode;
  children: ReactNode;
  backLabel?: string;
}) {
  const insets = useSafeAreaInsets();
  const dock = useTabBarSpace();
  return (
    <View style={s.root}>
      <StatusBar style="dark" />
      <View style={[s.header, { paddingTop: insets.top + 20 }]}>
        <View style={s.titleRow}>
          <Pressable onPress={onBack ?? (() => goBack())} accessibilityRole="button" accessibilityLabel={backLabel} style={s.back} hitSlop={4}>
            <Ionicons name="arrow-back" size={24} color={ch.text} />
          </Pressable>
          <View style={s.flex}>
            <Heavy size={28} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
              {title}
            </Heavy>
            {!!sub && (
              <T size={13} w={500} color={ch.muted} numberOfLines={1}>
                {sub}
              </T>
            )}
          </View>
        </View>
        {steps && (
          <View style={s.steps} accessibilityRole="progressbar" accessibilityLabel={`Step ${steps[0]} of ${steps[1]}`}>
            {Array.from({ length: steps[1] }, (_, i) => (
              <View key={i} style={[s.step, i < steps[0] && s.stepOn]} />
            ))}
          </View>
        )}
      </View>
      <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={s.flex}
          contentContainerStyle={[s.body, { paddingBottom: bottom ? 112 : footer ? 24 : dock + (floating ? 76 : 12) }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
        {footer && <View style={[s.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>{footer}</View>}
      </KeyboardAvoidingView>
      {floating && (
        <View style={[s.floating, { bottom: dock }]} pointerEvents="box-none">
          {floating}
        </View>
      )}
      {bottom}
      {!footer && !bottom && <AppDock />}
    </View>
  );
}

export function Section({ title, right, children, gap = 12 }: { title: string; right?: ReactNode; children: ReactNode; gap?: number }) {
  return (
    <View style={{ gap }}>
      <View style={s.sectionRow}>
        <Heavy size={22} accessibilityRole="header" style={s.flex}>
          {title}
        </Heavy>
        {right}
      </View>
      {children}
    </View>
  );
}
export const Muted = ({ children, size = 13, center }: { children: ReactNode; size?: number; center?: boolean }) => (
  <T size={size} w={500} color={ch.muted} align={center ? 'center' : undefined}>
    {children}
  </T>
);
export const Caps = ({ children }: { children: ReactNode }) => (
  <T size={12} w={700} color={ch.muted} em={0.08} upper>
    {children}
  </T>
);
export function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <View style={s.field}>
      <Caps>{label}</Caps>
      {children}
      {!!error && (
        <T size={13} w={600} color={ch.danger} accessibilityLiveRegion="polite">
          {error}
        </T>
      )}
    </View>
  );
}
export function Input({ error, style, multiline, ...p }: TextInputProps & { error?: boolean }) {
  return <TextInput placeholderTextColor={ch.muted} multiline={multiline} {...p} style={[s.input, multiline && s.area, error && s.inputErr, style]} />;
}
export function Search({ value, onChange, placeholder }: { value: string; onChange: (t: string) => void; placeholder: string }) {
  return (
    <View style={s.search}>
      <Ionicons name="search-outline" size={20} color={ch.muted} />
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={ch.muted} accessibilityLabel={placeholder} autoCorrect={false} returnKeyType="search" style={s.searchInput} />
      {!!value && (
        <Pressable onPress={() => onChange('')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Clear search text">
          <Ionicons name="close-circle" size={18} color={ch.muted} />
        </Pressable>
      )}
    </View>
  );
}

/** White card; children are separated by hairlines. */
export function Rows({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const list = (Array.isArray(children) ? children.flat() : [children]).filter(Boolean);
  return (
    <View style={[s.card, style]}>
      {list.map((c, i) => (
        <View key={i} style={i > 0 && s.divider}>
          {c}
        </View>
      ))}
    </View>
  );
}
export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.card, s.cardPad, style]}>{children}</View>;
export const Navy = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.navy, style]}>{children}</View>;

/** One 68 pt row: something on the left, two lines, something on the right. */
export function Row({ left, title, verified, sub, right, aside, onPress, a11y, sub2, on }: { left?: ReactNode; title: string; verified?: boolean; sub?: string; sub2?: ReactNode; right?: ReactNode; /** A button of its own beside a row that opens something. */ aside?: ReactNode; onPress?: () => void; a11y?: string; on?: boolean }) {
  const inner = (
    <>
      {left}
      <View style={s.flex}>
        <View style={s.nameRow}>
          <T size={16} w={700} color={ch.text} numberOfLines={2} style={s.shrink}>
            {title}
          </T>
          {verified && <Verified />}
        </View>
        {!!sub && (
          <T size={13} w={500} color={ch.muted} numberOfLines={2}>
            {sub}
          </T>
        )}
        {sub2}
      </View>
      {right}
    </>
  );
  const main = onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y ?? [title, sub].filter(Boolean).join(', ')} style={({ pressed }) => [s.row, !!aside && s.flex, on && s.rowOn, pressed && s.pressed]}>
      {inner}
    </Pressable>
  ) : (
    <View style={[s.row, !!aside && s.flex]}>{inner}</View>
  );
  return aside ? (
    <View style={s.withAside}>
      {main}
      {aside}
    </View>
  ) : (
    main
  );
}
export const Verified = ({ size = 16 }: { size?: number }) => (
  <View role="img" accessibilityLabel="Verified">
    <Ionicons name="checkmark-circle" size={size} color={ch.blueMain} />
  </View>
);
export const IconDot = ({ icon }: { icon: Icon }) => (
  <View style={s.iconDot}>
    <Ionicons name={icon} size={20} color={ch.text} />
  </View>
);
export const Chevron = ({ color = ch.muted }: { color?: string }) => <Ionicons name="chevron-forward" size={18} color={color} />;
export const InfoRow = ({ icon, title, sub, action, onAction }: { icon: Icon; title: string; sub?: string; action?: string; onAction?: () => void }) => (
  <Row left={<IconDot icon={icon} />} title={title} sub={sub} right={action ? <Btn small kind="grey" label={action} onPress={onAction} a11y={`${action}: ${title}`} /> : undefined} />
);

export type PillTone = 'wait' | 'ok' | 'info' | 'bad' | 'plain' | 'lime';
const PILL: Record<PillTone, [string, string]> = { wait: [ch.waitingBg, ch.waitingFg], ok: [ch.greenTint, ch.greenText], info: [ch.blueTint, ch.blueText], bad: [ch.lostBg, ch.lostFg], plain: [ch.drawBg, ch.drawFg], lime: [ch.neon, ch.navy] };
export function Pill({ label, tone = 'plain' }: { label: string; tone?: PillTone }) {
  return (
    <View style={[s.pill, { backgroundColor: PILL[tone][0] }]}>
      <T size={12} w={700} color={PILL[tone][1]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {label}
      </T>
    </View>
  );
}
export function Level({ level, dark }: { level: SkillLevel | 'any'; dark?: boolean }) {
  const l = SKILL_LEVELS.find((x) => x.id === level);
  return (
    <View style={[s.level, dark ? s.levelDark : { backgroundColor: l?.bg ?? ch.drawBg }]}>
      <T size={11} w={800} color={dark ? ch.white : (l?.fg ?? ch.drawFg)} numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {l?.label ?? 'Any level'}
      </T>
    </View>
  );
}

type Kind = 'lime' | 'navy' | 'grey' | 'danger' | 'text';
const KIND: Record<Kind, [string, string]> = { lime: [ch.neon, ch.navy], navy: [ch.navy, ch.white], grey: [ch.grey, ch.text], danger: [ch.white, ch.danger], text: ['transparent', ch.text] };
export function Btn({ label, onPress, kind = 'lime', small, flex, disabled, busy, icon, a11y, shadow }: { label: string; onPress?: () => void; kind?: Kind; small?: boolean; flex?: boolean; disabled?: boolean; busy?: boolean; icon?: Icon; a11y?: string; /** Floats over the page. */ shadow?: boolean }) {
  const [bg, fg] = KIND[kind];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      hitSlop={small ? 5 : 0}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      style={({ pressed }) => [small ? s.btnS : s.btn, { backgroundColor: bg }, shadow && s.lifted, kind === 'danger' && s.danger, kind === 'text' && s.btnText, flex && s.flex, (disabled || busy) && s.off, pressed && s.pressed]}
    >
      {icon && <Ionicons name={icon} size={small ? 16 : 20} color={fg} />}
      <T size={small ? 13 : 17} w={800} color={fg} numberOfLines={1} maxFontSizeMultiplier={1.2} style={kind === 'text' && s.underline}>
        {busy ? 'Please wait' : label}
      </T>
    </Pressable>
  );
}
export function RoundBtn({ icon, label, onPress, kind = 'grey', disabled }: { icon: Icon; label: string; onPress: () => void; kind?: Kind; disabled?: boolean }) {
  const [bg, fg] = KIND[kind];
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} style={({ pressed }) => [s.round, { backgroundColor: bg }, disabled && s.off, pressed && s.pressed]}>
      <Ionicons name={icon} size={22} color={fg} />
    </Pressable>
  );
}

/** Sideways chips that reach the screen edges. */
export const ChipRow = ({ children }: { children: ReactNode }) => (
  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.chips} keyboardShouldPersistTaps="handled">
    {children}
  </ScrollView>
);
export const Wrap = ({ children }: { children: ReactNode }) => <View style={s.wrap}>{children}</View>;
export function Choice({ label, on, onPress, sub }: { label: string; on: boolean; onPress: () => void; sub?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={sub ? `${sub}, ${label}` : label} hitSlop={2} style={[s.choice, !!sub && s.choice2, on && s.choiceOn]}>
      {!!sub && (
        <T size={11} w={700} color={on ? ch.neon : ch.muted} maxFontSizeMultiplier={1.1}>
          {sub}
        </T>
      )}
      <T size={sub ? 15 : 14} w={700} color={on ? ch.white : ch.text} numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
}
export function Seg<K extends string>({ items, value, onChange, label }: { items: { key: K; label: string; count?: number }[]; value: K; onChange: (k: K) => void; label: string }) {
  const { width } = useWindowDimensions();
  const size = items.length > 3 ? (width < 375 ? 12 : 13) : 14;
  return (
    <View style={s.seg} accessibilityRole="tablist" accessibilityLabel={label}>
      {items.map((i) => {
        const on = i.key === value;
        // Wider words get more room, so four tabs fit at 360.
        return (
          <Pressable key={i.key} onPress={() => onChange(i.key)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={i.count ? `${i.label}, ${i.count} waiting` : i.label} style={[s.segItem, { flexGrow: i.label.length + 3 }, on && s.segOn]}>
            <T size={size} w={700} color={on ? ch.white : ch.text} numberOfLines={1} maxFontSizeMultiplier={1.1}>
              {i.label}
            </T>
            {!!i.count && <View style={s.segDot} />}
          </Pressable>
        );
      })}
    </View>
  );
}
/** A filter chip that opens a sheet of options. `null` = the "any" option. */
export function Pick<V extends string>({ any, title, value, options, onChange }: { any: string; title: string; value: V | undefined; options: { v: V; label: string }[]; onChange: (v: V | undefined) => void }) {
  const [open, setOpen] = useState(false);
  const now = options.find((o) => o.v === value);
  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={`${title}: ${now?.label ?? any}`} hitSlop={4} style={[s.filter, !!now && s.filterOn]}>
        <T size={13} w={700} color={ch.text} numberOfLines={1}>
          {now?.label ?? any}
        </T>
        <Ionicons name="chevron-down" size={14} color={ch.text} />
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} title={title}>
        <Rows>
          {[{ v: undefined, label: any }, ...options].map((o) => (
            <Radio
              key={o.label}
              title={o.label}
              on={o.v === value}
              onPress={() => {
                onChange(o.v as V | undefined);
                setOpen(false);
              }}
            />
          ))}
        </Rows>
      </Sheet>
    </>
  );
}
export function Radio({ title, sub, on, onPress, left, check, disabled }: { title: string; sub?: string; on: boolean; onPress: () => void; left?: ReactNode; /** Several can be on. */ check?: boolean; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole={check ? 'checkbox' : 'radio'} accessibilityState={{ checked: on, disabled: !!disabled }} accessibilityLabel={sub ? `${title}, ${sub}` : title} style={[s.row, disabled && s.off]}>
      {left}
      <View style={s.flex}>
        <T size={16} w={700} color={ch.text} numberOfLines={2}>
          {title}
        </T>
        {!!sub && <Muted>{sub}</Muted>}
      </View>
      <Ionicons name={check ? (on ? 'checkbox' : 'square-outline') : on ? 'radio-button-on' : 'radio-button-off'} size={24} color={on ? ch.navy : ch.dash} />
    </Pressable>
  );
}
export function Stepper({ title, sub, value, text, onChange, min, max, step = 1 }: { title: string; sub?: string; value: number; text?: string; onChange: (n: number) => void; min: number; max: number; step?: number }) {
  return (
    <View style={s.row}>
      <View style={s.flex}>
        <T size={16} w={700} color={ch.text}>
          {title}
        </T>
        {!!sub && <Muted>{sub}</Muted>}
      </View>
      <RoundBtn icon="remove" label={`Less: ${title}`} onPress={() => onChange(Math.max(min, value - step))} disabled={value <= min} />
      <T size={text && text.length > 4 ? 18 : 24} w={800} color={ch.text} align="center" style={s.stepVal} accessibilityLabel={`${title}: ${text ?? value}`}>
        {text ?? value}
      </T>
      <RoundBtn icon="add" label={`More: ${title}`} kind="navy" onPress={() => onChange(Math.min(max, value + step))} disabled={value >= max} />
    </View>
  );
}

/** Lime progress line; on navy by default. `pct` 0-100. */
export function Bar({ pct, h = 10, light, label }: { pct: number; h?: number; light?: boolean; label: string }) {
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }} style={[s.bar, { height: h, borderRadius: h / 2 }, light && s.barLight]}>
      {pct > 0 && <View style={[s.barFill, { width: `${Math.min(100, Math.max(0, pct))}%`, borderRadius: h / 2 }, light && s.barFillLight]} />}
    </View>
  );
}

export function Sheet({ visible, onClose, title, children, footer, denied }: { visible: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; denied?: Denied | null }) {
  const fix = denied ? fixOf(denied) : null;
  const { height } = useWindowDimensions();
  return (
    <BottomSheet visible={visible} onClose={onClose} hideClose swipeToClose scrimColor={ch.overlay} sheetStyle={[s.sheet, { maxHeight: height * 0.9 }]} handleStyle={s.handle} accessibilityLabel={title}>
      <View style={s.sheetHead}>
        <Heavy size={22} accessibilityRole="header" numberOfLines={2} style={s.flex}>
          {title}
        </Heavy>
        <RoundBtn icon="close" label={`Close ${title}`} onPress={onClose} />
      </View>
      <ScrollView style={s.sheetBody} contentContainerStyle={s.sheetIn} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {denied && (
        <View style={s.denied} accessibilityLiveRegion="assertive" role="alert">
          <T size={14} w={700} color={ch.red}>
            {denied.message}
          </T>
          {fix && <Btn small kind="text" label="Open my details" onPress={() => (onClose(), router.push(fix))} />}
        </View>
      )}
      {footer && <View style={s.sheetFoot}>{footer}</View>}
    </BottomSheet>
  );
}
export function Confirm({ ask, onClose }: { ask: { title: string; text: string; yes: string; run: () => void } | null; onClose: () => void }) {
  // Keeps its words while it slides away.
  const [shown, setShown] = useState(ask);
  if (ask && ask !== shown) setShown(ask);
  return (
    <Sheet
      visible={!!ask}
      onClose={onClose}
      title={shown?.title ?? ''}
      footer={
        <View style={s.two}>
          <Btn label="Keep it" kind="grey" flex onPress={onClose} />
          <Btn
            label={shown?.yes ?? ''}
            kind="danger"
            flex
            onPress={() => {
              onClose();
              shown?.run();
            }}
          />
        </View>
      }
    >
      <T size={15} w={500} color={ch.text}>
        {shown?.text}
      </T>
    </Sheet>
  );
}

export function Empty({ icon, title, text, action, onAction }: { icon: Icon; title: string; text: string; action?: string; onAction?: () => void }) {
  return (
    <View style={[s.card, s.empty]}>
      <IconDot icon={icon} />
      <T size={16} w={800} color={ch.text} align="center">
        {title}
      </T>
      <Muted size={14} center>
        {text}
      </Muted>
      {action && <Btn small kind="navy" label={action} onPress={onAction} />}
    </View>
  );
}
/** A person's round picture; the signed-in player gets their own photo, the same one as everywhere else. */
export function Person({ id, name, initials, size = 44 }: { id: string; name: string; initials: string; size?: number }) {
  const { user } = useSession();
  return user && user.id === id ? <MyAvatar user={user} size={size} /> : <Crest id={id} name={name} initials={initials} size={size} />;
}
/** Development only: plays the other person's part. Never rendered in a release. */
export function DevReply({ text, actions }: { text: string; actions: { label: string; onPress: () => void }[] }) {
  if (!__DEV__) return null;
  return (
    <View style={s.dev}>
      <T size={12} w={700} color={ch.muted}>
        Development only. {text}
      </T>
      <View style={s.wrap}>
        {actions.map((a) => (
          <Btn key={a.label} small kind="grey" label={a.label} onPress={a.onPress} />
        ))}
      </View>
    </View>
  );
}

/** Runs a service call once at a time; a refusal shows its reason (with the way to fix it). `inline`: give `denied` to the open Sheet instead, since a message on the page would be behind it. */
export function useRun({ inline }: { inline?: boolean } = {}) {
  const [denied, setDenied] = useState<Denied | null>(null);
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const refuse = useCallback(
    (d: Denied) => {
      setDenied(d);
      if (inline) return;
      const fix = fixOf(d);
      toast.show(d.message, fix ? { label: 'Open', onPress: () => router.push(fix) } : undefined, BAD);
    },
    [toast, inline],
  );
  const run = useCallback(
    async <R,>(key: string, p: () => Promise<Done<R>>, ok?: (row: R) => void, say?: string) => {
      setBusy(key);
      setDenied(null);
      try {
        const r = await p();
        if (!r.ok) return refuse(r);
        if (say) toast.show(say, undefined, BAR);
        ok?.(r.row);
      } catch {
        refuse({ ok: false, code: 'changed', message: 'Something went wrong. Try again.' });
      } finally {
        setBusy(null);
      }
    },
    [refuse, toast],
  );
  return { busy, run, refuse, denied };
}

export const s = StyleSheet.create({
  withAside: { flexDirection: 'row', alignItems: 'center', paddingRight: 14 },
  lifted: { boxShadow: ch.cardShadow },
  root: { flex: 1, backgroundColor: ch.page },
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  header: { backgroundColor: ch.header, paddingHorizontal: PAD, paddingBottom: 18, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, boxShadow: ch.shadow, zIndex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  back: { width: 48, height: 48, borderRadius: 24, backgroundColor: ch.grey, alignItems: 'center', justifyContent: 'center' },
  steps: { flexDirection: 'row', gap: 6, marginTop: 16 },
  step: { flex: 1, height: 6, borderRadius: 3, backgroundColor: ch.grey },
  stepOn: { backgroundColor: ch.navy },
  body: { paddingHorizontal: PAD, paddingTop: 20, gap: 22, flexGrow: 1 },
  footer: { flexDirection: 'row', gap: 10, paddingHorizontal: PAD, paddingTop: 12, backgroundColor: ch.white, borderTopWidth: 1, borderTopColor: ch.border },
  floating: { position: 'absolute', left: PAD, right: PAD },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 30 },
  field: { gap: 8 },
  denied: { paddingHorizontal: PAD, paddingTop: 10, gap: 4 },
  input: { minHeight: 52, borderRadius: 14, borderWidth: 1.5, borderColor: ch.border, backgroundColor: ch.white, paddingHorizontal: 14, paddingVertical: 12, fontFamily: fontFamily.bodySemiBold, fontSize: 16, color: ch.text, outlineWidth: 0 },
  area: { minHeight: 88, textAlignVertical: 'top' },
  inputErr: { borderColor: ch.danger },
  search: { height: 52, borderRadius: 26, backgroundColor: ch.card, borderWidth: 1, borderColor: ch.border, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16 },
  searchInput: { flex: 1, minWidth: 0, fontFamily: fontFamily.bodySemiBold, fontSize: 16, color: ch.text, outlineWidth: 0, paddingVertical: 8 },
  card: { backgroundColor: ch.card, borderRadius: 16, borderWidth: 1, borderColor: ch.border, overflow: 'hidden' },
  cardPad: { padding: 16, gap: 10 },
  navy: { backgroundColor: ch.navy, borderRadius: 20, padding: 18, gap: 10 },
  divider: { borderTopWidth: 1, borderTopColor: ch.rowDivider },
  row: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  rowOn: { backgroundColor: ch.newRow },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  pressed: { opacity: 0.75 },
  iconDot: { width: 40, height: 40, borderRadius: 20, backgroundColor: ch.grey, alignItems: 'center', justifyContent: 'center' },
  pill: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, maxWidth: 140 },
  level: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' },
  levelDark: { borderWidth: 1, borderColor: ch.mutedOnNavy },
  btn: { minHeight: 54, borderRadius: 27, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  btnS: { minHeight: 36, borderRadius: 18, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  btnText: { paddingHorizontal: 0 },
  danger: { borderWidth: 1.5, borderColor: ch.alertBorder },
  underline: { textDecorationLine: 'underline' },
  off: { opacity: 0.45 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  bleed: { marginHorizontal: -PAD, flexGrow: 0 },
  chips: { paddingHorizontal: PAD, gap: 8, alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { minHeight: 40, borderRadius: 20, paddingHorizontal: 16, justifyContent: 'center', backgroundColor: ch.white, borderWidth: 1.5, borderColor: ch.border },
  choice2: { minHeight: 54, borderRadius: 16 },
  choiceOn: { backgroundColor: ch.navy, borderColor: ch.navy },
  seg: { flexDirection: 'row', backgroundColor: ch.segTrack, borderRadius: 24, padding: 4 },
  segItem: { flexBasis: 0, minHeight: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2, flexDirection: 'row', gap: 4 },
  segOn: { backgroundColor: ch.navy, boxShadow: ch.segShadow },
  segDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: ch.dot },
  filter: { minHeight: 36, borderRadius: 18, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: ch.grey, borderWidth: 1.5, borderColor: 'transparent' },
  filterOn: { borderColor: ch.navy },
  stepVal: { minWidth: 48 },
  bar: { backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' },
  barLight: { backgroundColor: ch.grey },
  barFill: { height: '100%', backgroundColor: ch.neon },
  // Lime alone is too faint on white, so the light version has a navy edge.
  barFillLight: { borderWidth: 1.5, borderColor: ch.navy },
  sheet: { backgroundColor: ch.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 0 },
  handle: { backgroundColor: ch.scrollbar },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: PAD, paddingBottom: 12 },
  sheetBody: { flexGrow: 0, flexShrink: 1 },
  sheetIn: { paddingHorizontal: PAD, paddingBottom: 16, gap: 18 },
  sheetFoot: { paddingHorizontal: PAD, paddingTop: 8 },
  two: { flexDirection: 'row', gap: 10 },
  empty: { alignItems: 'center', padding: 22, gap: 8 },
  dev: { gap: 8, borderWidth: 1.5, borderStyle: 'dashed', borderColor: ch.dash, borderRadius: 16, padding: 12 },
});
