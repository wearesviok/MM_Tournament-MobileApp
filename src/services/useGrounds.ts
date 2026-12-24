import { useEffect, useState } from 'react';
import { groundsAt, loadGrounds, type GroundOption } from './teamChallenges';
import type { LatLng } from './tournaments';

/** The grounds for a sport at a date and time, read from the server when any of them changes. */
export function useGrounds(sport: string, date?: string, time?: string, centre?: LatLng): GroundOption[] {
  const key = `${sport}|${date}|${time}|${centre?.lat}|${centre?.lng}`;
  const [loaded, setLoaded] = useState<{ key: string; grounds: GroundOption[] }>();
  useEffect(() => {
    if (!date || !time) return;
    let alive = true;
    loadGrounds(sport, date, time, centre).then(
      (grounds) => alive && setLoaded({ key, grounds }),
      () => {},
    );
    return () => {
      alive = false;
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (loaded?.key === key) return loaded.grounds;
  return date && time ? groundsAt(sport, date, time) : [];
}
