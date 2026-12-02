/**
 * Mock dates are generated relative to "now" so the design preview always
 * looks current (live matches today, tournaments next week, results last week).
 */
const DAY = 24 * 60 * 60 * 1000;

export function daysFromNow(days: number, hour = 9, minute = 0): string {
  const d = new Date(Date.now() + days * DAY);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export function minutesAgo(min: number): string {
  return new Date(Date.now() - min * 60 * 1000).toISOString();
}

export function dateOnly(days: number): string {
  return daysFromNow(days).slice(0, 10);
}
