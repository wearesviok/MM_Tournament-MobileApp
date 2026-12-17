import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentRef, ReactNode, Ref } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View, type KeyboardTypeOptions, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { select } from '@/screens/join/parts';
import { CtaRow, T } from '@/screens/onboarding/kit';
import { fontFamily } from '@/theme';

/**
 * The Organise flow's look (canvas row "Organise": TStart … TOrgStatus): white header, underline inputs, navy / lime
 * chips, radio cards, a 3-step progress bar and a fixed Back / Continue footer. Light theme on #F6F8FC.
 */
export const fk = {
  navy: '#071B49',
  ink: '#0B1633',
  lime: '#D7FF00',
  page: '#F6F8FC',
  white: '#FFFFFF',
  line: '#E3E8F2',
  border: '#DFE4EE',
  under: '#DCE2EE',
  label: '#8A94B2',
  meta: '#5B6A94',
  body: '#3B4A72',
  note: '#EEF2FB',
  blue: '#2350B8',
  green: '#16A34A',
  greenText: '#15803D',
  greenTint: '#E3F7E9',
  amber: '#9A5B00',
  amberTint: '#FFF4DB',
  red: '#C8323B',
  redTint: '#FDECEC',
  dashed: '#C3CADB',
} as const;
const HEAVY_ITALIC = { fontFamily: fontFamily.bodyHeavyItalic } as const;

/** Big italic heading (Barlow 800 italic). */
export function Title({ children, size = 22, color = fk.navy, lines }: { children: ReactNode; size?: number; color?: string; lines?: number }) {
  return (
    <T size={size} w={800} color={color} style={HEAVY_ITALIC} numberOfLines={lines} lh={size * 1.08}>
      {children}
    </T>
  );
}

export function FlowHeader({ title, sub, onBack, onSaveDraft, right }: { title: string; sub?: string; onBack: () => void; onSaveDraft?: () => void; right?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.header, { paddingTop: insets.top + 14 }]}>
      <Pressable onPress={onBack} style={s.back} accessibilityRole="button" accessibilityLabel="Back">
        <Ionicons name="chevron-back" size={22} color={fk.navy} />
      </Pressable>
      <View style={s.flex}>
        <Title lines={1}>{title}</Title>
        {sub ? (
          <T size={13} w={500} color={fk.meta} numberOfLines={1}>
            {sub}
          </T>
        ) : null}
      </View>
      {onSaveDraft ? <SmallBtn label="Save draft" onPress={onSaveDraft} /> : null}
      {right}
    </View>
  );
}

export function SmallBtn({ label, onPress, color = fk.navy }: { label: string; onPress: () => void; color?: string }) {
  return (
    <Pressable onPress={onPress} style={s.small} accessibilityRole="button">
      <T size={13} w={800} color={color}>
        {label}
      </T>
    </Pressable>
  );
}

/** The fixed footer: Back and the lime main button. */
export function Footer({ onBack, label, onNext, busy, backLabel = 'Back' }: { onBack?: () => void; label: string; onNext: () => void; busy?: boolean; backLabel?: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.footer, { paddingBottom: Math.max(insets.bottom, 12) + 10 }]}>
      {onBack ? (
        <Pressable onPress={onBack} style={s.footBack} accessibilityRole="button">
          <T size={15} w={800} color={fk.navy}>
            {backLabel}
          </T>
        </Pressable>
      ) : null}
      <Pressable onPress={busy ? undefined : onNext} style={[s.footNext, busy && { opacity: 0.7 }]} accessibilityRole="button" accessibilityState={{ busy: !!busy }}>
        {busy ? <ActivityIndicator color={fk.navy} /> : null}
        <T size={17} w={800} color={fk.navy}>
          {label}
        </T>
      </Pressable>
    </View>
  );
}

/**
 * The footer of the start and registration screens: the onboarding CTA row (uppercase label + lime arrow) in light tone.
 * `bar`: inside a white bar with a hairline top border (the form screens). No Back button: the header arrow is Back.
 */
export function CtaFooter({ label, onPress, a11yLabel, busy, bar = true }: { label: string; onPress: () => void; a11yLabel?: string; busy?: boolean; bar?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[bar ? s.ctaBar : s.ctaPlain, { paddingBottom: 22 + insets.bottom }]}>
      <CtaRow
        tone="light"
        label={label}
        a11yLabel={a11yLabel}
        disabled={busy}
        onPress={() => {
          select();
          onPress();
        }}
      />
    </View>
  );
}

/** Scrollable white page body that leaves room for the footer. */
export function Body({
  children,
  white,
  style,
  scrollRef,
}: {
  children: ReactNode;
  white?: boolean;
  style?: StyleProp<ViewStyle>;
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>;
}) {
  return (
    <ScrollView ref={scrollRef} style={{ backgroundColor: white ? fk.white : fk.page }} contentContainerStyle={[s.body, style]} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export function Label({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style}>
      <T size={12} w={700} color={fk.label} em={0.066} upper>
        {children}
      </T>
    </View>
  );
}

/** Underline input: 12 pt grey caps label, 16 pt value, 1.5 pt bottom border. */
export function UField({
  label,
  value,
  onChange,
  placeholder,
  error,
  keyboard,
  maxLength,
  editable = true,
  multiline,
  right,
  hint,
}: {
  label: string;
  value: string;
  onChange?: (v: string) => void;
  placeholder?: string;
  error?: string;
  keyboard?: KeyboardTypeOptions;
  maxLength?: number;
  editable?: boolean;
  multiline?: boolean;
  right?: ReactNode;
  hint?: string;
}) {
  return (
    <View>
      <Label>{label}</Label>
      <View style={[s.under, !!error && { borderBottomColor: fk.red }]}>
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor="#A9B3D1"
          keyboardType={keyboard}
          maxLength={maxLength}
          editable={editable}
          multiline={multiline}
          accessibilityLabel={label}
          style={[s.uInput, multiline && { minHeight: 64, paddingTop: 10, textAlignVertical: 'top' }, !editable && { color: fk.meta }]}
        />
        {right}
      </View>
      {error ? <ErrorLine text={error} /> : hint ? <Meta>{hint}</Meta> : null}
    </View>
  );
}

export function Meta({ children, color = fk.meta, size = 13 }: { children: ReactNode; color?: string; size?: number }) {
  return (
    <T size={size} w={500} color={color} lh={size * 1.35}>
      {children}
    </T>
  );
}

export function ErrorLine({ text }: { text: string }) {
  return (
    <View style={s.err} accessibilityLiveRegion="polite">
      <Ionicons name="alert-circle" size={16} color={fk.red} />
      <T size={13} w={700} color={fk.red} style={s.flex}>
        {text}
      </T>
    </View>
  );
}

/** Horizontal chips: navy with lime text when selected. */
export function ChipRow<V extends string>({
  options,
  value,
  onChange,
  multi,
  wrap,
}: {
  options: readonly { v: V; label: string }[];
  value: V | V[];
  onChange: (v: V) => void;
  multi?: boolean;
  wrap?: boolean;
}) {
  const on = (v: V) => (Array.isArray(value) ? value.includes(v) : value === v);
  const chips = options.map((o) => (
    <Pressable
      key={o.v}
      onPress={() => onChange(o.v)}
      style={[s.chip, on(o.v) ? s.chipOn : s.chipOff]}
      accessibilityRole={multi ? 'checkbox' : 'radio'}
      accessibilityState={multi ? { checked: on(o.v) } : { selected: on(o.v) }}
    >
      <T size={14} w={700} color={on(o.v) ? fk.lime : fk.navy}>
        {o.label}
      </T>
    </Pressable>
  ));
  if (wrap) return <View style={s.wrap}>{chips}</View>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.hs} contentContainerStyle={s.hsIn}>
      {chips}
    </ScrollView>
  );
}

export function Radio({ on }: { on: boolean }) {
  return <View style={[s.radio, { borderColor: on ? fk.navy : fk.dashed }]}>{on ? <View style={s.radioDot} /> : null}</View>;
}
export function Check({ on }: { on: boolean }) {
  return <View style={[s.check, on ? { backgroundColor: fk.navy, borderWidth: 0 } : null]}>{on ? <Ionicons name="checkmark" size={14} color={fk.lime} /> : null}</View>;
}

/** A tickable row (services, extras). */
export function CheckRow({ label, on, onPress, compact }: { label: string; on: boolean; onPress: () => void; compact?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      style={[compact ? s.checkTile : s.checkRow, { borderColor: on ? fk.navy : fk.border, borderWidth: on ? 2 : 1.5, backgroundColor: on && compact ? '#F4F8E0' : fk.white }]}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
    >
      <Check on={on} />
      <T size={compact ? 13 : 15} w={700} color={fk.navy} style={s.flex} lh={compact ? 15 : undefined}>
        {label}
      </T>
    </Pressable>
  );
}

/** Upload row: dashed until a file is attached, then green. */
export function DocRow({ label, sub, done, required, onPress }: { label: string; sub: string; done: boolean; required?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={[s.doc, done ? { borderStyle: 'solid', borderColor: '#CFEFD8', backgroundColor: '#F3FBF5' } : null]}
      accessibilityRole="button"
      accessibilityLabel={`${done ? 'Replace' : 'Upload'} ${label}`}
    >
      <View style={[s.docIcon, { backgroundColor: done ? fk.green : fk.navy }]}>
        <Ionicons name={done ? 'checkmark' : 'add'} size={18} color={done ? fk.white : fk.lime} />
      </View>
      <View style={s.flex}>
        <T size={15} w={800} color={fk.navy}>
          {label}
        </T>
        <T size={12} w={600} color={done ? fk.greenText : required ? '#B45309' : fk.label} numberOfLines={1}>
          {sub}
        </T>
      </View>
    </Pressable>
  );
}

export function InfoNote({ children, tone = 'info', icon }: { children: ReactNode; tone?: 'info' | 'amber'; icon?: keyof typeof Ionicons.glyphMap }) {
  return (
    <View style={[s.note, tone === 'amber' && { backgroundColor: fk.amberTint }]}>
      <Ionicons name={icon ?? (tone === 'amber' ? 'time-outline' : 'information-circle-outline')} size={18} color={tone === 'amber' ? fk.amber : fk.blue} />
      <View style={s.flex}>
        <T size={13} w={500} color={tone === 'amber' ? '#7A4A00' : fk.body} lh={18}>
          {children}
        </T>
      </View>
    </View>
  );
}

export function StatusPill({ label, tone }: { label: string; tone: 'green' | 'amber' | 'red' | 'grey' | 'navy' }) {
  const c = { green: [fk.greenTint, fk.greenText], amber: [fk.amberTint, fk.amber], red: [fk.redTint, fk.red], grey: ['#ECEFF5', fk.meta], navy: [fk.navy, fk.lime] }[tone];
  return (
    <View style={[s.pill, { backgroundColor: c[0] }]}>
      <T size={12} w={800} color={c[1]} numberOfLines={1}>
        {label}
      </T>
    </View>
  );
}

/** 3 numbered circles: done ones green with ✓, the current one navy with lime text. */
/**
 * The wizard's progress: "STEP n OF 3" over the step name, "Next: …" on the right, and one lime / grey segment per
 * step. Segments for steps already done can be tapped to go back to them.
 */
export function Progress({ step, labels = ['Details', 'Management', 'Review'], onStep }: { step: number; labels?: string[]; onStep?: (n: number) => void }) {
  const next = labels[step];
  return (
    <View style={s.prog} accessibilityRole="progressbar" accessibilityLabel={`Step ${step} of ${labels.length}, ${labels[step - 1]}`}>
      <View style={s.progTop}>
        <View style={s.flex}>
          <T size={11} w={800} color={fk.label} em={0.1}>
            {`STEP ${step} OF ${labels.length}`}
          </T>
          <T size={18} w={800} color={fk.navy} numberOfLines={1}>
            {labels[step - 1]}
          </T>
        </View>
        {next ? (
          <T size={12} w={700} color={fk.meta} numberOfLines={1}>
            {`Next: ${next}`}
          </T>
        ) : null}
      </View>
      <View style={s.progBars}>
        {labels.map((label, i) => {
          const n = i + 1;
          const done = n < step;
          const bar = <View style={[s.progBar, { backgroundColor: n <= step ? fk.lime : fk.line }, n === step && s.progCur]} />;
          return done && onStep ? (
            <Pressable key={label} onPress={() => onStep(n)} style={s.progHit} accessibilityRole="button" accessibilityLabel={`Back to step ${n}, ${label}`}>
              {bar}
            </Pressable>
          ) : (
            <View key={label} style={s.progHit}>
              {bar}
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  header: {
    backgroundColor: fk.white,
    paddingHorizontal: 18,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: fk.line,
  },
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#ECEFF5', alignItems: 'center', justifyContent: 'center' },
  small: { height: 38, paddingHorizontal: 14, borderRadius: 19, borderWidth: 1.5, borderColor: fk.border, backgroundColor: fk.white, justifyContent: 'center' },
  footer: { backgroundColor: fk.white, borderTopWidth: 1, borderTopColor: fk.line, paddingTop: 12, paddingHorizontal: 18, flexDirection: 'row', gap: 10 },
  ctaBar: { backgroundColor: fk.white, borderTopWidth: 1, borderTopColor: fk.line, paddingTop: 12, paddingHorizontal: 18 },
  ctaPlain: { paddingTop: 12, paddingHorizontal: 18 },
  footBack: { height: 54, paddingHorizontal: 20, borderRadius: 27, borderWidth: 1.5, borderColor: fk.border, justifyContent: 'center' },
  footNext: { flex: 1, height: 54, borderRadius: 27, backgroundColor: fk.lime, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  body: { padding: 18, paddingBottom: 40, gap: 18 },
  under: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1.5, borderBottomColor: fk.under, gap: 8 },
  uInput: { flex: 1, minWidth: 0, minHeight: 44, paddingVertical: 0, fontFamily: fontFamily.bodySemiBold, fontSize: 16, color: fk.navy, outlineWidth: 0 } as never,
  err: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  hs: { marginRight: -18, marginTop: 10, flexGrow: 0 },
  hsIn: { gap: 8, paddingRight: 18 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { height: 38, paddingHorizontal: 16, borderRadius: 19, justifyContent: 'center' },
  chipOn: { backgroundColor: fk.navy },
  chipOff: { backgroundColor: fk.white, borderWidth: 1.5, borderColor: fk.border },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 11, height: 11, borderRadius: 6, backgroundColor: fk.navy },
  check: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: fk.dashed, alignItems: 'center', justifyContent: 'center', backgroundColor: fk.white },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, paddingHorizontal: 14, borderRadius: 14 },
  checkTile: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 12, flexBasis: '47%', flexGrow: 1 },
  doc: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: fk.dashed,
    backgroundColor: fk.white,
  },
  docIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  note: { flexDirection: 'row', gap: 10, padding: 12, paddingHorizontal: 14, borderRadius: 14, backgroundColor: fk.note, alignItems: 'flex-start' },
  pill: { height: 26, paddingHorizontal: 10, borderRadius: 13, justifyContent: 'center', alignSelf: 'flex-start' },
  prog: { backgroundColor: fk.white, paddingTop: 12, paddingBottom: 10, paddingHorizontal: 18, gap: 6, borderBottomWidth: 1, borderBottomColor: fk.line },
  progTop: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  progBars: { flexDirection: 'row', gap: 6 },
  progHit: { flex: 1, paddingVertical: 6 },
  progBar: { height: 6, borderRadius: 3 },
  progCur: { boxShadow: 'inset 0 0 0 1px rgba(7,27,73,0.12)' },
  card: { backgroundColor: fk.white, borderWidth: 1, borderColor: fk.line, borderRadius: 18, padding: 14 },
});
