import { useState, type JSX } from 'react';
import { BLUE, GREEN, INK, ORANGE, Text } from '../../figure/art';
import type { Point } from '../../model/field';
import { Check } from '../../simulator/Bench';
import { Frame, Say, useFrames } from '../Frame';
import { Half25 } from './field';
import s from '../lessons.module.css';

const REAL: Point = { x: 6.2, y: 5.6 };

/** A camera that sees no tags still reports, with a pose of zero: the field's corner. Each of those pulls the guess there. */
export function EmptyIsZero(): JSX.Element {
  const [skip, setSkip] = useState(false);
  const [guess, setGuess] = useState(REAL);
  const [clock, setClock] = useState(0);
  const [last, setLast] = useState<Point | null>(null);
  const box = useFrames((dt) => {
    const next = clock + dt;
    if (Math.floor(next / 0.4) > Math.floor(clock / 0.4)) {
      const n = Math.floor(next / 0.4);
      const empty = n % 2 === 1;
      const m = empty ? { x: 0, y: 0 } : { x: REAL.x + 0.1 * Math.sin(n), y: REAL.y + 0.1 * Math.cos(n * 1.7) };
      setLast(m);
      if (!(empty && skip)) setGuess({ x: guess.x + (m.x - guess.x) * 0.2, y: guess.y + (m.y - guess.y) * 0.2 });
    }
    setClock(next);
  });
  const off = Math.hypot(guess.x - REAL.x, guess.y - REAL.y);
  return (
    <Frame box={box}>
      <Check
        label="Skip empty results"
        on={skip}
        set={(on) => {
          setSkip(on);
          setGuess(REAL);
        }}
      />
      <Half25 label="The blue half of the field. The robot stands still. Two cameras report in turns: one sees a tag, the other sees nothing and reports the corner of the field. Unless empty results are skipped, the guess slides toward the corner.">
        {({ X, Y }) => (
          <g>
            {last && <path d={`M${X(last.x)} ${Y(last.y)}L${X(guess.x)} ${Y(guess.y)}`} stroke={last.x === 0 ? ORANGE : GREEN} strokeWidth="2" strokeDasharray="3 4" opacity={last.x === 0 && skip ? 0.25 : 1} />}
            <circle cx={X(0)} cy={Y(0)} r="7" fill={ORANGE} />
            <Text x={X(0) + 12} y={Y(0) - 8} text="(0, 0)" bold color={ORANGE} />
            <rect x={X(REAL.x) - 11} y={Y(REAL.y) - 11} width="22" height="22" rx="3" fill="#1c4f8f" stroke="#fff" strokeWidth="2" />
            <rect x={X(guess.x) - 9} y={Y(guess.y) - 9} width="18" height="18" rx="3" fill="none" stroke={BLUE} strokeWidth="2.5" strokeDasharray="4 3" />
            <Text x={X(8.8)} y={Y(8.05) + 16} text={`guess off by ${off.toFixed(1)} m`} end bold color={off > 0.3 ? ORANGE : INK} />
          </g>
        )}
      </Half25>
      <Say>{skip ? 'Only real sightings count, and the guess stays on the robot.' : 'Half the results are “nothing”, sent as the corner of the field. The estimator believes them.'}</Say>
    </Frame>
  );
}
