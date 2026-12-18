import { DROP_SEC, dropAt, isShortScreen, sceneAt, sceneOf, STORY, tapTarget } from '@/screens/onboarding/storyModel';

describe('onboarding story', () => {
  it('runs the sports back to back, and every jump lands inside its own scene', () => {
    STORY.forEach((s, i) => {
      if (i) expect(s.start).toBe(sceneOf(i - 1).end);
      expect(sceneAt(s.jump)).toBe(i);
      expect(sceneAt(s.end - 0.01)).toBe(i);
    });
    expect(sceneAt(99)).toBe(3);
  });
  it('taps move one sport, stop at the first and finish after the last', () => {
    expect(tapTarget(0, -1)).toBe(0);
    expect(tapTarget(1, 1)).toBe(2);
    expect(tapTarget(3, 1)).toBe('end');
  });
  it('picks the short video only for squat screens', () => {
    expect(isShortScreen(375, 667)).toBe(true);
    expect(isShortScreen(390, 844)).toBe(false);
  });
  it('drops the ball from a full screen onto the button', () => {
    const [W, H] = [390, 844];
    expect(dropAt(0, W, H, 338, 700, 30).r).toBeGreaterThan(Math.hypot(W, H) / 2);
    const end = dropAt(DROP_SEC, W, H, 338, 700, 30);
    expect(end.x).toBeCloseTo(338);
    expect(end.y).toBeCloseTo(700);
    expect(end.r).toBeCloseTo(30);
    expect(end.squash).toBe(0);
  });
});
