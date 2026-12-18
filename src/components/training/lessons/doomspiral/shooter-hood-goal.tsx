import { useState, type JSX } from 'react';
import { BLUE, DIM, INK, Text } from '../../figure/art';
import { Frame, Say, Slide } from '../Frame';
import { Launcher, lookup } from '../horse/shooter';
import s from '../lessons.module.css';

type Goal = 'SCORE' | 'FEED' | 'STOW';
/** A goal is a name. The angle behind it can change as the robot moves, or never. */
export function NamesNotAngles(): JSX.Element {
  const [far, setFar] = useState(2);
  const [goal, setGoal] = useState<Goal>('SCORE');
  const angle: Record<Goal, number> = { SCORE: lookup(far).hood, FEED: 30, STOW: 0 };
  return (
    <Frame>
      <svg viewBox="0 0 330 176" className={s.art} role="img" aria-label="Three goals: SCORE, FEED and STOW, each with the hood angle it means right now. SCORE changes with the distance. STOW is always zero.">
        {(['SCORE', 'FEED', 'STOW'] as const).map((g, i) => (
          <g key={g} transform={`translate(${4 + i * 109} 4)`}>
            <rect width="104" height="166" rx="8" fill={g === goal ? '#1c3f6b' : '#26282c'} stroke={g === goal ? BLUE : DIM} strokeWidth={g === goal ? 3 : 1.5} />
            <Text x={52} y={22} text={g} middle bold color="#fff" />
            <g transform="translate(56 94) scale(.62)">
              <Launcher hood={angle[g]} aim={g !== 'STOW'} lit={g === goal} />
            </g>
            <Text x={52} y={156} text={`${angle[g].toFixed(0)}°`} middle bold color={g === goal ? '#fff' : INK} />
          </g>
        ))}
      </svg>
      <Slide name="Distance" min={1.1} max={4.5} step={0.1} value={far} set={setFar} says={`${far.toFixed(1)} m`} />
      <div className={s.controls}>
        {(['SCORE', 'FEED', 'STOW'] as const).map((g) => (
          <button key={g} type="button" aria-pressed={g === goal} onClick={() => setGoal(g)}>
            {g}
          </button>
        ))}
      </div>
      <Say>{goal === 'SCORE' ? 'RobotState works out this angle from the distance. Drive and watch it.' : goal === 'FEED' ? 'RobotState answers this one too, from its feed table.' : 'Nothing to look up. Any goal that isn’t a shot means 0.'}</Say>
    </Frame>
  );
}
