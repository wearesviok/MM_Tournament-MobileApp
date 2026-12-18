import type { Activity, Day } from '@/fitness/model';

/**
 * One phone health source. Read only: the app never writes health data.
 * needs_build: this build has no health module (Expo Go, web preview).
 * missing: Health Connect is not installed or needs an update.
 */
export type HealthStatus = 'ready' | 'needs_build' | 'missing' | 'unsupported';
export type HealthSource = {
  name: string;
  status: () => Promise<HealthStatus>;
  /** Asks to read only these. Returns what may be read; Apple never says when reading was refused, so there it means "asked". */
  request: (kinds: Activity[]) => Promise<Activity[]>;
  /** Totals per local day. Entries typed into the health app by hand are left out, so the result counts as verified. */
  readDaily: (kind: Activity, from: Day, to: Day) => Promise<Record<Day, number>>;
  /** Opens the place where access can be changed or the health app installed. */
  openSettings?: () => void;
};
