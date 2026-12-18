import { useState, type JSX } from 'react';
import { BLUE, GREEN } from '../../figure/art';
import { Frame, Say, Slide } from '../Frame';
import { Timeline } from '../timeline';

/** The pose's command only hands out goals, all in one loop. The mechanisms then move on their own. */
export function HandsOutGoals({ parts = 'Elevator, Arm, Intake, Funnel' }: { /** This robot's mechanisms, comma-separated. */ parts?: string }): JSX.Element {
  const [now, setNow] = useState(0.1);
  const rows = [
    { name: 'Pose command', bars: [{ from: 0, to: 0.02, color: GREEN }] },
    ...parts.split(', ').map((name, i) => ({ name, bars: [{ from: 0.02, to: [0.9, 0.55, 0.35, 0.2][i] ?? 0.3, text: i < 2 ? 'moving' : undefined, color: BLUE }] })),
  ];
  return (
    <Frame>
      <Timeline aria-label="A timeline. The pose command runs for one loop at the start and sets four goals. Each mechanism keeps moving afterward, finishing at different times." seconds={1} rows={rows} now={now} />
      <Slide name="Time" min={0} max={1} step={0.02} value={now} set={setNow} says={`${now.toFixed(2)} s`} />
      <Say>{now < 0.02 ? 'In one loop, the command gives every mechanism its goal, and ends.' : 'The command is already over. Each mechanism’s periodic keeps moving it toward the goal it was given.'}</Say>
    </Frame>
  );
}
