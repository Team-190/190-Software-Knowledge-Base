import { useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, FUEL, GREEN, INK, ORANGE, RobotTop, Text } from '../../figure/art';
import { rotate, type Point } from '../../model/field';
import { Choice, Frame, useCalm, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { Stick } from './drive';

type Side = 'blue' | 'red';
type Fix = 'none' | 'turn' | 'flip';
const RED = '#e5534b';
const rad = (d: number) => (d * Math.PI) / 180;
const [LEFT, TOP, WIDE, HIGH] = [12, 24, 306, 150];
const MIDDLE: Point = { x: LEFT + WIDE / 2, y: TOP + HIGH / 2 };
const SECONDS = 2.2;
const say = (v: number, ahead: string, behind: string) => `${Math.abs(Math.round(v * 100))}% ${v < -0.005 ? behind : ahead}`;

/**
 * The same push sent to the robot three ways. Positions here are in the drawing's own field axes: x to the
 * right (away from the blue wall) and y up (the blue driver's left), as WPILib has them.
 */
export function WhoseForward(): JSX.Element {
  const [side, setSide] = useState<Side>('blue');
  const [fix, setFix] = useState<Fix>('none');
  const [heading, setHeading] = useState(90);
  const [push, setPush] = useState<Point>({ x: 0, y: 0.8 }); // right and up on the stick
  const [t, setT] = useState(0);
  const box = useFrames((dt) => setT((x) => (x + dt) % (SECONDS + 0.7)));
  const restart = <T,>(set: (v: T) => void) => (v: T) => {
    setT(0);
    set(v);
  };
  // The driver's own directions: forward is away from them, and left is their left.
  const asked: Point = { x: push.y, y: -push.x };
  // What the robot hears as "toward your nose" and "toward your left".
  const turn = fix === 'none' ? 0 : heading + (fix === 'flip' && side === 'red' ? 180 : 0);
  const told = rotate(asked, -rad(turn));
  const goes = rotate(told, rad(heading));
  // Where they meant it to go: red's driver stands at the other end, facing back.
  const meant = side === 'blue' ? asked : { x: -asked.x, y: -asked.y };
  const size = Math.hypot(asked.x, asked.y);
  const good = size < 0.05 || Math.hypot(goes.x - meant.x, goes.y - meant.y) < 0.05;
  const still = useCalm();
  const far = 62 * Math.min(1, (still ? SECONDS : t) / SECONDS);
  const at = { x: MIDDLE.x + goes.x * far, y: MIDDLE.y - goes.y * far };
  const wall = side === 'blue' ? LEFT : LEFT + WIDE;
  const color = side === 'blue' ? BLUE : RED;
  return (
    <Frame box={box}>
      <Choice<Side> label="Alliance" options={[['blue', 'Blue driver'], ['red', 'Red driver']]} value={side} set={restart(setSide)} />
      <svg viewBox="0 0 330 286" className={s.art} role="img" aria-label="The field from above with the driver behind their wall and the robot in the middle. A dashed arrow shows where the driver means the robot to go. The robot goes that way only when the push is turned by its heading, and on red, by its flipped heading.">
        <rect x={LEFT} y={TOP} width={WIDE} height={HIGH} fill="#26282c" stroke={DIM} strokeWidth="2" />
        <path d={`M${LEFT} ${TOP}v${HIGH}`} stroke={BLUE} strokeWidth="5" />
        <path d={`M${LEFT + WIDE} ${TOP}v${HIGH}`} stroke={RED} strokeWidth="5" />
        <Text x={side === 'blue' ? wall + 10 : wall - 10} y={TOP + HIGH / 2 + 4} text={side === 'blue' ? '◀ driver' : 'driver ▶'} end={side === 'red'} bold color={color} />
        {size > 0.05 && <Arrow from={[MIDDLE.x, MIDDLE.y]} to={[MIDDLE.x + meant.x * 68, MIDDLE.y - meant.y * 68]} color={INK} dashed />}
        {size > 0.05 && <path d={`M${MIDDLE.x} ${MIDDLE.y}L${at.x} ${at.y}`} stroke={good ? GREEN : ORANGE} strokeWidth="4" />}
        <RobotTop x={at.x} y={at.y} heading={heading} size={13} />
        <Text x={MIDDLE.x} y={16} text="dashed: where the driver wants to go" middle />
        <Stick x={66} y={232} r={34} at={push} set={restart(setPush)} label="Driver's stick" />
        <Text x={118} y={202} text="The driver’s stick." bold />
        <Text x={118} y={218} text="Up is away from the driver," />
        <Text x={118} y={233} text={side === 'blue' ? 'which is right in this picture.' : 'which is left in this picture.'} />
        <Text x={118} y={256} text={`Robot hears: ${say(told.x, 'forward', 'backward')},`} color={FUEL} bold />
        <Text x={118} y={271} text={say(told.y, 'to its left', 'to its right')} color={FUEL} bold />
      </svg>
      <label className={s.slide}>
        <span>Facing</span>
        <input type="range" min={-180} max={180} step={15} value={heading} aria-label="Which way the robot faces" aria-valuetext={`${heading} degrees`} onChange={(e) => restart(setHeading)(Number(e.target.value))} />
        <span className={s.reading}>{heading}°</span>
      </label>
      <Choice<Fix> label="What the code does with the push" options={[['none', 'Send it as it is'], ['turn', 'Turn by heading'], ['flip', 'Flip for red, then turn']]} value={fix} set={restart(setFix)} />
      <p className={s.say} aria-live="polite">
        {good
          ? fix === 'none'
            ? 'This works only because of the way the robot happens to face. Turn it.'
            : fix === 'turn'
              ? 'It goes where the driver wants, whichever way it faces. Now try the other alliance.'
              : 'It goes where the driver wants, on either alliance.'
          : fix === 'none'
            ? '“Forward” means something different to the driver and the robot.'
            : 'Backwards! Headings are measured from the blue side, but this driver is looking from red.'}
      </p>
    </Frame>
  );
}
