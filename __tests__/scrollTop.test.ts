import { isDoubleTap, onScrollTop, scrollToTop } from '@/state/scrollTop';

describe('double tap on a dock button', () => {
  it('needs two quick taps on the same button', () => {
    expect(isDoubleTap('index', 1000)).toBe(false);
    expect(isDoubleTap('index', 1200)).toBe(true);
    expect(isDoubleTap('index', 1300)).toBe(false); // a third tap starts again
    expect(isDoubleTap('index', 1900)).toBe(false); // too slow
    expect(isDoubleTap('challenges', 2000)).toBe(false); // another button
  });

  it('scrolls only that page, while it is open', () => {
    const go = jest.fn();
    const off = onScrollTop('index', go);
    expect(scrollToTop('challenges')).toBe(false);
    expect(scrollToTop('index')).toBe(true);
    expect(go).toHaveBeenCalledTimes(1);
    off();
    expect(scrollToTop('index')).toBe(false);
  });
});
