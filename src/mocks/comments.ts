import type { Sport } from '@/data/types';
import { highlights } from './highlights';
import { minutesAgo } from './time';

/** Sample comments under the sample videos (design preview). TODO(api): GET /highlights/:id/comments. */
export type VideoComment = {
  id: string;
  videoId: string;
  /** MM-ID of the writer; sample writers have none. */
  userId?: string;
  name: string;
  text: string;
  at: string;
};

const NAMES = ['Vishnu Prasad', 'Nithya Raj', 'Basil George', 'Reshma Nair', 'Hari Krishnan', 'Faisal Rahman', 'Merin Jose'];
const ANY = ['What a moment!', 'Watched this five times already.', 'Great camera work too.'];
const LINES: Partial<Record<Sport, string[]>> = {
  cricket: ['Timing at its best!', 'The crowd went wild here.', 'That changed the match.', 'Kochi cricket at its finest.'],
  football: ['Keeper had no chance!', 'What a touch before that.', 'Top corner stuff.', 'This team is going places.'],
  badminton: ['Those reflexes!', 'Footwork is unreal.', 'Never gave up on the shuttle.', 'Best rally of the day.'],
  pickleball: ['Such soft hands at the net.', 'Perfect placement!', 'Did not see that coming.', 'I need to learn this shot.'],
};

export const sampleComments: VideoComment[] = highlights.flatMap((v, n) => {
  const lines = [...ANY, ...(LINES[v.sport] ?? [])];
  const count = 3 + (n % 4);
  // Oldest first, and different people and lines from one video to the next.
  return Array.from({ length: count }, (_, i) => ({ id: `${v.id}-c${i}`, videoId: v.id, name: NAMES[(n + i) % NAMES.length]!, text: lines[(n * 2 + i) % lines.length]!, at: minutesAgo((count - i) * 17 + n) }));
});
