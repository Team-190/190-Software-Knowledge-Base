import { useState, type JSX } from 'react';
import { GREEN, ORANGE } from '../../figure/art';
import { Choice, Frame, Say, Slide } from '../Frame';
import { Timeline } from '../timeline';

type Kind = 'parallel' | 'deadline';
/** Holding never ends by itself. Somebody has to decide when the next step starts. */
export function WhoEndsIt(): JSX.Element {
  const [kind, setKind] = useState<Kind>('parallel');
  const [path, setPath] = useState(4);
  const ends = kind === 'deadline';
  return (
    <Frame>
      <Choice<Kind> label="How the two are joined" options={[['parallel', 'parallel'], ['deadline', 'deadline']]} value={kind} set={setKind} code />
      <Timeline
        aria-label="The path and the hold command side by side, then scoring. In a parallel, holding never ends, so scoring never starts. With the path as the deadline, scoring starts when the path ends."
        seconds={15}
        marks={ends ? [{ at: path, text: 'path ends', color: GREEN }] : []}
        rows={[
          { name: 'Follow the path', bars: [{ from: 0, to: path, text: 'driving' }, { from: path, to: 15, text: ends ? '' : 'done', idle: true }] },
          { name: 'Hold the fuel', bars: [{ from: 0, to: ends ? path : 15, text: ends ? 'holding' : 'still holding, forever', color: ends ? undefined : ORANGE }] },
          { name: 'Stop and score', bars: ends ? [{ from: path, to: 15, text: 'scoring', color: GREEN }] : [{ from: 0, to: 15, text: 'waiting for both to end', idle: true }] },
        ]}
      />
      <Slide name="The path takes" min={2} max={8} step={0.5} value={path} set={setPath} says={`${path} s`} />
      <Say>{ends ? 'Holding ends when the path does, however long that is.' : 'A parallel waits for everyone. Holding never ends, so the robot never shoots.'}</Say>
    </Frame>
  );
}
