import type { DataService } from './DataService';
import { mockDataService } from './mockDataService';

/** Phase 2: swap for the real implementation here. Screens import only `data`. */
export const data: DataService = mockDataService;

export { OfflineError } from './DataService';
export { groundById, tournamentById } from './mockDataService';
export * from './types';
export { useAsync } from './useAsync';
export type { AsyncState } from './useAsync';
export { usePreviewScenario } from './previewScenario';
