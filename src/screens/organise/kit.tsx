import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View, type KeyboardTypeOptions } from 'react-native';
import { SERVICE_STATUS_LABEL, type OrgStatus, type ServiceStatus, type TournamentStatus } from '@/organise/config';
import type { FileRef, TournamentPhase, VenueStatus } from '@/organise/types';
import { DateField } from '@/screens/challenges/DateField';
import { T } from '@/screens/onboarding/kit';
import { OptionSheet, Pill, sq } from '@/screens/squad/kit';
import { select } from '@/screens/join/parts';
import { bindOrganiseSession } from '@/services/organise';
import { useSession } from '@/state/session';
import { fontFamily } from '@/theme';

export { DateField };

/** Binds the signed-in user to the Organise client (during render, so the first request already carries them). */
export function useOrganiseSession() {
  const { user, isGuest, hydrated } = useSession();
  const who = user && !isGuest ? { id: user.id, name: user.name } : null;
  bindOrganiseSession(who);
  return { me: who, hydrated };
}

type Tone = 'lime' | 'navy' | 'grey' | 'green' | 'amber' | 'red';
const ORG_TONE: Record<OrgStatus, [string, Tone]> = {
  not_submitted: ['Not submitted', 'grey'],
  submitted: ['Submitted', 'amber'],
  under_review: ['Under review', 'amber'],
  changes_required: ['Changes required', 'red'],
  verified: ['MM Verified', 'green'],
  rejected: ['Rejected', 'red'],
  suspended: ['Suspended', 'red'],
};
const TRN_TONE: Record<TournamentStatus, [string, Tone]> = {
  draft: ['Draft', 'grey'],
  submitted: ['Submitted', 'amber'],
  under_review: ['Under review', 'amber'],
  changes_required: ['Changes required', 'red'],
  approved: ['Approved', 'lime'],
  rejected: ['Rejected', 'red'],
  published: ['Published', 'green'],
  withdrawn: ['Withdrawn', 'grey'],
  suspended: ['Suspended', 'red'],
};
const PHASE: Record<TournamentPhase, string> = {
  upcoming: 'Upcoming',
  registration_open: 'Registration open',
  registration_closed: 'Registration closed',
  live: 'Live',
  completed: 'Completed',
};
const VENUE_TONE: Record<VenueStatus, [string, Tone]> = { pending: ['Verification pending', 'amber'], verified: ['Venue verified', 'green'], rejected: ['Venue rejected', 'red'] };
const SVC_TONE: Record<ServiceStatus, Tone> = {
  requested: 'amber',
  quotation_sent: 'navy',
  accepted: 'lime',
  confirmed: 'green',
  assigned: 'green',
  in_progress: 'green',
  completed: 'grey',
  cancelled: 'red',
};

export const OrgStatusPill = ({ s }: { s: OrgStatus }) => <Pill label={ORG_TONE[s][0]} tone={ORG_TONE[s][1]} icon={s === 'verified' ? 'shield-checkmark' : undefined} />;
export const TournamentStatusPill = ({ s, phase }: { s: TournamentStatus; phase?: TournamentPhase | null }) => (
  <Pill label={s === 'published' && phase ? PHASE[phase] : TRN_TONE[s][0]} tone={TRN_TONE[s][1]} />
);
export const VenueStatusPill = ({ s }: { s: VenueStatus }) => <Pill label={VENUE_TONE[s][0]} tone={VENUE_TONE[s][1]} />;
export const ServiceStatusPill = ({ s }: { s: ServiceStatus }) => <Pill label={SERVICE_STATUS_LABEL[s]} tone={SVC_TONE[s]} />;
export const orgStatusLabel = (s: OrgStatus) => ORG_TONE[s][0];

export const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
export const dateLabel = (ymd: string) => {
  if (!ymd) return '—';
  const d = new Date(`${ymd}T00:00:00`);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

export function Field({ label, required, error, hint, children }: { label: string; required?: boolean; error?: string; hint?: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <T size={12.5} w={800} color={sq.text} upper em={0.06}>
        {label}
        {required ? (
          <T size={12.5} w={800} color={sq.red}>
            {' '}
            *
          </T>
        ) : null}
      </T>
      {children}
      {error ? (
        <T size={12.5} w={700} color={sq.red} accessibilityLiveRegion="polite">
          {error}
        </T>
      ) : hint ? (
        <T size={12} color={sq.muted} lh={16}>
          {hint}
        </T>
      ) : null}
    </View>
  );
}

export function Input({
  label,
  value,
  onChange,
  required,
  error,
  hint,
  placeholder,
  multiline,
  keyboardType,
  maxLength,
  editable = true,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  error?: string;
  hint?: string;
  placeholder?: string;
  multiline?: boolean;
  keyboardType?: KeyboardTypeOptions;
  maxLength?: number;
  editable?: boolean;
}) {
  return (
    <Field label={label} required={required} error={error} hint={hint}>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={sq.muted}
        multiline={multiline}
        keyboardType={keyboardType}
        maxLength={maxLength}
        editable={editable}
        accessibilityLabel={label}
        style={[styles.input, multiline && styles.multi, !!error && styles.inputErr, !editable && styles.dim]}
      />
    </Field>
  );
}

export function NumberInput({
  label,
  value,
  onChange,
  required,
  error,
  hint,
  prefix,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  required?: boolean;
  error?: string;
  hint?: string;
  prefix?: string;
}) {
  const [text, setText] = useState(String(value));
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    if (Number(text) !== value) setText(String(value));
  }
  return (
    <Field label={label} required={required} error={error} hint={hint}>
      <View style={[styles.input, styles.row, !!error && styles.inputErr]}>
        {prefix ? (
          <T size={15} w={700} color={sq.muted}>
            {prefix}
          </T>
        ) : null}
        <TextInput
          value={text}
          onChangeText={(t) => {
            const clean = t.replace(/[^0-9]/g, '').slice(0, 7);
            setText(clean);
            onChange(clean ? Number(clean) : 0);
          }}
          keyboardType="number-pad"
          accessibilityLabel={label}
          style={styles.bare}
        />
      </View>
    </Field>
  );
}

/** A tappable value that opens a pick-one sheet. */
export function Select<V>({
  label,
  value,
  options,
  onChange,
  required,
  error,
  hint,
  disabled,
}: {
  label: string;
  value: V;
  options: { label: string; v: V; hint?: string }[];
  onChange: (v: V) => void;
  required?: boolean;
  error?: string;
  hint?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.v === value);
  return (
    <Field label={label} required={required} error={error} hint={hint}>
      <Pressable
        onPress={() => setOpen(true)}
        disabled={disabled}
        style={[styles.input, styles.row, !!error && styles.inputErr, disabled && styles.dim]}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current?.label ?? 'not set'}`}
      >
        <T size={15} w={current ? 700 : 500} color={current ? sq.text : sq.muted} numberOfLines={1} style={styles.flex}>
          {current?.label ?? `Pick ${label.toLowerCase()}`}
        </T>
        <Ionicons name="chevron-down" size={16} color={sq.text} />
      </Pressable>
      <OptionSheet visible={open} title={label} options={options} value={value} onPick={onChange} onClose={() => setOpen(false)} />
    </Field>
  );
}

/** Multi-pick chips (sports, facilities, documents). */
export function Chips({
  label,
  options,
  value,
  onChange,
  required,
  error,
  hint,
}: {
  label: string;
  options: { label: string; v: string }[];
  value: string[];
  onChange: (v: string[]) => void;
  required?: boolean;
  error?: string;
  hint?: string;
}) {
  return (
    <Field label={label} required={required} error={error} hint={hint}>
      <View style={styles.wrap}>
        {options.map((o) => {
          const on = value.includes(o.v);
          return (
            <Pressable
              key={o.v}
              onPress={() => {
                select();
                onChange(on ? value.filter((x) => x !== o.v) : [...value, o.v]);
              }}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              style={[styles.choice, on && styles.choiceOn]}
            >
              <T size={13.5} w={on ? 800 : 600} color={sq.text}>
                {o.label}
              </T>
            </Pressable>
          );
        })}
      </View>
    </Field>
  );
}

/** Segmented one-of (2–4 short options). */
export function Segments<V extends string>({ label, options, value, onChange }: { label: string; options: { label: string; v: V }[]; value: V; onChange: (v: V) => void }) {
  return (
    <Field label={label}>
      <View style={styles.seg} accessibilityRole="radiogroup">
        {options.map((o) => {
          const on = o.v === value;
          return (
            <Pressable
              key={o.v}
              onPress={() => {
                select();
                onChange(o.v);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={[styles.segBtn, on && styles.segOn]}
            >
              <T size={13.5} w={on ? 800 : 600} color={sq.text} numberOfLines={1}>
                {o.label}
              </T>
            </Pressable>
          );
        })}
      </View>
    </Field>
  );
}

/** Pick a document (PDF / image). Uses the photo library; files over the limits are refused by the server. */
export async function pickFile(kind: 'document' | 'image'): Promise<FileRef | null> {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
  if (res.canceled || !res.assets[0]) return null;
  const a = res.assets[0];
  const mimeType = a.mimeType ?? 'image/jpeg';
  return { uri: a.uri, name: a.fileName ?? `${kind}.${mimeType.split('/')[1] ?? 'jpg'}`, mimeType, sizeBytes: a.fileSize ?? 400_000 };
}

/** A poster from the library, cropped to 16:9 (the tournament page banner). */
export async function pickPoster(): Promise<FileRef | null> {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85, allowsEditing: true, aspect: [16, 9] });
  if (res.canceled || !res.assets[0]) return null;
  const a = res.assets[0];
  const mimeType = a.mimeType ?? 'image/jpeg';
  return { uri: a.uri, name: a.fileName ?? `poster.${mimeType.split('/')[1] ?? 'jpg'}`, mimeType, sizeBytes: a.fileSize ?? 500_000 };
}

/** A square-cropped photo from the camera or the library (the individual organiser's face photo). */
export async function pickPhoto(source: 'camera' | 'library'): Promise<FileRef | null> {
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8, allowsEditing: true, aspect: [1, 1] };
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return null;
  }
  const res = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (res.canceled || !res.assets[0]) return null;
  const a = res.assets[0];
  const mimeType = a.mimeType ?? 'image/jpeg';
  return { uri: a.uri, name: a.fileName ?? `photo.${mimeType.split('/')[1] ?? 'jpg'}`, mimeType, sizeBytes: a.fileSize ?? 300_000 };
}

export function FileRow({ label, file, onPick, onRemove, error }: { label: string; file: FileRef | null; onPick: () => void; onRemove?: () => void; error?: string }) {
  return (
    <View style={[styles.fileRow, !!error && styles.inputErr]}>
      <Ionicons name={file ? 'document-attach' : 'document-outline'} size={20} color={file ? sq.green : sq.muted} />
      <View style={styles.flex}>
        <T size={13.5} w={700} color={sq.text} numberOfLines={2}>
          {label}
        </T>
        <T size={12} color={error ? sq.red : sq.muted} numberOfLines={1}>
          {error ?? (file ? file.name : 'PDF, JPG or PNG · up to 10 MB')}
        </T>
      </View>
      {file && onRemove ? (
        <Pressable onPress={onRemove} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Remove ${label}`}>
          <Ionicons name="close-circle" size={20} color={sq.muted} />
        </Pressable>
      ) : (
        <Pressable onPress={onPick} style={styles.upload} accessibilityRole="button" accessibilityLabel={`Upload ${label}`}>
          <T size={12.5} w={800} color={sq.navy}>
            Upload
          </T>
        </Pressable>
      )}
    </View>
  );
}

/** A coloured note with an icon (review notes, gating messages). */
export function Banner({
  tone = 'amber',
  icon = 'information-circle',
  title,
  body,
  children,
}: {
  tone?: 'amber' | 'red' | 'green' | 'navy';
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  body?: string | null;
  children?: ReactNode;
}) {
  const c = { amber: [sq.amberTint, sq.amber], red: [sq.redTint, sq.red], green: [sq.greenTint, sq.green], navy: ['#E7ECF8', sq.navy] }[tone];
  return (
    <View style={[styles.banner, { backgroundColor: c[0] }]} accessibilityLiveRegion="polite">
      <Ionicons name={icon} size={20} color={c[1]} />
      <View style={[styles.flex, { gap: 4 }]}>
        <T size={14} w={800} color={sq.text}>
          {title}
        </T>
        {body ? (
          <T size={13} color={sq.text} lh={18}>
            {body}
          </T>
        ) : null}
        {children}
      </View>
    </View>
  );
}

/** A label / value row for summaries. */
export function KV({ k, v }: { k: string; v: string }) {
  return (
    <View style={styles.kv}>
      <T size={13} color={sq.muted} style={styles.kvK}>
        {k}
      </T>
      <T size={13.5} w={700} color={sq.text} style={styles.flex}>
        {v || '—'}
      </T>
    </View>
  );
}

export const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  field: { gap: 7 },
  input: {
    backgroundColor: sq.white,
    borderRadius: sq.radius,
    borderWidth: 1.5,
    borderColor: sq.border,
    paddingHorizontal: 12,
    minHeight: 48,
    fontFamily: fontFamily.bodySemiBold,
    fontSize: 15,
    color: sq.text,
  },
  bare: { flex: 1, minWidth: 0, height: 46, fontFamily: fontFamily.bodySemiBold, fontSize: 15, color: sq.text, outlineWidth: 0 } as never,
  inputErr: { borderColor: sq.red },
  multi: { minHeight: 96, paddingTop: 12, textAlignVertical: 'top' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: {
    minHeight: 40,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: sq.radius,
    backgroundColor: sq.white,
    borderWidth: 1.5,
    borderColor: sq.border,
    justifyContent: 'center',
  },
  choiceOn: { backgroundColor: sq.lime, borderColor: sq.lime },
  dim: { opacity: 0.5 },
  seg: { flexDirection: 'row', backgroundColor: sq.white, borderRadius: sq.radius, borderWidth: 1.5, borderColor: sq.border, padding: 3, gap: 3 },
  segBtn: { flex: 1, minHeight: 40, borderRadius: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  segOn: { backgroundColor: sq.lime },
  fileRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: sq.white, borderRadius: sq.radius, borderWidth: 1.5, borderColor: sq.border, padding: 12 },
  upload: { backgroundColor: sq.lime, borderRadius: 8, paddingHorizontal: 12, minHeight: 36, justifyContent: 'center' },
  banner: { flexDirection: 'row', gap: 10, borderRadius: sq.radius, padding: 14, alignItems: 'flex-start' },
  kv: { flexDirection: 'row', gap: 10, paddingVertical: 5 },
  kvK: { width: 118 },
});
