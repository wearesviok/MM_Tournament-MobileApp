type Hours = { opensAt: number | null; eveningFrom: number | null; closesAt: number | null; eveningPrice: number | null };

/** Opening, evening and closing hours only make sense together, in that order. The server checks the same. */
export function hourErrors({ opensAt: open, closesAt: close, eveningFrom: turn, eveningPrice: evening }: Hours): { closesAt?: string; eveningFrom?: string } {
  const e: { closesAt?: string; eveningFrom?: string } = {};
  if ((open === null) !== (close === null)) e.closesAt = 'Set both the opening and closing hour.';
  else if (open !== null && close !== null && close <= open) e.closesAt = 'Closing has to be after opening.';
  if ((evening === null) !== (turn === null)) e.eveningFrom = 'Set both the evening price and the hour it starts.';
  else if (turn !== null && !(open !== null && close !== null && open < turn && turn < close)) e.eveningFrom = 'The evening has to start between opening and closing.';
  return e;
}
