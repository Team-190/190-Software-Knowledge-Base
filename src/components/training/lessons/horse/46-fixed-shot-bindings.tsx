import { useState, type JSX } from 'react';
import { BLUE, DIM, FUEL, INK, ORANGE, RobotTop, Text } from '../../figure/art';
import { inField, length, minus, type Point } from '../../model/field';
import { Choice, Frame } from '../Frame';
import s from '../lessons.module.css';
import { deg, HalfField, HUB, mx, my } from './map';

export type Spots = Record<string, Point & { button: string; name: string; short: string }>;
/** About where each shot is taken from. */
const SPOTS: Spots = {
  CORNER: { x: 0.6, y: 0.6, button: 'Y', name: 'in the corner', short: 'Corner' },
  FRONT_TOWER: { x: 1.75, y: 3.73, button: 'A', name: 'in front of the tower', short: 'Front' },
  SIDE_TOWER: { x: 0.6, y: 2.55, button: 'X', name: 'beside the tower', short: 'Side' },
};

/** A fixed shot always shoots the same distance. It only goes in from its own spot. */
export function ThreeSpots({ spots = SPOTS, cut = 2.6, nose = 180, shooter = 'shooter is on the back', blind }: { spots?: Spots; /** Meters of the field's far side to leave out. */ cut?: number; /** Which way the shooter points from the nose, in degrees. */ nose?: number; shooter?: string; /** The direction comes from the button too, not from where the robot is. */ blind?: boolean }): JSX.Element {
  const all = Object.keys(spots);
  const [at, setAt] = useState(all[0]);
  const [pressed, setPressed] = useState(all[1]);
  const robot = spots[at];
  const toHub = minus(HUB, blind ? spots[pressed] : robot);
  const way = Math.atan2(toHub.y, toHub.x);
  const far = length(minus(HUB, spots[pressed]));
  const lands = inField({ x: robot.x + far * Math.cos(way), y: robot.y + far * Math.sin(way) }, 0.3);
  const off = far - length(minus(HUB, robot));
  const good = at === pressed;
  return (
    <Frame>
      <HalfField top={cut} aria-label="The blue side of the field with a few marked spots, each with its own button. A shot with the matching button lands in the hub. Another button's shot lands short or goes too far.">
        {all.map((k) => (
          <g key={k}>
            <circle cx={mx(spots[k].x)} cy={my(spots[k].y, cut)} r="21" fill="none" stroke={k === at ? 'none' : DIM} strokeWidth="2" strokeDasharray="4 4" />
            <circle cx={mx(spots[k].x) + 32} cy={my(spots[k].y, cut) + 14} r="11" fill={k === pressed ? '#1c5cab' : '#3b3e45'} stroke={k === pressed ? '#fff' : DIM} strokeWidth="2" />
            <Text x={mx(spots[k].x) + 32} y={my(spots[k].y, cut) + 18.5} text={spots[k].button} middle bold color="#fff" />
          </g>
        ))}
        <path d={`M${mx(robot.x)} ${my(robot.y, cut)}Q${(mx(robot.x) + mx(lands.x)) / 2} ${(my(robot.y, cut) + my(lands.y, cut)) / 2 - 46} ${mx(lands.x)} ${my(lands.y, cut)}`} fill="none" stroke={FUEL} strokeWidth="2.5" strokeDasharray="2 6" strokeLinecap="round" />
        <RobotTop x={mx(robot.x)} y={my(robot.y, cut)} heading={deg(way) - nose} size={14} />
        <circle cx={mx(lands.x)} cy={my(lands.y, cut)} r="8" fill={FUEL} stroke={good ? '#fff' : ORANGE} strokeWidth="2.5" />
        <Text x={322} y={cut ? 196 : 300} text={good ? 'In!' : blind ? 'Miss' : off < 0 ? 'Too short' : 'Too far'} end bold color={good ? '#9be3c0' : '#ffb59a'} />
        <Text x={322} y={cut ? 18 : 92} text={shooter} end color={INK} />
      </HalfField>
      <div className={s.controls}>
        <span>Robot is in:</span>
        <Choice<string> label="Where the robot is" options={all.map((k) => [k, spots[k].short])} value={at} set={setAt} />
      </div>
      <div className={s.controls}>
        <span>Driver holds:</span>
        <Choice<string> label="Which button is held" options={all.map((k) => [k, spots[k].button])} value={pressed} set={setPressed} />
      </div>
      <p className={s.say} aria-live="polite">
        {good ? 'Right spot, right button. The code never checked where it was. It trusted the driver.' : `${spots[pressed].button} always shoots as if the robot is ${spots[pressed].name}, wherever it really is.`}
      </p>
    </Frame>
  );
}
