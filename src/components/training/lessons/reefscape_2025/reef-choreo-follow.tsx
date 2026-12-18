import { useMemo, useState, type JSX } from 'react';
import { BLUE, DIM, INK, ORANGE, RobotTop, Text } from '../../figure/art';
import { curve } from '../../model/field';
import { Check } from '../../simulator/Bench';
import { useClock } from '../rebuilt_2026/trip';
import { Frame, Say } from '../Frame';
import s from '../lessons.module.css';

export { PathTuner } from '../horse/51-auto-backup-shoot';

const LONG = 4; // seconds
const STEP = 0.02;
const N = LONG / STEP;
// A practice path, in drawing units.
const PATH = curve([{ x: 26, y: 150 }, { x: 96, y: 62 }, { x: 188, y: 120 }, { x: 300, y: 48 }], N);
const line = (p: { x: number; y: number }[]) => p.map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join('');
const BUMP = 70; // the step where it gets hit

/** The plan's speed keeps up with the path, and the correction undoes what went wrong. It takes both. */
export function SpeedAndFix(): JSX.Element {
  const [speed, setSpeed] = useState(true);
  const [fix, setFix] = useState(false);
  const { t, bar, box } = useClock(LONG);
  const drove = useMemo(() => {
    const p = [{ ...PATH[0] }];
    for (let i = 0; i < N; i++) {
      const [a, want, next] = [p[i], PATH[i], PATH[i + 1]];
      const hit = i >= BUMP && i < BUMP + 10 ? 3 : 0;
      p.push({ x: a.x + (speed ? next.x - want.x : 0) + (fix ? (want.x - a.x) * 0.05 : 0), y: a.y + (speed ? next.y - want.y : 0) + (fix ? (want.y - a.y) * 0.05 : 0) + hit });
    }
    return p;
  }, [speed, fix]);
  const i = Math.min(N, Math.round(t / STEP));
  const [robot, plan] = [drove[i], PATH[i]];
  return (
    <Frame box={box}>
      <div className={s.controls}>
        <Check label="Drive at the plan’s speed" on={speed} set={setSpeed} />
        <Check label="Correct toward the plan" on={fix} set={setFix} />
      </div>
      <svg viewBox="0 0 330 190" className={s.art} role="img" aria-label="A robot following a curved path, with a dashed robot where the plan is. Something hits the robot part way. With only the plan's speed it stays off the path. With only a correction it trails behind. With both it stays with the plan.">
        <path d={line(PATH)} fill="none" stroke={DIM} strokeWidth="2" strokeDasharray="5 5" />
        <path d={line(drove.slice(0, i + 1))} fill="none" stroke={BLUE} strokeWidth="3" />
        <Text x={PATH[BUMP].x} y={PATH[BUMP].y - 26} text={i >= BUMP ? 'bump!' : ''} middle bold color={ORANGE} />
        <RobotTop x={plan.x} y={plan.y} heading={0} ghost size={11} />
        <RobotTop x={robot.x} y={robot.y} heading={0} size={11} />
        <Text x={324} y={184} text="dashed: the plan right now" end color={INK} />
      </svg>
      {bar}
      <Say>{speed && fix ? 'It keeps up, and the bump is gone a moment later.' : speed ? 'It moves exactly like the plan. But after the bump it’s beside the path, and nothing notices.' : fix ? 'It chases the plan, but it only moves once it’s already behind. So it’s always behind.' : 'Nobody tells it to move.'}</Say>
    </Frame>
  );
}
