import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

/** A number that counts to its new value in about 0.4 s (at once with reduced motion). `start`: count up from here when first shown. */
export function useCountUp(target: number, ms = 400, start = target): number {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(start);
  const from = useRef(start);
  useEffect(() => {
    if (reduced || from.current === target) {
      from.current = target;
      setShown(target);
      return;
    }
    const first = from.current;
    const t0 = Date.now();
    let raf = 0;
    const step = () => {
      const p = Math.min(1, (Date.now() - t0) / ms);
      const eased = 1 - (1 - p) ** 3;
      setShown(Math.round(first + (target - first) * eased));
      if (p < 1) raf = requestAnimationFrame(step);
      else from.current = target;
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      from.current = target;
    };
  }, [target, ms, reduced]);
  return shown;
}
