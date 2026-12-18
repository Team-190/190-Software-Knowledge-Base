import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const rad = (d: number) => (d * Math.PI) / 180;
const K = 62; // drawing units per meter
const TAG = { x: 290, y: 100 }; // in the drawing, facing left
// Where the robot really is, in meters from the tag (the drawing's own axes: x right, y up), and its heading.
const REAL = { x: -3.2, y: -0.9, heading: 12 };
const CAM = { x: 0.28, y: 0.3, way: -20 }; // made up for the drawing
const at = (p: { x: number; y: number }) => [TAG.x + p.x * K, TAG.y - p.y * K] as [number, number];
const turn = (p: { x: number; y: number }, d: number) => ({ x: p.x * Math.cos(rad(d)) - p.y * Math.sin(rad(d)), y: p.x * Math.sin(rad(d)) + p.y * Math.cos(rad(d)) });
const plus = (a: { x: number; y: number }, b: { x: number; y: number }) => ({ x: a.x + b.x, y: a.y + b.y });

type Step = 'ray' | 'camera' | 'robot';

/** Work backward from one tag: the direction to it, a step back along that line, then from the camera to the robot's middle. */
export function BackFromTheTag(): JSX.Element {
  const [step, setStep] = useState<Step>('ray');
  const [late, setLate] = useState(false);
  const camera = plus(REAL, turn(CAM, REAL.heading));
  const far = Math.hypot(camera.x, camera.y);
  const toTag = (Math.atan2(-camera.y, -camera.x) * 180) / Math.PI;
  const tx = REAL.heading + CAM.way - toTag; // what the camera measures
  const heading = REAL.heading + (late ? 25 : 0); // the heading used: now, or when the picture was taken
  const dir = heading + CAM.way - tx;
  const cam = { x: -far * Math.cos(rad(dir)), y: -far * Math.sin(rad(dir)) };
  const robot = plus(cam, turn({ x: -CAM.x, y: -CAM.y }, heading));
  const n = ['ray', 'camera', 'robot'].indexOf(step);
  const wrong = Math.hypot(robot.x - REAL.x, robot.y - REAL.y);
  const box = (p: { x: number; y: number }, h: number, color: string, ghost?: boolean) => {
    const [x, y] = at(p);
    return (
      <g transform={`translate(${x} ${y}) rotate(${-h})`}>
        <rect x="-20" y="-20" width="40" height="40" rx="4" fill={ghost ? 'none' : '#1d3552'} stroke={color} strokeWidth="2.5" strokeDasharray={ghost ? '4 3' : undefined} />
        <path d="M6 -8L14 0L6 8" fill="none" stroke={color} strokeWidth="2" />
      </g>
    );
  };
  return (
    <Frame>
      <Choice<Step> label="Step" options={[['ray', '1. Which way'], ['camera', '2. Step back'], ['robot', '3. To the middle']]} value={step} set={setStep} />
      <svg viewBox="0 0 330 220" className={s.art} role="img" aria-label="A reef tag on the right, and the robot on the left. Step 1 draws the line from the camera to the tag. Step 2 walks back along it by the floor distance to find the camera. Step 3 undoes where the camera sits on the robot, to find the robot's middle.">
        <path d={`M${TAG.x + 8} 40V170`} stroke={INK} strokeWidth="5" />
        <rect x={TAG.x - 4} y={TAG.y - 9} width="8" height="18" fill={GREEN} />
        <Text x={TAG.x} y={30} text="tag" middle />
        {box(REAL, REAL.heading, DIM)}
        {n >= 0 && <path d={`M${at({ x: 0, y: 0 }).join(' ')}L${at({ x: -4.3 * Math.cos(rad(dir)), y: -4.3 * Math.sin(rad(dir)) }).join(' ')}`} stroke={ORANGE} strokeWidth="2" strokeDasharray="5 5" />}
        {n >= 1 && <circle cx={at(cam)[0]} cy={at(cam)[1]} r="6" fill={ORANGE} stroke="#fff" strokeWidth="2" />}
        {n >= 2 && box(robot, heading, wrong > 0.1 ? ORANGE : BLUE, true)}
        {n >= 2 && <path d={`M${at(cam).join(' ')}L${at(robot).join(' ')}`} stroke={BLUE} strokeWidth="2" />}
        <Text x={6} y={14} text="grey: where the robot really is" color={INK} />
      </svg>
      <Check label="Robot turning while the picture travels" on={late} set={setLate} />
      <Say>
        {late
          ? `Using the heading from now instead of when the picture was taken swings the whole answer ${wrong.toFixed(1)} m off. The pose buffer remembers the old heading.`
          : n === 0
            ? 'Heading, plus the way the camera looks, minus tx: the direction from the camera to the tag.'
            : n === 1
              ? 'Go back from the tag along that line, by the distance along the floor. That’s where the camera is.'
              : 'The camera isn’t the middle of the robot. Undo where it sits, and you have the robot.'}
      </Say>
    </Frame>
  );
}
