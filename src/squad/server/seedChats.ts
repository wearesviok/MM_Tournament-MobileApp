import { messaging } from '@/messaging';
import type { SquadServer } from './server';

const ME = 'MM-482913';

/** Sample chats for the demo user, so the Messages page has something to show. [sender, minutes ago, text] */
export async function seedChats(server: SquadServer) {
  const write = (id: string, lines: [string, number, string][]) => {
    for (const [from, ago, text] of lines) {
      const m = messaging.send(id, { id: from, name: server.store.users.get(from)?.name ?? 'Player' }, text);
      // The in-app adapter hands back its own row; samples are older than "now".
      m.sentAt = new Date(Date.now() - ago * 60_000).toISOString();
      if (from === ME) messaging.markRead(id, ME);
    }
  };
  const direct = async (who: string, lines: [string, number, string][]) => write((await server.openDirectMessage({ userId: ME }, who)).conversationId, lines);
  await direct('MM-310013', [[ME, 2900, 'Good game today']]);
  await direct('MM-204876', [['MM-204876', 1500, 'Shuttle Hub has a court at 6'], [ME, 1490, 'Great, see you there']]);
  await direct('MM-310001', [[ME, 130, 'Are you free on Sunday morning?'], ['MM-310001', 95, 'Yes, 7 AM works for me']]);
  for (const sq of server.store.squads.values()) {
    if (!sq.conversationId || !messaging.isMember(sq.conversationId, ME)) continue;
    if (sq.name === 'Kakkanad Strikers') write(sq.conversationId, [['MM-310002', 80, 'Who is bringing the kit?'], ['MM-310001', 40, 'Practice moved to 6 PM']]);
    if (sq.name === 'Kochi Blue Waves FC') write(sq.conversationId, [['MM-310005', 1700, 'Well played everyone']]);
  }
}
