import { useState, type JSX } from 'react';
import { DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { calm, Frame, Say, Slide, useFrames } from '../Frame';
import { toward } from '../horse/intake';
import s from '../lessons.module.css';

const PER = 62;
const BAR = 3.4; // meters
const TUCK = 0.35; // seconds for the hood to fold
/** The hood needs time to fold. Wait until the robot is at the trench, and it's too late. */
export function DuckInTime(): JSX.Element {
  const [speed, setSpeed] = useState(2.5);
  const [ahead, setAhead] = useState(false);
  const [run, setRun] = useState({ x: 0.5, up: 1, hit: false });
  const [going, setGoing] = useState(false);
  const step = (r: typeof run, dt: number) => {
    const front = r.x + 0.35;
    const tuck = front + (ahead ? speed * 0.5 : 0) >= BAR - 0.3 && r.x - 0.35 < BAR + 0.5;
    const up = toward(r.up, tuck ? 0 : 1, dt / TUCK);
    // The hood stands at the back of the robot, and hits the bar if it isn't folded.
    const hit = r.x - 0.1 >= BAR - 0.12 && r.x - 0.1 < BAR + 0.2 && up > 0.25;
    return { x: hit ? r.x : r.x + speed * dt, up, hit };
  };
  const box = useFrames((dt) => {
    if (!going) return;
    const next = step(run, dt);
    setRun(next);
    if (next.hit || next.x > 4.85) setGoing(false);
  });
  const go = () => {
    let r = { x: 0.5, up: 1, hit: false };
    if (calm()) for (let i = 0; i < 2000 && !r.hit && r.x < 4.85; i++) r = step(r, 0.01);
    else setGoing(true);
    setRun(r);
  };
  const x = run.x * PER;
  const soon = speed * 0.5 * PER;
  const over = !going && run.x > 4.8;
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 150" className={s.art} role="img" aria-label="The robot from the side, driving toward the trench, a low bar. Its hood sticks up above the bar unless it's folded down.">
        <path d="M2 136H328" stroke={DIM} strokeWidth="3" />
        <path d={`M${BAR * PER} 18V70`} stroke={INK} strokeWidth="10" />
        <Text x={BAR * PER + 12} y={30} text="trench" />
        {ahead && <rect x={x - 26 + soon} y="76" width="52" height="50" rx="5" fill="none" stroke="#86b6ef" strokeWidth="2" strokeDasharray="5 4" />}
        <g transform={`translate(${x} 0)`}>
          <path d={`M-12 82L${-12 - 16 * (1 - run.up)} ${82 - 34 * run.up}L${6} ${82 - 30 * run.up}Z`} fill={run.hit ? ORANGE : '#8fbcf2'} stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
          <rect x="-26" y="80" width="52" height="46" rx="5" fill="#1c4f8f" stroke="#fff" strokeWidth="2" />
          <circle cx="-14" cy="128" r="8" fill="#34373d" stroke={INK} strokeWidth="2" />
          <circle cx="14" cy="128" r="8" fill="#34373d" stroke={INK} strokeWidth="2" />
        </g>
        {run.hit && <Text x={BAR * PER - 10} y={30} text="crunch!" end bold color={ORANGE} />}
        {over && <Text x={BAR * PER - 10} y={30} text="clear" end bold color={GREEN} />}
      </svg>
      <Slide name="Speed" min={0.5} max={4} step={0.5} value={speed} set={setSpeed} says={`${speed.toFixed(1)} m/s`} off={going} />
      <div className={s.controls}>
        <button type="button" onClick={go} disabled={going}>
          Drive
        </button>
        <Check label="Look ahead 0.5 s" on={ahead} set={(v) => {
          setAhead(v);
          setGoing(false);
          setRun({ x: 0.5, up: 1, hit: false });
        }} />
      </div>
      <Say>{run.hit ? 'It folded the hood only once it got there. Folding takes time!' : over ? (ahead ? 'The dashed robot reached the trench first, so the hood was down in time, at any speed.' : 'Slow enough, the hood just made it. Now go faster.') : 'Drive under the trench.'}</Say>
    </Frame>
  );
}
