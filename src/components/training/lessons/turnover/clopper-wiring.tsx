import { useState, type JSX } from 'react';
import { Frame, Say, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { Hopper, STOPPED, turn, type Volts } from './clopper';

const SLOTS: [keyof Volts, string][] = [
  ['floor', 'Roller floor'],
  ['top', 'Tunnel, top'],
  ['bottom', 'Tunnel, bottom'],
  ['side', 'Side rollers'],
];
const name = (k: keyof Volts) => SLOTS.find(([x]) => x === k)![1];

/** Four slots, all the same type. The order you fill them in is all that says which motor is which. */
export function OrderMatters(): JSX.Element {
  const [given, setGiven] = useState<(keyof Volts)[]>(['top', 'floor', 'bottom', 'side']);
  const [run, setRun] = useState<keyof Volts>('floor');
  const [turned, setTurned] = useState(STOPPED);
  const real = given[SLOTS.findIndex(([k]) => k === run)];
  const volts = { ...STOPPED, [real]: 8 };
  const box = useFrames((dt) => setTurned((t) => turn(t, volts, dt)));
  const up = (i: number) => setGiven(given.map((x, j) => (j === i - 1 ? given[i] : j === i ? given[i - 1] : x)));
  const right = SLOTS.every(([k], i) => given[i] === k);
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 196" className={s.art} role="img" aria-label={`The hopper from above. The code asked for the ${name(run).toLowerCase()}, and the ${name(real).toLowerCase()} is turning.`}>
        <Hopper id="om" volts={volts} turned={turned} mark={run} />
      </svg>
      <table className={s.table}>
        <thead>
          <tr>
            <th style={{ textAlign: 'left' }}>The clopper’s slot</th>
            <th style={{ textAlign: 'left' }}>What you put in</th>
            <th>Move</th>
          </tr>
        </thead>
        <tbody>
          {SLOTS.map(([k, title], i) => (
            <tr key={k} data-on={run === k || undefined}>
              <td style={{ textAlign: 'left' }}>
                <button type="button" aria-pressed={run === k} onClick={() => setRun(k)}>
                  Run {title.toLowerCase()}
                </button>
              </td>
              <td style={{ textAlign: 'left' }}>{name(given[i])}</td>
              <td>
                <button type="button" disabled={!i} aria-label={`Move ${name(given[i])} up`} onClick={() => up(i)}>
                  ↑
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Say>{right ? 'All four are in order.' : real === run ? `That one is right. Run the others.` : `The code thinks it’s running the ${name(run).toLowerCase()}. It builds without a complaint.`}</Say>
    </Frame>
  );
}
