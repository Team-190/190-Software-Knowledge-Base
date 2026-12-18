import { useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

const rad = (d: number) => (d * Math.PI) / 180;
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
const [CX, CY] = [165, 150];
// The post's direction points out of the reef, down the page. Its angle in the code is -90°.
const OUT = -90;

/** The arm reaches out of either side. Pick the side that needs less turning, and compare angles the short way round. */
export function LessTurning(): JSX.Element {
  const [heading, setHeading] = useState(150);
  const [wrapped, setWrapped] = useState(true);
  const want = { RIGHT: OUT - 90, LEFT: OUT + 90 }; // the robot's heading that puts that side at the reef
  const turn = (side: 'RIGHT' | 'LEFT') => (wrapped ? wrap(want[side] - heading) : want[side] - heading);
  const pick = Math.abs(turn('RIGHT')) <= Math.abs(turn('LEFT')) ? 'RIGHT' : 'LEFT';
  const truly = Math.abs(wrap(want.RIGHT - heading)) <= Math.abs(wrap(want.LEFT - heading)) ? 'RIGHT' : 'LEFT';
  const side = (d: number) => [CX + 46 * Math.cos(rad(heading + d)), CY - 46 * Math.sin(rad(heading + d))] as [number, number];
  return (
    <Frame>
      <svg viewBox="0 0 330 224" className={s.art} role="img" aria-label="A reef face at the top and the robot below it, from above. The arm can reach out of the robot's left or right side. The side that needs less turning to face the reef is picked.">
        <path d="M95 30H235" stroke={INK} strokeWidth="6" strokeLinecap="round" />
        <Text x={165} y={20} text="reef face" middle />
        <g transform={`translate(${CX} ${CY}) rotate(${-heading})`}>
          <rect x="-30" y="-30" width="60" height="60" rx="5" fill="#1d3552" stroke={BLUE} strokeWidth="2.5" />
          <path d="M8 -12L22 0L8 12" fill="none" stroke={INK} strokeWidth="2.5" />
        </g>
        {(['LEFT', 'RIGHT'] as const).map((x) => {
          const [px, py] = side(x === 'LEFT' ? 90 : -90);
          const on = x === pick;
          return (
            <g key={x}>
              <Arrow from={[CX, CY]} to={[px, py]} color={on ? GREEN : DIM} width={on ? 4 : 2} />
              <Text x={px + (px > CX ? 6 : -6)} y={py + 4} text={`${x.toLowerCase()} ${Math.round(Math.abs(turn(x)))}°`} end={px < CX} bold={on} color={on ? '#fff' : INK} />
            </g>
          );
        })}
      </svg>
      <Slide name="Heading" min={-180} max={180} step={10} value={heading} set={setHeading} says={`${heading}°`} />
      <Check label="Compare the short way round" on={wrapped} set={setWrapped} />
      <Say>{pick !== truly ? `Wrong side: ${Math.round(Math.abs(turn(truly)))}° looks like ${Math.round(Math.abs(turn(truly)) + 360)}° without wrapping, though both mean the same direction.` : `The ${pick.toLowerCase()} side needs less turning, so the robot lines up with that side at the reef.`}</Say>
    </Frame>
  );
}
