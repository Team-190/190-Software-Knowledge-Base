import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, Text } from '../../figure/art';
import { Frame } from '../Frame';
import s from '../lessons.module.css';

const GOAL = 3000;
const THEN = 100; // the rpm of error the code allowed in the match
const LOOPS = Array.from({ length: 151 }, (_, i) => i * 0.02);
/** The flywheel's speed, as it was recorded. Made up. */
const speed = (t: number) => GOAL * (1 - Math.exp(-t / 0.5) * Math.cos(3 * t));
const ready = (off: number) => LOOPS.map((t) => Math.abs(speed(t) - GOAL) <= off);
/** When it's ready and stays that way. */
const settled = (off: number) => LOOPS[ready(off).lastIndexOf(false) + 1];
/** The stretches of time when it was ready: [from, to] in loops. */
const stretches = (on: boolean[]) =>
  on.reduce<[number, number][]>((all, v, i) => {
    if (!v) return all;
    const last = all.at(-1);
    return last && last[1] === i ? [...all.slice(0, -1), [last[0], i + 1]] : [...all, [i, i + 1]];
  }, []);

const X = (t: number) => 12 + t * 102;
const Y = (v: number) => 122 - v * 0.029;
const PATH = LOOPS.map((t, i) => `${i ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(speed(t)).toFixed(1)}`).join('');

/** Replay feeds old readings to changed code. The readings can't change, but what the code decides can. */
export function AskTheLogAgain(): JSX.Element {
  const [off, setOff] = useState(THEN);
  const sooner = settled(THEN) - settled(off);
  const lane = (y: number, title: string, on: boolean[], color: string) => (
    <g>
      <Text x={12} y={y - 7} text={title} />
      <rect x={X(0)} y={y} width={X(3) - X(0)} height="16" rx="3" fill="#2b2d31" />
      {stretches(on).map(([from, to]) => (
        <rect key={from} x={X(from * 0.02)} y={y} width={X(Math.min(150, to) * 0.02) - X(from * 0.02)} height="16" fill={color} />
      ))}
    </g>
  );
  const say =
    off === THEN
      ? 'Same code, same readings: the new log says the same thing as the old one.'
      : off > THEN
        ? `The new code is ready to stay ${sooner.toFixed(1)} s sooner. But it would shoot with the wheel up to ${off} rpm off.`
        : `The new code is pickier, so it’s ready to stay ${(-sooner).toFixed(1)} s later.`;
  return (
    <Frame>
      <svg
        viewBox="0 0 330 238"
        className={s.art}
        role="img"
        aria-label="A graph of a flywheel's recorded speed, rising past its goal and settling. Below it are two bars showing when the code thought the shooter was ready: one from the match's log, and one from the log that replay writes. Changing the code changes only the second bar."
      >
        <Text x={12} y={14} text="The wheel’s speed, read from the match’s log" />
        <rect x={X(0)} y={Y(GOAL + off)} width={X(3) - X(0)} height={Y(GOAL - off) - Y(GOAL + off)} fill={GREEN} opacity="0.28" />
        <path d={`M${X(0)} ${Y(GOAL)}H${X(3)}`} stroke={DIM} strokeDasharray="4 4" />
        <path d={`M${X(0)} 122H${X(3)}`} stroke={DIM} />
        <path d={PATH} fill="none" stroke={BLUE} strokeWidth="2.5" />
        <Text x={318} y={111} text="green: close enough" end />
        {lane(153, '“Ready to shoot” in the match’s log', ready(THEN), INK)}
        {lane(201, '“Ready to shoot” in the new log', ready(off), GREEN)}
        <Text x={12} y={234} text="0 s" />
        <Text x={318} y={234} text="3 s" end />
      </svg>
      <label className={s.slide}>
        <span>Close enough</span>
        <input type="range" min={40} max={900} step={20} value={off} onChange={(e) => setOff(Number(e.target.value))} aria-valuetext={`${off} rpm`} />
        <span className={s.reading}>{off} rpm</span>
      </label>
      <p className={s.say} aria-live="polite">
        {say}
      </p>
    </Frame>
  );
}
