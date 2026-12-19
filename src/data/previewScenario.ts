import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

/**
 * DESIGN PREVIEW ONLY. Lets reviewers force every screen into each state
 * (loading / empty / error / offline) without a backend.
 * - Web: append `?state=empty` (or loading|error|offline|nolive) to any URL.
 * - Device: Profile → Preview states (and long-press the PreviewBanner).
 * Removed in phase 2.
 */
/** `nolive`: everything loads but no match is live (Home shows "Starting soon"). */
export type PreviewScenario = 'normal' | 'loading' | 'empty' | 'error' | 'offline' | 'nolive';
export const PREVIEW_SCENARIOS: PreviewScenario[] = ['normal', 'loading', 'empty', 'error', 'offline', 'nolive'];

function initial(): PreviewScenario {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const s = new URLSearchParams(window.location.search).get('state');
    if (s && (PREVIEW_SCENARIOS as string[]).includes(s)) return s as PreviewScenario;
  }
  return 'normal';
}

let current: PreviewScenario = initial();
const listeners = new Set<() => void>();

export const previewScenario = {
  get: () => current,
  set(next: PreviewScenario) {
    current = next;
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export function usePreviewScenario(): PreviewScenario {
  return useSyncExternalStore(previewScenario.subscribe, previewScenario.get, previewScenario.get);
}
