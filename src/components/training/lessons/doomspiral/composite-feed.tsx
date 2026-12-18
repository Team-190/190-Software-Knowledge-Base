import { useState, type JSX } from 'react';
import { GREEN, ORANGE } from '../../figure/art';
import { Choice, Frame, Say, Slide } from '../Frame';
import { Timeline } from '../timeline';

/** Feeding right away throws slow fuel. Waiting for "ready" makes the second job start when the first is done. */
export function UntilThen(): JSX.Element {
  const [way, setWay] = useState<'together' | 'then'>('together');
  const [spin, setSpin] = useState(1.5);
  const wait = way === 'then' ? spin : 0;
  return (
    <Frame>
      <Choice<'together' | 'then'> label="When to run the spindexer" options={[['together', 'Right away'], ['then', 'When it’s ready']]} value={way} set={setWay} />
      <Timeline
        aria-label="A timeline with the shooter speeding up and the spindexer. Started right away, the spindexer pushes fuel into a slow wheel. Started when the shooter is ready, every piece goes far enough."
        seconds={4}
        start="Button"
        marks={[{ at: spin, text: 'ready', color: GREEN }]}
        rows={[
          { name: 'Shooter', bars: [{ from: 0, to: spin, text: 'speeding up' }, { from: spin, to: 4, text: 'full speed', color: GREEN }] },
          { name: 'Spindexer', bars: [{ from: 0, to: wait, text: 'waiting', idle: true }, { from: wait, to: Math.max(wait, spin), text: 'too slow!', color: ORANGE }, { from: spin, to: 4, text: 'good throws', color: GREEN }] },
        ]}
      />
      <Slide name="Time to speed up" min={0.5} max={3} step={0.1} value={spin} set={setSpin} says={`${spin.toFixed(1)} s`} />
      <Say>{way === 'together' ? 'Everything in the orange part falls short.' : 'The second job starts exactly when the first one is done, however long that takes.'}</Say>
    </Frame>
  );
}
