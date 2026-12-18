import { useState, type JSX } from 'react';
import { DIM, GREEN, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Choice, Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

type For = 'score' | 'feed';
/** How far off each part may be. Made up. Feeding covers a big area, so it's less picky. */
const CLOSE = { score: { Flywheel: 5, Hood: 1, Turret: 3 }, feed: { Flywheel: 20, Hood: 6, Turret: 3 } };
const FULL = { Flywheel: 40, Hood: 12, Turret: 20 };
const UNIT = { Flywheel: ' rad/s', Hood: '°', Turret: '°' };
type Name = keyof typeof FULL;

/** Every part has to be close enough at the same time. One that's off holds up the shot. */
export function AllAtOnce({ turret }: { turret?: boolean }): JSX.Element {
  const names: Name[] = turret ? ['Flywheel', 'Hood', 'Turret'] : ['Flywheel', 'Hood'];
  const [kind, setKind] = useState<For>('score');
  const [off, setOff] = useState({ Flywheel: 12, Hood: 0.5, Turret: 8 });
  const [locked, setLocked] = useState(false);
  const ok = (n: Name) => (n === 'Turret' && locked) || off[n] <= CLOSE[kind][n];
  const ready = names.every(ok);
  const bad = names.filter((n) => !ok(n));
  return (
    <Frame>
      {turret && <Choice<For> label="What the shot is for" options={[['score', 'Scoring'], ['feed', 'Feeding']]} value={kind} set={setKind} />}
      <svg viewBox={`0 0 330 ${names.length * 46 + 42}`} className={s.art} role="img" aria-label="A bar for each part showing how far it is from its goal, with a green part for close enough. The robot is ready only when every bar is in its green part.">
        {names.map((n, i) => {
          const w = (v: number) => (Math.min(FULL[n], v) / FULL[n]) * 200;
          const skip = n === 'Turret' && locked;
          return (
            <g key={n} transform={`translate(0 ${i * 46})`}>
              <Text x={6} y={25} text={n} bold color="#fff" />
              <rect x="84" y="8" width="200" height="26" rx="5" fill="#26282c" stroke={DIM} />
              <rect x="84" y="8" width={w(CLOSE[kind][n])} height="26" rx="5" fill={GREEN} fillOpacity={skip ? 0.1 : 0.4} />
              {skip ? <Text x={184} y={25.5} text="locked, so not asked" middle /> : <path d={`M${84 + w(off[n])} 4v34`} stroke={ok(n) ? '#9be3c0' : ORANGE} strokeWidth="5" strokeLinecap="round" />}
              <Text x={324} y={26} text={ok(n) ? '✓' : '✗'} end bold color={ok(n) ? '#9be3c0' : ORANGE} />
            </g>
          );
        })}
        <Text x={165} y={names.length * 46 + 26} text={ready ? 'atGoal() is true: shoot' : 'atGoal() is false: wait'} middle bold color={ready ? '#9be3c0' : ORANGE} />
      </svg>
      {names.map((n) => (
        <Slide key={n} name={`${n} off by`} min={0} max={FULL[n]} step={n === 'Hood' ? 0.5 : 1} value={off[n]} set={(v) => setOff({ ...off, [n]: v })} says={`${off[n]}${UNIT[n]}`} off={n === 'Turret' && locked} />
      ))}
      {turret && (
        <div className={s.controls}>
          <Check label="Turret is locked" on={locked} set={setLocked} />
        </div>
      )}
      <Say>{ready ? (kind === 'feed' ? 'Good enough to feed. The spot it’s aiming for is big.' : 'Everything is close at the same time.') : `Still waiting for the ${bad.join(' and the ').toLowerCase()}. Close on the others doesn’t help.`}</Say>
    </Frame>
  );
}
