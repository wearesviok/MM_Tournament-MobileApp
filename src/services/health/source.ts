import type { HealthSource } from './types';

/** Web and anything else: no health data. Phones use source.ios.ts and source.android.ts. */
export const health: HealthSource = { name: 'Health data', status: async () => 'unsupported', request: async () => [], readDaily: async () => ({}) };
