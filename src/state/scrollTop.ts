/** Two taps on the same dock button within this time are a double tap. */
export const DOUBLE_TAP_MS = 300;

let last = { name: '', at: -Infinity };
/** Kept outside the bar: the first tap may open another page, whose own bar then gets the second tap. */
export function isDoubleTap(name: string, now = Date.now()): boolean {
  const again = last.name === name && now - last.at <= DOUBLE_TAP_MS;
  last = again ? { name: '', at: -Infinity } : { name, at: now };
  return again;
}

const pages = new Map<string, Set<() => void>>();
export function onScrollTop(name: string, go: () => void): () => void {
  const set = pages.get(name) ?? new Set();
  pages.set(name, set.add(go));
  return () => {
    set.delete(go);
  };
}
/** False when that page isn't open. */
export function scrollToTop(name: string): boolean {
  const set = pages.get(name);
  if (!set?.size) return false;
  set.forEach((go) => go());
  return true;
}
