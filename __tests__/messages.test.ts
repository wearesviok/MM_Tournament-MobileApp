import { createInAppMessages } from '@/messaging/inAppMessages';
import { chatTime, dayLabel, firstUnread, inGroup, lastLine, layoutMessages, unreadIn } from '@/screens/messages/model';
import { createSquadServer } from '@/squad/server/server';

const as = (userId: string) => ({ userId });
async function setup() {
  const messaging = createInAppMessages();
  const server = createSquadServer({ messaging });
  for (const id of ['a', 'b', 'c']) await server.syncUser({ id, name: `${id.toUpperCase()} Player`, sports: [{ sport: 'football' }] as never });
  const sq = await server.createSquad(as('a'), { name: 'Hill Rovers', sport: 'football', location: { state: 'Kerala', district: 'Ernakulam', city: 'Kochi' }, maxMembers: 8, position: 'Winger' } as never);
  const write = (id: string, who: string, text: string) => messaging.send(id, { id: who, name: `${who.toUpperCase()} Player` }, text);
  return { messaging, server, sq, write };
}

test('a chat with a player appears once something is written, for both of them', async () => {
  const { server, write } = await setup();
  const { conversationId } = await server.openDirectMessage(as('b'), 'c');
  expect(await server.listChats(as('b'))).toEqual([]);
  write(conversationId, 'b', 'Sunday?');
  const [mine] = await server.listChats(as('b'));
  const [theirs] = await server.listChats(as('c'));
  expect(mine).toMatchObject({ group: 'player', title: 'C Player', unread: 0, last: { mine: true } });
  expect(theirs).toMatchObject({ group: 'player', title: 'B Player', unread: 1, last: { mine: false } });
  expect(lastLine(mine!)).toBe('You: Sunday?');
});

test('a message to a team is under Teams for the sender and under Players for the captain', async () => {
  const { server, sq, write } = await setup();
  const { conversationId } = await server.messageSquad(as('b'), sq.id);
  write(conversationId, 'b', 'Can I join?');
  expect((await server.listChats(as('b')))[0]).toMatchObject({ group: 'team', title: 'Hill Rovers' });
  const captain = await server.listChats(as('a'));
  expect(inGroup(captain, 'player')[0]).toMatchObject({ title: 'B Player', unread: 1 });
  expect(inGroup(captain, 'all').map((r) => r.title).sort()).toEqual(['B Player', 'Hill Rovers']);
  expect(inGroup(captain, 'all', 'hill')).toHaveLength(1);
  expect(unreadIn(captain, 'all')).toBe(1);
  expect(inGroup(captain, 'team')[0]).toMatchObject({ title: 'Hill Rovers', last: null });
});

test('opening a chat clears only my unread count; nobody else sees the chat', async () => {
  const { messaging, server, write } = await setup();
  const { conversationId } = await server.openDirectMessage(as('a'), 'b');
  write(conversationId, 'a', 'One');
  write(conversationId, 'a', 'Two');
  expect(unreadIn(await server.listChats(as('b')), 'player')).toBe(2);
  messaging.markRead(conversationId, 'b');
  expect(unreadIn(await server.listChats(as('b')), 'player')).toBe(0);
  expect(await server.listChats(as('c'))).toEqual([]);
  expect(() => messaging.markRead(conversationId, 'c')).toThrow(/Only members/);
});

test('times: today, yesterday, this week, older', () => {
  const now = new Date(2026, 11, 18, 20, 0);
  expect(chatTime(new Date(2026, 11, 18, 18, 42).toISOString(), now)).toBe('6:42 PM');
  expect(chatTime(new Date(2026, 11, 17, 23, 0).toISOString(), now)).toBe('Yesterday');
  expect(chatTime(new Date(2026, 11, 14, 9, 0).toISOString(), now)).toBe('Mon');
  expect(chatTime(new Date(2026, 10, 2, 9, 0).toISOString(), now)).toBe('2 Nov');
});

test('the chat with a challenge opponent is under Teams once written in, one per team', async () => {
  const { server, write } = await setup();
  const team = { id: 'xt-1', name: 'Kochi Knights', initials: 'KNI' };
  const { conversationId } = await server.messageOpponent(as('b'), team);
  expect(await server.listChats(as('b'))).toEqual([]);
  write(conversationId, 'b', 'Which ball are we using?');
  expect((await server.messageOpponent(as('b'), team)).conversationId).toBe(conversationId);
  expect(await server.listChats(as('b'))).toMatchObject([{ group: 'team', title: 'Kochi Knights', opponent: team }]);
  expect((await server.messageOpponent(as('c'), team)).conversationId).not.toBe(conversationId);
});

test('a chat is split by day, by new messages, and by who wrote', () => {
  const now = new Date(2026, 11, 19, 20, 0);
  const m = (id: string, senderId: string, day: number, h: number) => ({ id, conversationId: 'g', senderId, senderName: senderId, text: id, sentAt: new Date(2026, 11, day, h).toISOString() });
  const msgs = [m('1', 'f', 18, 9), m('2', 'f', 19, 9), m('3', 'f', 19, 10), m('4', 'me', 19, 11), m('5', 'f', 19, 12), m('6', 'v', 19, 13)];
  expect(firstUnread(msgs, 'me', 2)).toBe('5');
  expect(firstUnread(msgs, 'me', 0)).toBeNull();
  const rows = layoutMessages(msgs, '3', now);
  expect(rows.map((r) => r.day)).toEqual(['Yesterday', 'Today', null, null, null, null]);
  expect(rows.map((r) => r.first)).toEqual([true, true, true, true, true, true]);
  expect(rows.map((r) => r.last)).toEqual([true, true, true, true, true, true]);
  const plain = layoutMessages(msgs, null, now);
  expect(plain[1]).toMatchObject({ first: true, last: false });
  expect(plain[2]).toMatchObject({ first: false, last: true, isNew: false });
  expect(dayLabel(new Date(2026, 11, 14, 9).toISOString(), now)).toMatch(/Mon,? 14 Dec/);
});
