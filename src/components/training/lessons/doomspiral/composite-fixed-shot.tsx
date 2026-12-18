import { useState, type JSX } from 'react';
import { BLUE, GREEN, ORANGE } from '../../figure/art';
import { Frame, Say, Slide } from '../Frame';
import { Timeline } from '../timeline';

const END = 4;
/** `until` watches one thing: the shooter. When it's ready, all four jobs stop, done or not. */
export function FourUntilReady(): JSX.Element {
  const [spin, setSpin] = useState(1.8);
  const [turn, setTurn] = useState(1);
  const cut = turn > spin;
  const shake = [];
  for (let i = 0; i * 0.25 < spin; i++) shake.push({ from: i * 0.25, to: Math.min(spin, (i + 1) * 0.25), color: i % 2 ? ORANGE : BLUE });
  return (
    <Frame>
      <Timeline
        aria-label="A timeline. Turning, speeding up and shaking start together. When the shooter is ready, they all stop and the spindexer feeds. If the robot takes longer to turn than the shooter takes to get ready, the turn is cut short."
        seconds={END}
        start="Button"
        marks={[{ at: spin, text: 'shooter ready', color: GREEN }]}
        rows={[
          { name: 'Turn the robot', bars: [{ from: 0, to: Math.min(turn, spin), text: cut ? 'cut short!' : 'turning', color: cut ? ORANGE : BLUE }, { from: turn, to: spin, text: 'facing right', color: GREEN }] },
          { name: 'Flywheel and hood', bars: [{ from: 0, to: spin, text: 'getting ready' }, { from: spin, to: END, text: 'ready', color: GREEN }] },
          { name: 'Spindexer', bars: [...shake, { from: spin, to: END, text: 'feeds', color: GREEN }] },
        ]}
      />
      <Slide name="Shooter takes" min={0.5} max={3} step={0.1} value={spin} set={setSpin} says={`${spin.toFixed(1)} s`} />
      <Slide name="Turning takes" min={0.2} max={3} step={0.1} value={turn} set={setTurn} says={`${turn.toFixed(1)} s`} />
      <Say>{cut ? 'The shooter was ready first, so the turn stopped halfway. The driver should face about the right way before pressing.' : 'Everything starts together. The shooter being ready ends it all, and feeding starts.'}</Say>
    </Frame>
  );
}
