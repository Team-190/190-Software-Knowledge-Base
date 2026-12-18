import { useState, type JSX } from 'react';
import { GREEN, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say, Slide as Range } from '../Frame';
import s from '../lessons.module.css';
import { Slide } from './slide';

type Typed = 'per' | 'radius';
const PER_TURN = 0.0798; // meters the slide moves for one pulley turn

/** GompeiLib thinks in drums: one turn moves 2π × the radius. Hand it the distance per turn as the radius, and it's off by 2π. */
export function PerTurnIsNotRadius(): JSX.Element {
  const [typed, setTyped] = useState<Typed>('per');
  const [turns, setTurns] = useState(2);
  const real = turns * PER_TURN;
  const radius = typed === 'per' ? PER_TURN : PER_TURN / (2 * Math.PI);
  const thinks = turns * 2 * Math.PI * radius;
  return (
    <Frame>
      <Choice<Typed> label="Drum radius" code options={[['per', '0.0798'], ['radius', '0.0798 / (2π)']]} value={typed} set={setTyped} />
      <svg viewBox="0 0 330 120" className={s.art} role="img" aria-label="The intake on its slide. The solid intake is where it really is after some pulley turns; the dashed one is where the code thinks it is.">
        <Slide x={150} y={80} out={Math.min(0.36, real)} ghost={Math.min(0.42, thinks)} color={typed === 'radius' ? GREEN : ORANGE} />
        <Text x={6} y={16} text={`really out ${(real * 100).toFixed(0)} cm`} bold color="#fff" />
        <Text x={6} y={34} text={`code thinks ${(thinks * 100).toFixed(0)} cm`} bold color={typed === 'radius' ? GREEN : ORANGE} />
      </svg>
      <Range name="Pulley turns" min={0} max={4} step={0.5} value={turns} set={setTurns} says={`${turns}`} />
      <Say>{typed === 'per' ? 'GompeiLib multiplies the radius by 2π for each turn. Given the distance per turn, it thinks the slide went more than six times as far.' : 'Divided by 2π first, one turn of this “drum” moves the slide the right distance.'}</Say>
    </Frame>
  );
}
