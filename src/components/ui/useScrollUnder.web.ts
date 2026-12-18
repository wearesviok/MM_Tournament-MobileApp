import { useEffect, useRef, type ComponentRef, type RefObject } from 'react';
import type { View } from 'react-native';

type Box = ComponentRef<typeof View>;

/** The page list behind `box` at this point: the nearest one that can scroll up and down. */
function listAt(box: HTMLElement, x: number, y: number): HTMLElement | null {
  for (const hit of document.elementsFromPoint(x, y)) {
    if (box.contains(hit)) continue;
    for (let e: Element | null = hit; e; e = e.parentElement) {
      if (e.contains(box)) break;
      if (e instanceof HTMLElement && e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e;
    }
  }
  return null;
}

/** A fixed page top has its list below it instead of behind it. */
const listUnder = (box: HTMLElement, x: number, y: number) => listAt(box, x, y) ?? listAt(box, x, box.getBoundingClientRect().bottom + 24);

/**
 * The small video, the bottom bar and the fixed page top are on the page without being inside its list, so on the web a swipe or the
 * mouse wheel that starts on them moved nothing and the page felt frozen. This passes it on to that list.
 */
export function useScrollUnder(): RefObject<Box | null> {
  const ref = useRef<Box | null>(null);
  useEffect(() => {
    const box = ref.current as unknown as HTMLElement | null;
    if (!box) return;
    let list: HTMLElement | null = null;
    let way: 'none' | 'up' | 'side' = 'none';
    let start = { x: 0, y: 0 };
    let last = { y: 0, t: 0 };
    let speed = 0;
    let frame = 0;
    let dragged = 0;
    const down = (e: TouchEvent) => {
      const p = e.touches[0];
      cancelAnimationFrame(frame);
      way = 'none';
      speed = 0;
      if (!p || e.touches.length > 1) return;
      start = { x: p.clientX, y: p.clientY };
      last = { y: p.clientY, t: e.timeStamp };
      list = listUnder(box, p.clientX, p.clientY);
    };
    const move = (e: TouchEvent) => {
      const p = e.touches[0];
      if (!p || !list) return;
      if (way === 'none') {
        const dx = Math.abs(p.clientX - start.x);
        const dy = Math.abs(p.clientY - start.y);
        if (Math.max(dx, dy) < 8) return;
        way = dy > dx ? 'up' : 'side';
      }
      if (way !== 'up') return;
      const by = last.y - p.clientY;
      list.scrollTop += by;
      speed = by / Math.max(1, e.timeStamp - last.t);
      last = { y: p.clientY, t: e.timeStamp };
    };
    const up = (e: TouchEvent) => {
      if (way !== 'up' || !list) return;
      dragged = e.timeStamp;
      const on = list;
      // A finger that rested before letting go does not throw the page.
      let v = e.timeStamp - last.t > 60 ? 0 : speed;
      let t = performance.now();
      const glide = (now: number) => {
        on.scrollTop += v * (now - t);
        v *= Math.pow(0.997, now - t);
        t = now;
        if (Math.abs(v) > 0.03) frame = requestAnimationFrame(glide);
      };
      frame = requestAnimationFrame(glide);
    };
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) listUnder(box, e.clientX, e.clientY)?.scrollBy({ top: e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY });
    };
    // Letting go after a swipe is not a press.
    const click = (e: MouseEvent) => {
      if (dragged && e.timeStamp - dragged < 400) {
        e.stopPropagation();
        e.preventDefault();
      }
    };
    const quiet = { passive: true };
    box.addEventListener('touchstart', down, quiet);
    box.addEventListener('touchmove', move, quiet);
    box.addEventListener('touchend', up, quiet);
    box.addEventListener('touchcancel', up, quiet);
    box.addEventListener('wheel', wheel, quiet);
    box.addEventListener('click', click, true);
    return () => {
      cancelAnimationFrame(frame);
      box.removeEventListener('touchstart', down);
      box.removeEventListener('touchmove', move);
      box.removeEventListener('touchend', up);
      box.removeEventListener('touchcancel', up);
      box.removeEventListener('wheel', wheel);
      box.removeEventListener('click', click, true);
    };
  }, []);
  return ref;
}
