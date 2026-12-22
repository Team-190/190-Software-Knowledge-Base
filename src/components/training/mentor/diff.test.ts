import assert from 'node:assert/strict';
import { test } from 'node:test';
import { diffLines } from './diff.ts';

const marks = (before: string, after: string) => diffLines(before, after).map((l) => `${l.kind === 'add' ? '+' : l.kind === 'del' ? '-' : ' '}${l.text}`);

test('the first version is all new; the same text has no changes', () => {
  assert.deepEqual(marks('', 'a\nb'), ['-', '+a', '+b']);
  assert.deepEqual(marks('a\nb', 'a\nb'), [' a', ' b']);
});

test('a changed line reads old then new, with line numbers from the newer version', () => {
  const d = diffLines('a\nb\nc', 'a\nB\nc\nd');
  assert.deepEqual(
    d.map((l) => `${l.kind}:${l.text}:${l.n ?? ''}`),
    ['same:a:1', 'del:b:', 'add:B:2', 'same:c:3', 'add:d:4'],
  );
});
