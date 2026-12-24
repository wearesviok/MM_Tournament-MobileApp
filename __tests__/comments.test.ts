import { addComment, cleanComment, COMMENT_MAX, commentName, commentsOf, loadComments, removeComment } from '@/services/comments';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const me = { id: 'MM-1', name: 'Arun Thomas' };

const calls: string[] = [];
beforeEach(() => {
  calls.length = 0;
  let n = 0;
  globalThis.fetch = jest.fn(async (url: string, init: { method: string; body?: string }) => {
    calls.push(`${init.method} ${String(url).split('/v1')[1]}`);
    const videoId = String(url).split('/highlights/')[1]?.split('/')[0] ?? '';
    const row = (text: string) => ({ id: `cmt_${++n}`, videoId, userId: 'MM-1', name: 'Arun Thomas', text, at: '2026-12-01T10:00:00Z' });
    const data = init.method === 'POST' ? row(JSON.parse(init.body!).text) : videoId === 'h3' ? [row('From the server')] : [];
    const status = init.method === 'DELETE' ? 204 : 200;
    return { status, headers: { get: () => null }, text: async () => (status === 204 ? '' : JSON.stringify({ data })) };
  }) as never;
});

it('loads the comments of a video from the server', async () => {
  await loadComments('h3');
  expect(commentsOf('h3').map((c) => c.text)).toEqual(['From the server']);
});

it('posts a cleaned comment and deletes it on the server, only for its writer', async () => {
  await addComment('h1', me, '  Great \n goal  ');
  const mine = commentsOf('h1').at(-1)!;
  expect(mine).toMatchObject({ text: 'Great goal', userId: 'MM-1' });
  await removeComment(mine.id, 'MM-2');
  expect(commentsOf('h1')).toHaveLength(1);
  await removeComment(mine.id, 'MM-1');
  expect(commentsOf('h1')).toHaveLength(0);
  expect(calls).toEqual(['POST /highlights/h1/comments', `DELETE /comments/${mine.id}`]);
});

it('empty comments are not posted and long ones are cut', async () => {
  await addComment('h1', me, '   \n ');
  expect(calls).toEqual([]);
  expect(cleanComment('a'.repeat(500))).toHaveLength(COMMENT_MAX);
});

it('a player under 18 is shown by first name and initial', () => {
  const now = new Date(2026, 11, 19);
  expect(commentName({ name: 'Arjun Mohan', dob: { dd: '01', mm: '01', yyyy: '2012' } }, now)).toBe('Arjun M.');
  expect(commentName({ name: 'Arun Thomas', dob: { dd: '01', mm: '01', yyyy: '1995' } }, now)).toBe('Arun Thomas');
});
