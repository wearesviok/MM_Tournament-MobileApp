import { Linking } from 'react-native';
import { addDays, dayOf, type Activity, type Day } from '@/fitness/model';
import type { HealthSource } from './types';

type Lib = typeof import('react-native-health-connect');
let lib: Lib | null | undefined;
/** Loaded on first use: in Expo Go there is no native module, and the app says it needs its own build. */
function load(): Lib | null {
  if (lib === undefined)
    try {
      lib = require('react-native-health-connect') as Lib; // eslint-disable-line @typescript-eslint/no-require-imports
    } catch {
      lib = null;
    }
  return lib;
}

type Rec = 'Steps' | 'Distance' | 'ActiveCaloriesBurned' | 'ExerciseSession';
const READS: Record<Activity, Rec[]> = { steps: ['Steps'], walk: ['Distance', 'ExerciseSession'], run: ['Distance', 'ExerciseSession'], calories: ['ActiveCaloriesBurned'], workout: ['ExerciseSession'] };
const RUNS = new Set([56, 57]);
/** RecordingMethod.RECORDING_METHOD_MANUAL_ENTRY */
const TYPED = 3;
const startOf = (d: Day) => {
  const [y, m, x] = d.split('-').map(Number);
  return new Date(y!, m! - 1, x!);
};
const between = (a: Date, b: Date) => ({ operator: 'between' as const, startTime: a.toISOString(), endTime: b.toISOString() });
type Any = { startTime: string; endTime: string; metadata?: { recordingMethod?: number }; exerciseType?: number; count?: number; distance?: { inKilometers: number }; energy?: { inKilocalories: number } };
async function records(hc: Lib, type: Rec, from: Date, to: Date): Promise<Any[]> {
  const out: Any[] = [];
  let pageToken: string | undefined;
  do {
    const r = (await hc.readRecords(type, { timeRangeFilter: between(from, to), pageSize: 1000, pageToken })) as unknown as { records: Any[]; pageToken?: string };
    out.push(...r.records);
    pageToken = r.pageToken || undefined;
  } while (pageToken);
  return out;
}
const typed = (r: Any) => r.metadata?.recordingMethod === TYPED;

/** Health Connect's own total (it removes doubles between a watch and a phone) minus what was typed in by hand. */
async function total(hc: Lib, type: 'Steps' | 'Distance' | 'ActiveCaloriesBurned', from: Date, to: Date): Promise<number> {
  const timeRangeFilter = between(from, to);
  const byHand = (await records(hc, type, from, to)).filter(typed);
  if (type === 'Steps') return Math.max(0, (await hc.aggregateRecord({ recordType: 'Steps', timeRangeFilter })).COUNT_TOTAL - byHand.reduce((s, r) => s + (r.count ?? 0), 0));
  if (type === 'Distance') return Math.max(0, (await hc.aggregateRecord({ recordType: 'Distance', timeRangeFilter })).DISTANCE.inKilometers - byHand.reduce((s, r) => s + (r.distance?.inKilometers ?? 0), 0));
  return Math.max(0, (await hc.aggregateRecord({ recordType: 'ActiveCaloriesBurned', timeRangeFilter })).ACTIVE_CALORIES_TOTAL.inKilocalories - byHand.reduce((s, r) => s + (r.energy?.inKilocalories ?? 0), 0));
}
const spanMinutes = (r: Any) => (Date.parse(r.endTime) - Date.parse(r.startTime)) / 60000;

async function dayValue(hc: Lib, kind: Activity, from: Date, to: Date): Promise<number> {
  if (kind === 'steps') return total(hc, 'Steps', from, to);
  if (kind === 'calories') return total(hc, 'ActiveCaloriesBurned', from, to);
  const sessions = (await records(hc, 'ExerciseSession', from, to)).filter((r) => !typed(r));
  if (kind === 'workout') return sessions.reduce((s, r) => s + spanMinutes(r), 0);
  let run = 0;
  for (const s of sessions.filter((r) => RUNS.has(r.exerciseType ?? -1))) run += await total(hc, 'Distance', new Date(s.startTime), new Date(s.endTime));
  return kind === 'run' ? run : Math.max(0, (await total(hc, 'Distance', from, to)) - run);
}

export const health: HealthSource = {
  name: 'Health Connect',
  status: async () => {
    const hc = load();
    if (!hc) return 'needs_build';
    try {
      const s = await hc.getSdkStatus();
      if (s !== hc.SdkAvailabilityStatus.SDK_AVAILABLE) return 'missing';
      return (await hc.initialize()) ? 'ready' : 'missing';
    } catch {
      return 'needs_build';
    }
  },
  request: async (kinds) => {
    const hc = load();
    if (!hc) return [];
    const want = [...new Set(kinds.flatMap((k) => READS[k]))];
    const got = await hc.requestPermission(want.map((recordType) => ({ accessType: 'read' as const, recordType })));
    const has = new Set(got.map((p) => ('recordType' in p ? p.recordType : '')));
    return kinds.filter((k) => READS[k].every((r) => has.has(r)));
  },
  readDaily: async (kind, from, to) => {
    const hc = load();
    const out: Record<Day, number> = {};
    if (!hc) return out;
    for (let d = from; d <= to; d = addDays(d, 1)) {
      const end = startOf(addDays(d, 1));
      const v = await dayValue(hc, kind, startOf(d), end.getTime() > Date.now() ? new Date() : end);
      if (v > 0) out[dayOf(startOf(d))] = v;
    }
    return out;
  },
  openSettings: () => {
    const hc = load();
    if (!hc) return;
    hc.getSdkStatus()
      .then((s) => (s === hc.SdkAvailabilityStatus.SDK_AVAILABLE ? hc.openHealthConnectSettings() : Linking.openURL('market://details?id=com.google.android.apps.healthdata')))
      .catch(() => {});
  },
};
