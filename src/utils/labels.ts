import type { AgeGroup, Ground, Participation, Tournament } from '@/data/types';
import type { TKey, TVars } from '@/i18n';
import { formatINR } from './format';

type T = (key: TKey, vars?: TVars) => string;

/** Plain-word labels, so a first-time user never has to decode jargon. */
export function entryLabel(t: T, p: Participation): string {
  return p === 'team' ? t('labels.entryTeam') : p === 'doubles' ? t('labels.entryDoubles') : t('labels.entrySolo');
}

export function ageLabel(t: T, a: AgeGroup): string {
  if (a === 'Open') return t('labels.ageOpen');
  if (a.startsWith('U-')) return t('labels.ageUnder', { n: a.slice(2) });
  return t('labels.ageOver', { n: a.replace('+', '') });
}

export function feeLabel(t: T, tr: Pick<Tournament, 'entryFee' | 'feeUnit'>): string {
  if (tr.entryFee === 0) return t('labels.freeEntry');
  const price = formatINR(tr.entryFee);
  return tr.feeUnit === 'team'
    ? t('labels.feePerTeam', { price })
    : tr.feeUnit === 'pair'
      ? t('labels.feePerPair', { price })
      : t('labels.feePerPlayer', { price });
}

export function spotsLabel(t: T, tr: Pick<Tournament, 'slotsTotal' | 'slotsFilled'>): { text: string; left: number } {
  const left = Math.max(0, tr.slotsTotal - tr.slotsFilled);
  return { left, text: left === 0 ? t('labels.full') : left === 1 ? t('labels.spotLeft') : t('labels.spotsLeft', { n: left }) };
}

export function groundPriceLabel(t: T, g: Pick<Ground, 'pricePerHour'>): string {
  return g.pricePerHour === 0 ? t('labels.groundFree') : t('labels.groundFrom', { price: formatINR(g.pricePerHour) });
}

/** "5–6 Dec", "30 Nov – 14 Dec", "9 Dec". */
export function shortDateRange(startIso: string, endIso: string): string {
  const s = new Date(startIso);
  const e = new Date(endIso);
  const mon = (d: Date) => d.toLocaleDateString('en-IN', { month: 'short' });
  if (startIso.slice(0, 10) === endIso.slice(0, 10)) return `${s.getDate()} ${mon(s)}`;
  if (s.getMonth() === e.getMonth()) return `${s.getDate()}–${e.getDate()} ${mon(e)}`;
  return `${s.getDate()} ${mon(s)} – ${e.getDate()} ${mon(e)}`;
}
