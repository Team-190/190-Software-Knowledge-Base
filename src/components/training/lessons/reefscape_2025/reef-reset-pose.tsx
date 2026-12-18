import { useState, type JSX } from 'react';
import { GREEN, INK, ORANGE, Text } from '../../figure/art';
import type { Point } from '../../model/field';
import { Check } from '../../simulator/Bench';
import { Frame, Say } from '../Frame';
import { Half25 } from './field';
import s from '../lessons.module.css';

type Kind = 'field' | 'reef' | 'odometry';
const START: Point = { x: 7.2, y: 6.2 };
/** Where each guess was before auto started: left over from practice. Made up. */
const BEFORE: Record<Kind, Point> = { field: { x: 2.2, y: 1.6 }, reef: { x: 3.4, y: 5.5 }, odometry: { x: 1.4, y: 3.2 } };
const COLORS: Record<Kind, string> = { field: GREEN, reef: '#c47fe0', odometry: ORANGE };
const NAMES: Record<Kind, string> = { field: 'Field localizer', reef: 'Reef localizer', odometry: 'Odometry' };

/** Telling only some of the guesses where the robot is leaves the others somewhere else. */
export function TellAllThree(): JSX.Element {
  const [reset, setReset] = useState<Kind[]>(['field']);
  const where = (k: Kind) => (reset.includes(k) ? START : BEFORE[k]);
  const left = (Object.keys(NAMES) as Kind[]).filter((k) => !reset.includes(k));
  return (
    <Frame>
      <div className={s.controls}>
        {(Object.keys(NAMES) as Kind[]).map((k) => (
          <Check key={k} label={`Reset the ${NAMES[k].toLowerCase()}`} on={reset.includes(k)} set={(on) => setReset(on ? [...reset, k] : reset.filter((x) => x !== k))} />
        ))}
      </div>
      <Half25 label="The blue half of the field. The robot really stands at the auto's start. Each guess that was reset is there too. The ones that weren't are still where practice left them.">
        {({ X, Y }) => (
          <g>
            <rect x={X(START.x) - 12} y={Y(START.y) - 12} width="24" height="24" rx="3" fill="#1c4f8f" stroke="#fff" strokeWidth="2" />
            <Text x={X(START.x)} y={Y(START.y) - 18} text="really here" middle color={INK} />
            {(Object.keys(NAMES) as Kind[]).map((k, n) => (
              <rect key={k} x={X(where(k).x) - 9 + n * 3} y={Y(where(k).y) - 9 + n * 3} width="18" height="18" rx="3" fill="none" stroke={COLORS[k]} strokeWidth="2.5" strokeDasharray="4 3" />
            ))}
            {(Object.keys(NAMES) as Kind[]).map((k, n) => (
              <Text key={k} x={X(0.2)} y={Y(8.05) + 16 + n * 16} text={`${NAMES[k]}: ${reset.includes(k) ? 'here' : 'somewhere else'}`} bold color={COLORS[k]} />
            ))}
          </g>
        )}
      </Half25>
      <Say>{left.length === 0 ? 'All three agree, and they’re right.' : left.includes('reef') ? 'The reef localizer still thinks the robot is near the reef. Lining up would drive somewhere wrong.' : `The ${NAMES[left[0]].toLowerCase()} disagrees with the rest.`}</Say>
    </Frame>
  );
}
