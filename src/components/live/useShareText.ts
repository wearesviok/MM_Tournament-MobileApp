import * as Clipboard from 'expo-clipboard';
import { useCallback } from 'react';
import { Platform, Share } from 'react-native';
import { useT } from '@/i18n';
import { useToast } from '@/state/toast';

/** Opens the share sheet with a text; copies it where there is none (desktop browsers). */
export function useShareText() {
  const { t } = useT();
  const toast = useToast();
  return useCallback(
    async (message: string) => {
      try {
        if (Platform.OS === 'web' && !navigator.share) {
          await Clipboard.setStringAsync(message);
          toast.show(t('match.copied'));
        } else await Share.share({ message });
      } catch (e) {
        // Closing the browser's share sheet is not a failure.
        if (!(e instanceof Error && e.name === 'AbortError')) toast.show(t('match.shareFailed'));
      }
    },
    [t, toast],
  );
}
