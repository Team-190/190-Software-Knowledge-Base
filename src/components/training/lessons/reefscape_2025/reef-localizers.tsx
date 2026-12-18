import { useMemo, useState, type JSX } from 'react';
import { GREEN, INK, ORANGE, RobotTop, Text } from '../../figure/art';
import { curve, length, minus, type Point } from '../../model/field';
import { Check } from '../../simulator/Bench';
import { useClock } from '../rebuilt_2026/trip';
import { Frame, Say } from '../Frame';
import s from '../lessons.module.css';
import { Half25, REEF } from './field';

const SECONDS = 16;
// A made-up lap: away to the coral station and back to the reef, twice.
const LAP = curve([{ x: 2.6, y: 4.7 }, { x: 2.2, y: 2.4 }, { x: 1.4, y: 1.3 }, { x: 3.2, y: 2.2 }, { x: 5.6, y: 2.8 }, { x: 7.4, y: 5.4 }, { x: 5.4, y: 6.4 }, { x: 3.4, y: 6.2 }, { x: 1.4, y: 6.8 }, { x: 2.4, y: 5.4 }, { x: 3.45, y: 4.9 }], 400);
/** How far the wheels' guess is off after t seconds. Made up: slips only add up. */
const drift = (t: number): Point => ({ x: 0.045 * t + 0.002 * t * t, y: -0.03 * t });
const near = (p: Point) => length(minus(p, REEF)) < 2.3;

type Kind = 'odometry' | 'field' | 'reef';
const COLORS: Record<Kind, string> = { odometry: ORANGE, field: GREEN, reef: '#c47fe0' };
const NAMES: Record<Kind, string> = { odometry: 'Odometry', field: 'Field localizer', reef: 'Reef localizer' };

/** Three guesses of the same drive. Only the wheels drift forever; each localizer is pulled back by the tags it uses. */
export function ThreeGuesses(): JSX.Element {
  const [shown, setShown] = useState<Kind[]>(['odometry']);
  const { t, bar, box } = useClock(SECONDS);
  const i = Math.round((t / SECONDS) * (LAP.length - 1));
  const real = LAP[i];
  const at = (n: number) => (n / (LAP.length - 1)) * SECONDS;
  // The reef localizer was last fixed the last time the robot was near the reef.
  const fixed = useMemo(() => LAP.map((p, n) => n).map((n) => [...LAP.slice(0, n + 1).keys()].filter((m) => near(LAP[m])).at(-1) ?? 0), []);
  const guess: Record<Kind, Point> = {
    odometry: { x: real.x + drift(t).x, y: real.y + drift(t).y },
    field: { x: real.x + 0.06 * Math.sin(t * 3), y: real.y + 0.05 * Math.cos(t * 2.3) },
    reef: near(real) ? real : { x: real.x + drift(t).x - drift(at(fixed[i])).x, y: real.y + drift(t).y - drift(at(fixed[i])).y },
  };
  const off = (k: Kind) => Math.round(length(minus(guess[k], real)) * 100);
  const flip = (k: Kind) => (on: boolean) => setShown(on ? [...shown, k] : shown.filter((x) => x !== k));
  return (
    <Frame box={box}>
      <div className={s.controls}>
        {(Object.keys(NAMES) as Kind[]).map((k) => (
          <Check key={k} label={NAMES[k]} on={shown.includes(k)} set={flip(k)} />
        ))}
      </div>
      <Half25 label="The blue half of the field with the reef. A robot drives a lap; dashed robots show each guess of where it is. Odometry drifts further and further. The field localizer stays close everywhere. The reef localizer is exact near the reef and drifts away from it.">
        {({ X, Y }) => (
          <g>
            <circle cx={X(REEF.x)} cy={Y(REEF.y)} r={2.3 * (X(1) - X(0))} fill="#c47fe0" opacity="0.08" />
            <RobotTop x={X(real.x)} y={Y(real.y)} heading={0} size={9} />
            {shown.map((k) => (
              <g key={k}>
                <rect x={X(guess[k].x) - 9} y={Y(guess[k].y) - 9} width="18" height="18" rx="3" fill="none" stroke={COLORS[k]} strokeWidth="2.5" strokeDasharray="4 3" />
              </g>
            ))}
            {shown.map((k, n) => (
              <Text key={k} x={X(9) - 6} y={Y(8.05) + 16 + n * 16} text={`${NAMES[k]}: ${off(k)} cm off`} end bold color={COLORS[k]} />
            ))}
            <Text x={X(REEF.x)} y={Y(REEF.y) + 4} text="reef" middle color={INK} />
          </g>
        )}
      </Half25>
      {bar}
      <Say>{shown.length === 0 ? 'Pick a guess to follow.' : shown.includes('reef') && !near(real) ? 'Away from the reef, the reef localizer only has the wheels, so it drifts like odometry. Near the reef it snaps back.' : shown.includes('odometry') && t > 6 ? 'Odometry never gets corrected. Every slip stays in it.' : 'Play the lap and watch how far each guess gets from the real robot.'}</Say>
    </Frame>
  );
}
