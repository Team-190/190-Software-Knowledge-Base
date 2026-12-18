import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';
import { at, deg, DOWN, IN, joints, link, LINKS } from './fourbar';

const SCALE = 8.4;

/** The crank puts one joint somewhere. The last joint has to be the right distance from two points: two circles, two crossings. */
export function TwoCrossings(): JSX.Element {
  const [position, setPosition] = useState(80);
  const [side, setSide] = useState<'minus' | 'plus'>('minus');
  const j = joints(position);
  const right = side === 'minus';
  const c = right ? j.c : j.other;
  const angle = Math.round(deg(Math.atan2(c[1] - j.b[1], c[0] - j.b[0])));
  const dot = (p: [number, number], name: string, dx: number, dy: number, color = '#fff') => (
    <g>
      <circle cx={at(p)[0]} cy={at(p)[1]} r="5" fill="#26282c" stroke={color} strokeWidth="2.5" />
      <Text x={at(p)[0] + dx} y={at(p)[1] + dy} text={name} bold color={color} />
    </g>
  );
  return (
    <Frame>
      <svg viewBox="0 -34 330 242" className={s.art} role="img" aria-label="The four-bar linkage. A circle as big as the coupler is centered on the end of the crank, and a circle as big as the follower is centered on the fixed joint. They cross in two places. The real linkage uses the upper one. The other one is folded back across itself.">
        <g fill="none" strokeWidth="1.5" strokeDasharray="4 5">
          <circle cx={at(j.b)[0]} cy={at(j.b)[1]} r={LINKS.coupler * SCALE} stroke="#8fbcf2" />
          <circle cx={at(j.d)[0]} cy={at(j.d)[1]} r={LINKS.follower * SCALE} stroke={INK} />
        </g>
        <g fill="none" strokeLinecap="round">
          <path d={link(j.a, j.d)} stroke={DIM} strokeWidth="9" opacity="0.6" />
          <path d={link(j.a, j.b)} stroke={BLUE} strokeWidth="6" />
          <path d={link(j.b, c)} stroke="#8fbcf2" strokeWidth="5" />
          <path d={link(c, j.d)} stroke={INK} strokeWidth="5" />
        </g>
        {dot(j.a, '1', -16, 5, BLUE)}
        {dot(j.b, '2', -6, -11)}
        {dot(right ? j.other : j.c, '', 0, 0, DIM)}
        {dot(c, '3', 9, right ? -6 : 16, right ? GREEN : ORANGE)}
        {dot(j.d, '4', 10, 10)}
      </svg>
      <Slide name="Crank" min={IN} max={DOWN} value={position} set={setPosition} says={`${position}°`} />
      <Choice<'minus' | 'plus'> label="Which crossing" options={[['minus', '− √ …'], ['plus', '+ √ …']]} value={side} set={setSide} />
      <Say>
        {right ? `The coupler points at ${angle}°. The minus sign picks the crossing that the real linkage uses.` : `${angle}° fits the link lengths too, but the linkage would be folded across itself. One wrong sign gets you this.`}
      </Say>
    </Frame>
  );
}
