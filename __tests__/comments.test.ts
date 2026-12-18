import { highlights } from '@/mocks/highlights';
import { addComment, cleanComment, COMMENT_MAX, commentName, commentsOf, removeComment } from '@/services/comments';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const me = { id: 'MM-1', name: 'Arun Thomas' };

it('every sample video has comments, each with its own id', () => {
  for (const v of highlights) expect(commentsOf(v.id).length).toBeGreaterThanOrEqual(3);
  const ids = highlights.flatMap((v) => commentsOf(v.id).map((x) => x.id));
  expect(new Set(ids).size).toBe(ids.length);
});

it('a new comment comes last under its own video and only its writer can delete it', async () => {
  const before = commentsOf('h1').length;
  const other = commentsOf('h2').length;
  await addComment('h1', me, '  Great \n goal  ');
  const mine = commentsOf('h1').at(-1)!;
  expect(mine).toMatchObject({ text: 'Great goal', name: 'Arun Thomas', userId: 'MM-1' });
  expect(commentsOf('h2')).toHaveLength(other);
  await removeComment(mine.id, 'MM-2');
  expect(commentsOf('h1')).toHaveLength(before + 1);
  await removeComment(mine.id, 'MM-1');
  expect(commentsOf('h1')).toHaveLength(before);
});

it('empty comments are not posted and long ones are cut', async () => {
  const before = commentsOf('h1').length;
  await addComment('h1', me, '   \n ');
  expect(commentsOf('h1')).toHaveLength(before);
  expect(cleanComment('a'.repeat(500))).toHaveLength(COMMENT_MAX);
});

it('a player under 18 is shown by first name and initial', () => {
  const now = new Date(2026, 11, 19);
  expect(commentName({ name: 'Arjun Mohan', dob: { dd: '01', mm: '01', yyyy: '2012' } }, now)).toBe('Arjun M.');
  expect(commentName({ name: 'Arun Thomas', dob: { dd: '01', mm: '01', yyyy: '1995' } }, now)).toBe('Arun Thomas');
});
