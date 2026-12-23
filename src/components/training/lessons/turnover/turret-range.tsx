import { useState, type JSX } from 'react';
import { ORANGE, Text } from '../../figure/art';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';
import { AngleLine, lineX, MAX, show, Turret, wrap } from './turret';

/** The same direction has several angles. Plain math picks one that can be a whole turn away. */
export function SameWayTwice(): JSX.Element {
  const [now, setNow] = useState(400);
  const [target, setTarget] = useState(20);
  const marks = [-1, 0, 1, 2].map((n) => target + 360 * n);
  const pick = now + wrap(target - now);
  const here = pick >= 0 && pick <= MAX;
  const turnPlain = Math.abs(target - now);
  return (
    <Frame>
      <svg viewBox="0 0 330 222" className={s.art} role="img" aria-label="The turret from above, and a line with every angle from 0 to 615 degrees. Green dots on the line are all the angles that point at the target. The closest dot to where the turret is now is the big one.">
        <Turret x={165} y={62} heading={90} angle={now + 90} good={Math.abs(pick - now) < 2} />
        <path d={`M165 62L${165 + 90 * Math.cos(((target + 90) * Math.PI) / 180)} ${62 - 90 * Math.sin(((target + 90) * Math.PI) / 180)}`} stroke="#2fa873" strokeWidth="2" strokeDasharray="4 5" />
        <AngleLine y={170} now={now} marks={marks} pick={pick} />
        {target >= 0 && turnPlain > Math.abs(pick - now) + 1 && <path d={`M${lineX(now)} 196C${lineX(now)} 218 ${lineX(target)} 218 ${lineX(target)} 182`} fill="none" stroke={ORANGE} strokeWidth="2" strokeDasharray="5 4" />}
        <Text x={6} y={16} text={`turret: ${show(now)}`} bold color="#86b6ef" />
        <Text x={6} y={34} text={`target: ${show(target)}`} bold color="#9be3c0" />
      </svg>
      <Slide name="Turret" min={0} max={MAX} step={5} value={now} set={setNow} says={show(now)} />
      <Slide name="Target" min={-180} max={180} step={5} value={target} set={setTarget} says={show(target)} />
      <Say>
        {`Going to ${show(target)} as it’s written: turn ${Math.round(turnPlain)}°. Going to ${show(pick)}, which points the same way: ${Math.round(Math.abs(pick - now))}°.`}
        {!here && ' But that one is past the end of the cables, so GompeiLib’s turret turns the long way round instead.'}
      </Say>
    </Frame>
  );
}
