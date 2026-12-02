import { useCallback, useEffect, useRef, useState } from 'react';
import { OfflineError } from './DataService';
import { usePreviewScenario } from './previewScenario';

export type AsyncState<T> =
  | { status: 'loading'; data?: undefined; error?: undefined }
  | { status: 'success'; data: T; error?: undefined }
  | { status: 'error'; data?: undefined; error: Error; offline: boolean };

/**
 * Minimal data hook (phase 2 can swap in React Query with the same shape).
 * Re-runs when deps change, when `reload()` is called, or when the preview
 * scenario changes.
 */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]): AsyncState<T> & { reload: () => void } {
  const scenario = usePreviewScenario();
  const [state, setState] = useState<AsyncState<T>>({ status: 'loading' });
  const [nonce, setNonce] = useState(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  useEffect(() => {
    let alive = true;
    setState({ status: 'loading' });
    fnRef.current().then(
      (data) => alive && setState({ status: 'success', data }),
      (e: unknown) => {
        if (!alive) return;
        const error = e instanceof Error ? e : new Error(String(e));
        setState({ status: 'error', error, offline: error instanceof OfflineError });
      },
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce, scenario]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { ...state, reload };
}
