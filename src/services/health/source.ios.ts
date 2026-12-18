import { Linking } from 'react-native';
import { addDays, dayOf, type Activity, type Day } from '@/fitness/model';
import type { HealthSource } from './types';

type Lib = typeof import('@kingstinct/react-native-healthkit');
/** Loaded on first use: in Expo Go (no native module) this throws, and the app says it needs its own build. */
let lib: Lib | null | undefined;
function load(): Lib | null {
  if (lib === undefined)
    try {
      lib = require('@kingstinct/react-native-healthkit') as Lib; // eslint-disable-line @typescript-eslint/no-require-imports
    } catch {
      lib = null;
    }
  return lib;
}

const STEPS = 'HKQuantityTypeIdentifierStepCount' as const;
const DISTANCE = 'HKQuantityTypeIdentifierDistanceWalkingRunning' as const;
const ENERGY = 'HKQuantityTypeIdentifierActiveEnergyBurned' as const;
const WORKOUT = 'HKWorkoutTypeIdentifier' as const;
const READS: Record<Activity, (typeof STEPS | typeof DISTANCE | typeof ENERGY | typeof WORKOUT)[]> = {
  steps: [STEPS],
  // Apple counts walking and running together; running workouts are what tells them apart.
  walk: [DISTANCE, WORKOUT],
  run: [DISTANCE, WORKOUT],
  calories: [ENERGY],
  workout: [WORKOUT],
};
const RUNNING = 37;
const startOf = (d: Day) => {
  const [y, m, x] = d.split('-').map(Number);
  return new Date(y!, m! - 1, x!);
};
/** Typed into the Health app by hand. */
const TYPED = { withMetadataKey: 'HKWasUserEntered', operatorType: 4, value: true };

async function sums(hk: Lib, id: typeof STEPS | typeof DISTANCE | typeof ENERGY, unit: string, from: Day, to: Day) {
  const startDate = startOf(from);
  const endDate = startOf(addDays(to, 1));
  const rows = await hk.queryStatisticsCollectionForQuantity(id, ['cumulativeSum'], startDate, { day: 1 }, { unit: unit as never, filter: { date: { startDate, endDate, strictStartDate: true }, NOT: [{ metadata: TYPED }] } });
  const out: Record<Day, number> = {};
  for (const r of rows) if (r.startDate && r.sumQuantity) out[dayOf(new Date(r.startDate))] = r.sumQuantity.quantity;
  return out;
}
async function workouts(hk: Lib, from: Day, to: Day, runningOnly: boolean, value: (w: { duration: { unit: string; quantity: number }; totalDistance?: { unit: string; quantity: number } }) => number) {
  const list = await hk.queryWorkoutSamples({ limit: 0, filter: { date: { startDate: startOf(from), endDate: startOf(addDays(to, 1)), strictStartDate: true }, NOT: [{ metadata: TYPED }], ...(runningOnly ? { workoutActivityType: RUNNING } : null) } });
  const out: Record<Day, number> = {};
  for (const w of list) {
    const d = dayOf(new Date(w.startDate));
    out[d] = (out[d] ?? 0) + value(w);
    w.dispose?.();
  }
  return out;
}
const km = (q?: { unit: string; quantity: number }) => (!q ? 0 : q.unit === 'km' ? q.quantity : q.unit === 'mi' ? q.quantity * 1.609344 : q.quantity / 1000);
const minutes = (q: { unit: string; quantity: number }) => (q.unit === 'min' ? q.quantity : q.unit === 'hr' ? q.quantity * 60 : q.quantity / 60);

export const health: HealthSource = {
  name: 'Apple Health',
  status: async () => {
    const hk = load();
    if (!hk) return 'needs_build';
    try {
      return (await hk.isHealthDataAvailableAsync()) ? 'ready' : 'unsupported';
    } catch {
      return 'needs_build';
    }
  },
  request: async (kinds) => {
    const hk = load();
    if (!hk) return [];
    const ok = await hk.requestAuthorization({ toRead: [...new Set(kinds.flatMap((k) => READS[k]))] });
    return ok ? kinds : [];
  },
  readDaily: async (kind, from, to) => {
    const hk = load();
    if (!hk) return {};
    if (kind === 'steps') return sums(hk, STEPS, 'count', from, to);
    if (kind === 'calories') return sums(hk, ENERGY, 'kcal', from, to);
    if (kind === 'workout') return workouts(hk, from, to, false, (w) => minutes(w.duration));
    const run = await workouts(hk, from, to, true, (w) => km(w.totalDistance));
    if (kind === 'run') return run;
    const all = await sums(hk, DISTANCE, 'km', from, to);
    return Object.fromEntries(Object.entries(all).map(([d, v]) => [d, Math.max(0, v - (run[d] ?? 0))]));
  },
  openSettings: () => void Linking.openURL('x-apple-health://').catch(() => {}),
};
