import { useState, type JSX } from 'react';
import { GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type Moment = 'empty' | 'start' | 'ball';
const READ: Record<Moment, { speed: number; accel: number; name: string }> = {
  empty: { speed: 260, accel: 40, name: 'Spinning, empty' },
  start: { speed: 30, accel: 2600, name: 'Just started' },
  ball: { speed: 45, accel: 120, name: 'Ball caught' },
};

/** A ball makes the roller slow and steady. Starting up is slow too, but not steady. */
export function SlowAndSteady(): JSX.Element {
  const [moment, setMoment] = useState<Moment>('start');
  const { speed, accel } = READ[moment];
  const checks = [
    { name: 'Intaking algae', ok: true, why: 'the superstructure says so' },
    { name: 'Speed ≤ 70 rad/s', ok: speed <= 70, why: `${speed} rad/s` },
    { name: 'Speeding up < 1000 rad/s²', ok: accel < 1000, why: `${accel} rad/s²` },
  ];
  const yes = checks.every((c) => c.ok);
  return (
    <Frame>
      <Choice<Moment> label="Moment" options={(Object.keys(READ) as Moment[]).map((m) => [m, READ[m].name])} value={moment} set={setMoment} />
      <svg viewBox="0 0 330 186" className={s.art} role="img" aria-label="Three checks for algae: intaking algae, a slow roller, and a roller that isn't speeding up. All three must pass.">
        {checks.map((c, i) => (
          <g key={c.name}>
            <circle cx="20" cy={28 + i * 44} r="9" fill={c.ok ? GREEN : ORANGE} />
            <Text x={38} y={26 + i * 44} text={c.name} bold color="#fff" />
            <Text x={38} y={42 + i * 44} text={c.why} color={INK} />
          </g>
        ))}
        <Text x={20} y={170} text={yes ? 'has algae' : 'no algae'} bold color={yes ? GREEN : INK} />
      </svg>
      <Say>{moment === 'start' ? 'Slow, but only because it just started: it’s speeding up fast. Without that check, every intake would think it had a ball.' : moment === 'empty' ? 'Spinning freely: fast. No ball.' : 'Slow and steady: something is holding it back.'}</Say>
    </Frame>
  );
}
