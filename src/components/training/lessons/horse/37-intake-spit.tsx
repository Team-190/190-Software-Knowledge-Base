import { useState, type JSX } from 'react';
import { BLUE, DIM, FUEL, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { calm, Frame, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { IntakeSide, OUT, toward } from './intake';

const APART = 20;
const JAMMED = [214, 236, 258, 280];
/** Fuel rides the floor inside the robot, drops off its front, and leaves under the roller. */
const high = (x: number) => (x >= 204 ? 46 : x <= 178 ? 92 : 92 - ((x - 178) / 26) * 46);

/** Fuel only gets out if every part on its way is running backward. Where it piles up shows which part isn't. */
export function ClearTheJam(): JSX.Element {
  const [parts, setParts] = useState({ extend: false, rollers: false, floor: false });
  const [fuel, setFuel] = useState(JAMMED);
  const [out, setOut] = useState(0);
  const [spin, setSpin] = useState(0);
  const { extend, rollers, floor } = parts;
  const roller = 172 - (out / OUT) * 120;
  /** How far left the first piece can get. */
  const wall = extend && out === OUT ? (rollers ? -400 : roller + 24) : 200;
  const step = (dt: number) => {
    if (out !== (extend ? OUT : 0)) setOut(toward(out, extend ? OUT : 0, dt * 0.6));
    if (rollers || floor) setSpin((spin + dt * 300) % 36000);
    // Past the floor, only the roller pulls. On the floor, only the floor does.
    const next = fuel.map((x, i) => Math.max(x < 200 || floor ? x - dt * 70 : x, Math.min(x, wall + i * APART)));
    if (next.some((x, i) => x !== fuel[i])) setFuel(next);
  };
  const box = useFrames(step);
  const set = (name: keyof typeof parts) => (on: boolean) => {
    const now = { ...parts, [name]: on };
    setParts(now);
    if (!calm()) return;
    setOut(now.extend ? OUT : 0);
    if (now.floor) setFuel(JAMMED.map((_, i) => (now.extend ? (now.rollers ? -40 : 76) : 200) + i * APART));
  };
  const gone = fuel.every((x) => x < -10);
  const say = gone
    ? 'Clear! Every part on the way out was helping.'
    : !floor
      ? 'Nothing pushes the fuel back toward the intake. It sits on the roller floor.'
      : !extend
        ? 'The fuel moves back, then runs into the intake, which is closed.'
        : !rollers
          ? 'The door is open, but the roller is in the way. The fuel piles up behind it.'
          : 'There it goes.';
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 112" className={s.art} role="img" aria-label="The robot from the side with jammed fuel on its roller floor. The fuel can only leave if the floor runs backward, the intake is out, and the roller turns outward.">
        <g transform="translate(0 20)">
          <IntakeSide out={out} rollers={rollers ? 'out' : 'off'} spin={-spin} />
        </g>
        <path d="M200 55H322" stroke={floor ? BLUE : DIM} strokeWidth="5" strokeLinecap="round" />
        {floor && [218, 250, 282, 314].map((x) => <path key={x} d={`M${x} 66h-12m4 -4l-4 4l4 4`} stroke={BLUE} strokeWidth="2" fill="none" />)}
        {fuel.map((x, i) => (
          <circle key={i} cx={x} cy={high(x)} r="8" fill={FUEL} />
        ))}
        <Text x={326} y={26} text="stuck fuel" end />
      </svg>
      <div className={s.controls}>
        <Check label="Intake out" on={extend} set={set('extend')} />
        <Check label="Rollers outward" on={rollers} set={set('rollers')} />
        <Check label="Floor backward" on={floor} set={set('floor')} />
        <button
          type="button"
          onClick={() => {
            setFuel(JAMMED);
            setParts({ extend: false, rollers: false, floor: false });
          }}
        >
          Jam it again
        </button>
      </div>
      <p className={s.say} aria-live="polite">
        {say}
      </p>
    </Frame>
  );
}
