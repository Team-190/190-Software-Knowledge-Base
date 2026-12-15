import assert from 'node:assert/strict';
import { test } from 'node:test';
import { problems } from './validate.ts';

const base = { engine: 'commands', ask: 'What happens?', options: ['a', 'b'], answer: 0, because: 'It does.' };
const program = (run: unknown, more = {}) => ({ ...base, with: { variants: [{ name: 'One', bindings: [{ button: 'A', how: 'onTrue', run }] }], ...more } });

test('accepts a good entry', () => {
  assert.deepEqual(problems(program({ sequence: [{ name: 'Aim', on: 'drive' }, { until: 'ready' }] }, { conditions: ['ready'] })), []);
});

test('says what is wrong', () => {
  const says = (entry: unknown, what: RegExp) => assert.match(problems(entry).join('\n'), what);
  says(undefined, /no interactive/);
  says({ ...program({ wait: 1 }), answer: 2 }, /index of an option/);
  says({ ...program({ wait: 1 }), options: [true, false] }, /quote true/);
  says({ ...program({ wait: 1 }), engine: 'nope' }, /unknown engine/);
  says(program({ until: 'ready' }), /nothing on the page can switch on/);
  says(program({ name: 'Aim', sets: { Goal: 'X' } }), /isn't in "states"/);
  says(program({ parallel: [{ name: 'Aim', on: 'drive' }, { name: 'Go', on: 'drive' }] }), /WPILib refuses/);
  says({ ...base, engine: 'field', with: { kind: 'target' } }, /needs "target"/);
  says({ ...base, engine: 'units', with: { kind: 'furlongs' } }, /no kind/);
  says({ ...base, engine: 'loop', with: { jobs: [{ name: 'a', reads: ['x'] }] } }, /no job makes/);
});
