import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, RobotTop, Text } from '../../figure/art';
import { useGrip } from '../horse/drive';
import { calm, Frame, Say, useFrames } from '../Frame';
import { toward } from '../horse/intake';
import s from '../lessons.module.css';

const [X, Y, RING] = [200, 96, 52];
/** After the path, a correction drives the robot closer, and quits as soon as it's close enough. */
export function CloseEnough(): JSX.Element {
  const [robot, setRobot] = useState({ x: 70, y: 40 });
  const [from, setFrom] = useState(robot);
  const [going, setGoing] = useState(false);
  const off = Math.hypot(robot.x - X, robot.y - Y);
  const near = off <= RING;
  const move = (dt: number) => {
    const left = toward(off, RING - 1, dt * 70);
    return { x: X + ((robot.x - X) * left) / off, y: Y + ((robot.y - Y) * left) / off };
  };
  const box = useFrames((dt) => {
    if (!going) return;
    if (near) setGoing(false);
    else setRobot(move(dt));
  });
  const put = (x: number, y: number) => {
    const p = { x: Math.max(20, Math.min(310, x)), y: Math.max(20, Math.min(172, y)) };
    setRobot(p);
    setFrom(p);
    setGoing(false);
  };
  const grip = useGrip(put);
  const tried = from.x !== robot.x || from.y !== robot.y;
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 192" className={s.art} role="img" aria-label="Where the path ends, with a circle half a meter around it. Outside the circle, the correction drives the robot closer. Inside, it doesn't run.">
        <path d={`M4 120C60 190 120 130 ${X} ${Y}`} fill="none" stroke={DIM} strokeWidth="2.5" strokeDasharray="5 5" />
        <circle cx={X} cy={Y} r={RING} fill={near ? '#2fa87330' : '#ffffff0c'} stroke={near ? GREEN : INK} strokeWidth="2" strokeDasharray="5 5" />
        <circle cx={X} cy={Y} r="4" fill={INK} />
        <Text x={X} y={Y + 18} text="path ends" middle />
        <Text x={X} y={Y + RING + 18} text="close enough" middle color="#9be3c0" />
        {tried && <path d={`M${from.x} ${from.y}L${robot.x} ${robot.y}`} stroke={BLUE} strokeWidth="2.5" />}
        <g
          {...grip}
          tabIndex={0}
          role="slider"
          aria-label="Where the robot stopped"
          aria-valuenow={Math.round(off)}
          aria-valuetext={near ? 'close enough' : 'too far'}
          onKeyDown={(e) => {
            const by = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key];
            if (!by) return;
            e.preventDefault();
            put(robot.x + by[0], robot.y + by[1]);
          }}
        >
          <circle cx={robot.x} cy={robot.y} r="24" fill="transparent" />
          <RobotTop x={robot.x} y={robot.y} heading={0} size={14} />
        </g>
        <Text x={326} y={18} text={`${((off / RING) * 0.5).toFixed(2)} m off`} end bold color={near ? '#9be3c0' : ORANGE} />
      </svg>
      <div className={s.controls}>
        <button type="button" onClick={() => !near && (calm() ? setRobot(move(10)) : setGoing(true))}>
          Run the correction
        </button>
      </div>
      <Say>{going ? 'Driving closer…' : near ? (tried ? 'It quit at the edge of the circle. Getting exactly there would cost time, and shooting doesn’t need it.' : 'Already close enough, so the correction won’t even start.') : 'Somebody bumped the robot off its path. Drag it around, then run the correction.'}</Say>
    </Frame>
  );
}
