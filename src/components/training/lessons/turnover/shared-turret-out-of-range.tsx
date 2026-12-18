import { useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';
import { MAX, show } from './turret';

const AHEAD = 0.1;
const FROM = 505; // the part of the line that's shown
const x = (a: number) => 10 + ((a - FROM) / (MAX + 45 - FROM)) * 310;

/** A moving turret needs to know early. Ask where it will be in a tenth of a second, not only where it is. */
export function TooLateToStop(): JSX.Element {
  const [angle, setAngle] = useState(580);
  const [speed, setSpeed] = useState(400);
  const [look, setLook] = useState(false);
  const soon = angle + speed * AHEAD;
  const now = angle >= MAX;
  const says = look ? soon >= MAX : now;
  const hits = soon >= MAX && speed > 0;
  return (
    <Frame>
      <svg viewBox="0 0 330 124" className={s.art} role="img" aria-label="The end of the turret's range, at 615 degrees. A blue dot shows where the turret is. A dashed dot shows where it will be in a tenth of a second, which can be past the end.">
        <path d={`M4 62H${x(MAX)}`} stroke={DIM} strokeWidth="8" />
        <rect x={x(MAX)} y="30" width="10" height="64" rx="2" fill={ORANGE} />
        <Text x={x(MAX) + 5} y={20} text="615°, end of the cables" middle />
        {Math.abs(speed) > 30 && <Arrow from={[x(angle) + Math.sign(speed) * 13, 62]} to={[x(soon) - Math.sign(speed) * 12, 62]} color={look ? '#fff' : DIM} />}
        <circle cx={x(soon)} cy="62" r="10" fill="none" stroke={look ? INK : DIM} strokeWidth="2" strokeDasharray="4 3" />
        <circle cx={x(angle)} cy="62" r="10" fill={BLUE} stroke="#fff" strokeWidth="2" />
        <Text x={x(angle)} y={92} text={show(angle)} middle bold color="#86b6ef" />
        <Text x={165} y={117} text={`outOfRange() says ${says ? 'yes' : 'no'}`} middle bold color={says ? ORANGE : GREEN} />
      </svg>
      <Slide name="Angle" min={510} max={MAX} value={angle} set={setAngle} says={show(angle)} />
      <Slide name="Speed" min={-400} max={400} step={20} value={speed} set={setSpeed} says={`${show(speed)}/s`} />
      <div className={s.controls}>
        <Check label="Look 0.1 s ahead" on={look} set={setLook} />
      </div>
      <Say>{says ? (now ? 'It’s already at the end.' : 'Not there yet, but about to be. There’s still time to stop.') : hits ? `It says everything is fine. In 0.1 s the turret will be at ${show(soon)}, past its cables.` : speed < 0 ? 'It’s moving away from this end, so there’s no rush, even close to it.' : 'Plenty of room.'}</Say>
    </Frame>
  );
}
