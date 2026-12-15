import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { LOOP, Scheduler, type Program } from './scheduler.ts';

/** What WPILib 2027's real CommandScheduler did with each program: [command, first loop, last loop, how it ended]. */
const traces: Record<string, { program: Program; presses: [string, number, number][]; loops: number; spans: unknown[][] }> = JSON.parse(
  readFileSync(new URL('./wpilib-traces.json', import.meta.url), 'utf8'),
);

for (const [name, { program, presses, loops, spans }] of Object.entries(traces)) {
  test(`schedules like WPILib: ${name.replace('_', ' ')}`, () => {
    const s = new Scheduler(program);
    for (let i = 0; i < loops; i++) s.run(Object.fromEntries(presses.map(([b]) => [b, presses.some((p) => p[0] === b && i >= p[1] && i < p[2])])));
    const mine = s.spans.map((x) => [x.row, Math.round(x.from / LOOP), ...(x.to === undefined ? [] : [Math.round(x.to / LOOP), x.end])]);
    assert.deepEqual(mine, spans);
  });
}

test('states follow the commands that set them', () => {
  const s = new Scheduler({ states: { Rollers: 'IDLE' }, bindings: [{ button: 'A', how: 'whileTrue', run: { name: 'Collect', sets: { Rollers: 'INTAKE' }, after: { Rollers: 'IDLE' } } }] });
  s.run({ A: true });
  assert.equal(s.state.Rollers, 'INTAKE');
  s.run({});
  assert.equal(s.state.Rollers, 'IDLE');
});
