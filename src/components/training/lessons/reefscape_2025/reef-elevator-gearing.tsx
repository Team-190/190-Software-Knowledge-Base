import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';
import { Lift } from './elevator';

const RATIO = 4;
const DRUM = 2.256; // inches across, made round for the drawing
const K = 120; // drawing units per meter

/** Motor turns become height through two numbers. Each one is easy to get backward. */
export function MotorToHeight(): JSX.Element {
  const [turns, setTurns] = useState(8);
  const [radius, setRadius] = useState(false);
  const [divide, setDivide] = useState(false);
  const real = ((turns / RATIO) * Math.PI * DRUM * 0.0254); // meters the carriage really rose
  const r = (radius ? DRUM / 2 : DRUM) * 0.0254;
  const thinks = (divide ? turns / RATIO : turns * RATIO) * 2 * Math.PI * r;
  const right = radius && divide;
  return (
    <Frame>
      <svg viewBox="0 0 330 220" className={s.art} role="img" aria-label="An elevator beside a motor and drum. The solid carriage is where it really is. The dashed one is where the code thinks it is. They only match when the radius is half the diameter and the motor's turns are divided by the gear ratio.">
        <circle cx="62" cy="186" r="16" fill="#34373d" stroke={INK} strokeWidth="2" transform={`rotate(${turns * 36} 62 186)`} />
        <path d={`M62 186L62 172`} stroke={ORANGE} strokeWidth="3" transform={`rotate(${turns * 36} 62 186)`} />
        <Text x={62} y={160} text="motor" middle />
        <circle cx="118" cy="186" r="22" fill="#34373d" stroke={INK} strokeWidth="2" />
        <path d="M118 186L118 164" stroke={GREEN} strokeWidth="3" transform={`rotate(${(turns / RATIO) * 360} 118 186)`} />
        <Text x={8} y={216} text={`drum: ${DRUM} in across`} />
        <Lift x={240} floor={206} top={196} at={Math.min(176, real * K)} ghost={Math.min(176, thinks * K)} />
        <Text x={8} y={16} text={`really ${(real * 100).toFixed(0)} cm`} bold color="#fff" />
        <Text x={8} y={34} text={`code thinks ${(thinks * 100).toFixed(0)} cm`} bold color={right ? GREEN : ORANGE} />
        <path d="M80 186H96" stroke={DIM} strokeWidth="2" />
      </svg>
      <Slide name="Motor turns" min={0} max={16} value={turns} set={setTurns} says={`${turns}`} />
      <div className={s.controls}>
        <Check label="Use half the drum’s width" on={radius} set={setRadius} />
        <Check label="Fewer drum turns than motor turns" on={divide} set={setDivide} />
      </div>
      <Say>{right ? 'The dashed carriage is on the real one. One drum turn lifts it by the drum’s circumference.' : !divide ? `The motor turns ${RATIO} times for every drum turn. The code has it the other way, so it thinks the carriage went way higher.` : 'A radius is half the width. Typed as the whole width, every height comes out double.'}</Say>
    </Frame>
  );
}
