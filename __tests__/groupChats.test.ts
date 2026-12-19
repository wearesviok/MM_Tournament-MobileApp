import { createInAppMessages } from '@/messaging/inAppMessages';
import { inGroup, lastLine } from '@/screens/messages/model';
import { createSquadServer } from '@/squad/server/server';

const as = (userId: string) => ({ userId });
async function setup(minors: string[] = []) {
  const messaging = createInAppMessages();
  const server = createSquadServer({ messaging });
  for (const id of ['a', 'b', 'c', 'd', 'e']) await server.syncUser({ id, name: `${id.toUpperCase()} Player`, minor: minors.includes(id), sports: [{ sport: 'football' }] as never });
  const connect = async (x: string, y: string) => {
    await server.sendFriendRequest(as(x), y);
    await server.respondFriendRequest(as(y), x, true);
  };
  return { messaging, server, connect };
}
async function withGroup() {
  const x = await setup();
  for (const id of ['b', 'c', 'd']) await x.connect('a', id);
  const { conversationId: id } = await x.server.createGroup(as('a'), { name: ' Sunday Turf Boys ', userIds: ['b', 'c'] });
  return { ...x, id };
}

test('a new group is under Groups for everyone in it, and nobody else', async () => {
  const { server, messaging, id } = await withGroup();
  expect(await server.listChats(as('b'))).toMatchObject([{ group: 'group', title: 'Sunday Turf Boys', last: null, faces: [{ id: 'a' }, { id: 'c' }] }]);
  messaging.send(id, { id: 'a', name: 'A Player' }, '7 AM?');
  const rows = await server.listChats(as('c'));
  expect(inGroup(rows, 'group')).toHaveLength(1);
  expect(inGroup(rows, 'team')).toHaveLength(0);
  expect(lastLine(rows[0]!)).toBe('A: 7 AM?');
  expect(await server.listChats(as('d'))).toEqual([]);
  await expect(server.getGroup(as('d'), id)).rejects.toThrow(/not in this group/);
});

test('a group needs a name and two connections', async () => {
  const { server } = await withGroup();
  await expect(server.createGroup(as('a'), { name: 'X Y', userIds: ['b'] })).rejects.toThrow(/at least 2/);
  await expect(server.createGroup(as('a'), { name: ' ', userIds: ['b', 'c'] })).rejects.toThrow(/Group name/);
  await expect(server.createGroup(as('a'), { name: 'X Y', userIds: ['b', 'e'] })).rejects.toThrow(/E Player can't be added/);
  expect((await server.listGroupPlayers(as('a'))).map((p) => p.id)).toEqual(['b', 'c', 'd']);
});

test('only the admin adds, removes and renames; a removed player loses the chat', async () => {
  const { server, messaging, id } = await withGroup();
  for (const go of [() => server.renameGroup(as('b'), id, 'Mine'), () => server.addToGroup(as('b'), id, 'd'), () => server.removeFromGroup(as('b'), id, 'c')]) await expect(go()).rejects.toThrow(/Only the group admin/);
  expect((await server.listGroupPlayers(as('a'), { groupId: id })).map((p) => p.id)).toEqual(['d']);
  expect((await server.addToGroup(as('a'), id, 'd')).members.map((m) => m.id)).toEqual(['a', 'b', 'c', 'd']);
  expect((await server.renameGroup(as('a'), id, 'Turf Kings')).name).toBe('Turf Kings');
  await server.removeFromGroup(as('a'), id, 'b');
  expect(await server.listChats(as('b'))).toEqual([]);
  expect(() => messaging.listMessages(id, 'b')).toThrow(/Only members/);
});

test('when the admin leaves, whoever joined first takes over', async () => {
  const { server, id } = await withGroup();
  await server.leaveGroup(as('a'), id);
  expect(await server.listChats(as('a'))).toEqual([]);
  expect(await server.getGroup(as('b'), id)).toMatchObject({ isAdmin: true, members: [{ id: 'b' }, { id: 'c' }] });
  expect((await server.getGroup(as('c'), id)).isAdmin).toBe(false);
});

test('a group never puts together blocked players, or a player under 18 with an adult they are not connected to', async () => {
  const { server, connect } = await setup(['d']);
  for (const id of ['b', 'c', 'e']) await connect('a', id);
  await server.sendFriendRequest(as('d'), 'a');
  await server.respondFriendRequest(as('a'), 'd', true);
  await server.blockPlayer(as('b'), 'c');
  await expect(server.createGroup(as('a'), { name: 'Mixed', userIds: ['b', 'c'] })).rejects.toThrow(/C Player can't be added/);
  await expect(server.createGroup(as('a'), { name: 'Mixed', userIds: ['b', 'd'] })).rejects.toThrow(/D can't be added/);
  const { conversationId } = await server.createGroup(as('a'), { name: 'Fine', userIds: ['b', 'e'] });
  expect(await server.listGroupPlayers(as('a'), { groupId: conversationId })).toEqual([]);
});
