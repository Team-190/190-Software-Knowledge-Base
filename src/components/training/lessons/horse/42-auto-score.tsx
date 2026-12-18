import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { calm, Choice, Frame, useFrames } from '../Frame';
import s from '../lessons.module.css';

const END = 8;
const X = (t: number) => 92 + (t / END) * 232;

/** Aiming and shooting never finish by themselves. In a parallel group, that holds up the auto forever. In a race, the timer ends it. */
export function FirstToFinish(): JSX.Element {
  const [kind, setKind] = useState<'parallel' | 'race'>('parallel');
  const [limit, setLimit] = useState(4);
  const [t, setT] = useState(0);
  const box = useFrames((dt) => t < END && setT(Math.min(END, t + dt * 1.6)));
  const again = () => setT(calm() ? END : 0);
  const race = kind === 'race';
  const over = race && t >= limit;
  const lane = (i: number, name: string, stops: number, color: string) => {
    const y = 18 + i * 44;
    const to = Math.min(t, stops);
    return (
      <g key={name}>
        <Text x={4} y={y + 20} text={name} bold />
        <rect x={X(0)} y={y} width={X(END) - X(0)} height="30" rx="5" fill="#26282c" />
        <rect x={X(0)} y={y} width={X(to) - X(0)} height="30" rx="5" fill={color} />
        {t >= stops && <Text x={X(to) + 8} y={y + 20} text={name === 'Timer' ? 'done' : 'stopped'} />}
      </g>
    );
  };
  return (
    <Frame box={box}>
      <Choice<'parallel' | 'race'>
        label="Kind of group"
        code
        options={[['parallel', 'parallel'], ['race', 'race']]}
        value={kind}
        set={(v) => {
          setKind(v);
          again();
        }}
      />
      <svg viewBox="0 0 330 204" className={s.art} role="img" aria-label="Three bars run side by side: aim, shoot and a timer. Aim and shoot never finish by themselves. In a race, the timer finishing stops the other two, and the next step of the auto starts. In a parallel group, the next step never starts.">
        {lane(0, 'Aim', race ? limit : Infinity, '#1c5cab')}
        {lane(1, 'Shoot', race ? limit : Infinity, '#1c5cab')}
        {lane(2, 'Timer', limit, '#6b3a26')}
        <path d={`M${X(limit)} 10V146`} stroke={ORANGE} strokeWidth="2" strokeDasharray="4 4" />
        <Text x={4} y={172} text="Next step" bold />
        <rect x={X(0)} y="152" width={X(END) - X(0)} height="30" rx="5" fill="#26282c" stroke={over ? GREEN : DIM} strokeWidth={over ? 2 : 1} />
        {over && <rect x={X(limit)} y="152" width={X(t) - X(limit)} height="30" rx="5" fill="#1f7a53" />}
        <Text x={over ? X(limit) + 8 : X(0) + 10} y={172} text={over ? 'driving away' : 'waiting for the group…'} color={over ? '#fff' : INK} />
        <Text x={X(0)} y={199} text="0 s" />
        <path d={`M${X(t)} 10V184`} stroke={BLUE} strokeWidth="1.5" />
        <Text x={X(END)} y={199} text={`${END} s`} end />
      </svg>
      <label className={s.slide}>
        <span>Timer</span>
        <input type="range" min={1} max={6} step={1} value={limit} onChange={(e) => setLimit(Number(e.target.value))} aria-valuetext={`${limit} seconds`} />
        <span className={s.reading}>{limit} s</span>
      </label>
      <button type="button" onClick={again}>
        Play again
      </button>
      <p className={s.say} aria-live="polite">
        {race ? 'The first one to finish ends it for everyone. Aiming and shooting never finish, so it’s always the timer.' : 'A parallel group waits for everyone. Aiming and shooting never finish, so the auto is stuck here.'}
      </p>
    </Frame>
  );
}
