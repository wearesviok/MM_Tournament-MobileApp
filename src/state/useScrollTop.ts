import { useEffect, type RefObject } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import { onScrollTop } from './scrollTop';

type Scroller = { scrollTo?: (o: { y: number; animated: boolean }) => void; scrollToOffset?: (o: { offset: number; animated: boolean }) => void };
/** Double tap on this page's dock button (`name`: the tab, or "profile") scrolls the list back to the top. */
export function useScrollTop(name: string, ref: RefObject<unknown>) {
  const reduced = useReducedMotion();
  useEffect(
    () =>
      onScrollTop(name, () => {
        const list = ref.current as Scroller | null;
        if (list?.scrollToOffset) list.scrollToOffset({ offset: 0, animated: !reduced });
        else list?.scrollTo?.({ y: 0, animated: !reduced });
      }),
    [name, ref, reduced],
  );
}
