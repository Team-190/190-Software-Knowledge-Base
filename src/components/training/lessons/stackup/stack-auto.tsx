import { useState, type JSX } from 'react';
import { GREEN, ORANGE, RobotTop, Text } from '../../figure/art';
import { Frame, Say, Slide } from '../Frame';
import { Half25 } from '../reefscape_2025/field';
import { STACK_A_LEFT } from '../reefscape_2025/paths25';

// The 4 Piece Left auto's steps, in order. `path` is the path driven during that step.
const STEPS: { text: string; path?: number; post?: string }[] = [
  { text: 'Reset the pose to path 1’s start' },
  { text: 'Pick the RIGHT post', post: 'RIGHT' },
  { text: 'Drive path 1', path: 0 },
  { text: 'Elevator to L4' },
  { text: 'Align, and wait for the elevator' },
  { text: 'Score, then stow' },
  { text: 'Drive path 2 while intaking; pick LEFT', path: 1, post: 'LEFT' },
  { text: 'Elevator to L4, align, score, stow' },
  { text: 'Drive path 3 while intaking; pick RIGHT', path: 2, post: 'RIGHT' },
  { text: 'Elevator to L4, align, score, stow' },
  { text: 'Drive path 4 while intaking…', path: 3 },
];

/** One long sequence: each step starts when the last ends. Step through it on the field. */
export function OneLongSequence(): JSX.Element {
  const [i, setI] = useState(2);
  const step = STEPS[i];
  const done = STEPS.slice(0, i).filter((x) => x.path !== undefined).map((x) => x.path!);
  const at = (() => {
    if (step.path !== undefined) return STACK_A_LEFT[step.path].points[Math.floor(STACK_A_LEFT[step.path].points.length / 2)];
    if (!done.length) return STACK_A_LEFT[0].points[0];
    const last = STACK_A_LEFT[done[done.length - 1]].points;
    return last[last.length - 1];
  })();
  const post = [...STEPS.slice(0, i + 1)].reverse().find((x) => x.post)?.post;
  return (
    <Frame>
      <Half25 label="The blue half of the field with StackUp's four paths for the 4 Piece Left auto. Paths already driven are green, the one being driven is orange, and the robot is drawn where the current step happens.">
        {({ X, Y }) => (
          <g>
            {STACK_A_LEFT.map((p, j) => (
              <path key={p.name} d={p.points.map(([x, y], n) => `${n ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join('')} fill="none" stroke={step.path === j ? ORANGE : done.includes(j) ? GREEN : '#4a4d53'} strokeWidth={step.path === j ? 3.5 : 2.5} strokeLinecap="round" />
            ))}
            <RobotTop x={X(at[0])} y={Y(at[1])} heading={0} size={8} />
            <Text x={6} y={16} text={`${i + 1}. ${step.text}`} bold color="#fff" />
          </g>
        )}
      </Half25>
      <Slide name="Step" min={0} max={STEPS.length - 1} value={i} set={setI} says={`${i + 1} of ${STEPS.length}`} />
      <Say>{i === 0 ? 'Odometry starts where path 1 starts, flipped for red. Otherwise the first path would be followed from the wrong place.' : `Scoring on the ${post ?? '—'} post next. ${step.path !== undefined && step.path > 0 ? 'The path decides when this step ends; the intake runs alongside it.' : 'This step ends before the next one starts.'}`}</Say>
    </Frame>
  );
}
