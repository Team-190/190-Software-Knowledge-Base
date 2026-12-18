import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Frame, Say, Slide, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { Panel } from '../rebuilt_2026/panel';
import { rad, show, Turret } from './turret';

const KEYS = {
  G5: { on: 'lock', does: 'lock or unlock the turret' },
  G6: { on: '+', does: 'nudge the turret zero' },
  G7: { on: '−', does: 'nudge the turret zero' },
  H6: { on: '↻', does: 'turn slowly, while held' },
  H7: { on: '↺', does: 'turn slowly, while held' },
};
const [X, Y, HX, HY] = [96, 112, 282, 46];
const AIM = (Math.atan2(Y - HY, HX - X) * 180) / Math.PI;

/** The turret aims where it thinks the hub is. If its zero is off, every aim is off by the same angle. */
export function ZeroIsOff(): JSX.Element {
  const [off, setOff] = useState(-14);
  const [robot, setRobot] = useState(0);
  const [stuck, setStuck] = useState<number>(); // the angle on the robot, once it's locked or moved by hand
  const [locked, setLocked] = useState(false);
  const [held, setHeld] = useState('');
  const angle = stuck === undefined ? AIM + off : robot + stuck;
  const box = useFrames((dt) => held[0] === 'H' && setStuck((stuck ?? AIM + off - robot) + (held === 'H6' ? -25 : 25) * dt));
  const miss = angle - AIM;
  const good = Math.abs(miss) < 2;
  const press = (key: string, down: boolean) => {
    setHeld(down ? key : '');
    if (!down) return;
    if (key === 'G6' || key === 'G7') setOff(off + (key === 'G6' ? 2 : -2));
    if (key === 'G5') {
      setLocked(!locked);
      setStuck(locked ? undefined : (stuck ?? AIM + off - robot));
    }
    if (key[0] === 'H') setStuck(stuck ?? AIM + off - robot);
  };
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 180" className={s.art} role="img" aria-label="Turnover from above with its turret pointing near the hub. Its zero is off, so it misses by the same angle wherever the robot faces. Nudging the zero fixes it.">
        <rect x={HX - 24} y={HY - 24} width="48" height="48" fill="#1d3552" stroke={BLUE} strokeWidth="2.5" />
        <Text x={HX} y={HY + 4} text="hub" middle />
        <path d={`M${X} ${Y}L${HX} ${HY}`} stroke={INK} strokeWidth="1.5" strokeDasharray="4 5" />
        <path d={`M${X} ${Y}L${X + 215 * Math.cos(rad(angle))} ${Y - 215 * Math.sin(rad(angle))}`} stroke={good ? GREEN : ORANGE} strokeWidth="2.5" strokeDasharray="2 6" strokeLinecap="round" />
        <Turret x={X} y={Y} heading={robot} angle={angle} good={good} size={34} />
        <Text x={326} y={150} text={good ? 'on the hub' : `${show(Math.abs(miss))} off`} end bold color={good ? '#9be3c0' : '#ffb59a'} />
        <Text x={326} y={170} text={locked ? 'locked' : stuck === undefined ? 'aiming by itself' : 'turned by hand'} end color={DIM} />
      </svg>
      <Slide name="Robot turns" min={-60} max={60} step={2} value={robot} set={setRobot} says={show(robot)} />
      <Panel keys={KEYS} held={held ? [held] : []} press={press} />
      <div className={s.controls}>
        <button type="button" disabled={stuck === undefined} onClick={() => {
          setStuck(undefined);
          setLocked(false);
        }}>
          Aim by itself again
        </button>
      </div>
      <Say>{locked ? 'Locked to the robot. Now the driver has to aim by turning. Useful if the turret breaks.' : stuck !== undefined ? 'Turned by hand. It stays there until the shooter gets a new goal.' : good ? 'Nudging the zero fixed every direction at once. Turn the robot to check.' : 'It aims by itself, but it misses. Turn the robot: it always misses by the same angle. Nudge it with G6 or G7.'}</Say>
    </Frame>
  );
}
