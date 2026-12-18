import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Choice, Frame, Say } from '../Frame';
import { Timeline } from '../timeline';

type Level = 'L2' | 'L3' | 'L4';

/** Some steps only happen sometimes: L4 starts at L3, and only the low levels stow afterward. */
export function StepsThatDepend(): JSX.Element {
  const [level, setLevel] = useState<Level>('L4');
  const [atL4, setAtL4] = useState(false);
  const viaL3 = level === 'L4' && !atL4;
  const stow = level !== 'L4';
  return (
    <Frame>
      <Choice<Level> label="Selected height" options={[['L2', 'L2'], ['L3', 'L3'], ['L4', 'L4']]} value={level} set={setLevel} />
      <Check label="Already at L4" on={atL4} set={setAtL4} />
      <Timeline
        aria-label="The score command's steps: go to a height, wait for auto-align, score, and stow. Going to L4 from somewhere else goes to L3 first; only L2 and L3 stow at the end."
        seconds={3}
        rows={[
          { name: viaL3 ? 'Go to L3' : `Go to ${level}`, bars: [{ from: 0, to: 0.05, color: viaL3 ? GREEN : BLUE }] },
          { name: 'Wait: aligned', bars: [{ from: 0.05, to: 1.4, text: 'driving onto the post', color: BLUE }] },
          { name: `Score ${level}`, bars: [{ from: 1.4, to: 2.2, color: BLUE }] },
          { name: 'Stow', bars: stow ? [{ from: 2.2, to: 2.3, color: GREEN }] : [{ from: 2.2, to: 3, text: 'skipped', color: DIM, idle: true }] },
        ]}
      />
      <Say>{viaL3 ? 'L4 from elsewhere waits at L3 while lining up. Scoring then takes it the rest of the way, through the graph.' : stow ? `After ${level}, the robot stows by itself.` : 'Already at L4: go straight there. After L4 it stays up, ready to score again.'}</Say>
    </Frame>
  );
}
