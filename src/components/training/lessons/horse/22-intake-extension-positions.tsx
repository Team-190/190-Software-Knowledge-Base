import { useState, type JSX } from 'react';
import { BLUE, DIM, INK, ORANGE, Text } from '../../figure/art';
import { calm, Frame, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { ALONG, HOME, IntakeSide, OUT, toward } from './intake';

/** Slide the intake along a ruler in meters, one step at a time, between its two ends. */
export function ExtensionRuler(): JSX.Element {
  const [at, setAt] = useState(0.17);
  const [goal, setGoal] = useState<number>();
  const box = useFrames((dt) => {
    if (goal === undefined) return;
    const next = toward(at, goal, dt * 0.35);
    setAt(next);
    if (next === goal) setGoal(undefined);
  });
  const go = (to: number) => (calm() ? setAt(to) : setGoal(to));
  const shown = Math.round(at * 100) / 100;
  const x = (m: number) => HOME - m * ALONG;
  const end = shown === 0 ? 'All the way in. This is where STOW goes, for driving around.' : shown === OUT ? 'All the way out. This is where INTAKE goes, to collect fuel.' : 'Slide the intake. It moves in steps of 1 cm, and stops at each end.';
  return (
    <Frame box={box}>
      <svg
        viewBox="0 0 330 168"
        className={s.art}
        role="img"
        aria-label="The intake from the side, sliding out of the robot above a ruler. All the way in is 0 meters, where STOW puts it. All the way out is 0.3 meters, where INTAKE puts it. The ruler has a mark every 0.01 meters, which is one step."
      >
        <g transform="translate(0 4)">
          <IntakeSide out={at} />
        </g>
        <path d={`M${x(at)} 70V104`} stroke={BLUE} strokeWidth="2" strokeDasharray="4 4" />
        <path d={`M${x(OUT)} 106H${x(0)}`} stroke={INK} strokeWidth="2" />
        {Array.from({ length: 31 }, (_, i) => (
          <path key={i} d={`M${x(i / 100)} 106v${i % 10 ? 7 : 14}`} stroke={i % 10 ? DIM : INK} strokeWidth="1.5" />
        ))}
        {[0, 0.1, 0.2, 0.3].map((m) => (
          <Text key={m} x={x(m)} y={135} text={m.toFixed(1)} middle />
        ))}
        <Text x={HOME + 18} y={135} text="meters out" />
        <path d={`M${x(OUT)} 98v16M${x(0)} 98v16`} stroke={ORANGE} strokeWidth="5" strokeLinecap="round" />
        <Text x={x(OUT)} y={154} text="max" middle bold />
        <Text x={x(0)} y={154} text="min" middle bold />
        <path d={`M${x(at)} 104l-6 -10h12z`} fill={BLUE} />
      </svg>
      <label className={s.slide}>
        <span>Out</span>
        <input
          type="range"
          aria-label="How far out the intake is"
          aria-valuetext={`${shown.toFixed(2)} meters`}
          min={-OUT}
          max={0}
          step={0.01}
          value={-shown}
          onChange={(e) => {
            setGoal(undefined);
            setAt(Math.abs(Number(e.target.value)));
          }}
        />
        <span>In</span>
      </label>
      <p className={s.big}>
        {shown.toFixed(2)} m <span>= {Math.round(shown * 100)} cm</span>
      </p>
      <div className={s.controls}>
        <button type="button" className={s.code} onClick={() => go(0)}>
          STOW
        </button>
        <button type="button" className={s.code} onClick={() => go(OUT)}>
          INTAKE
        </button>
      </div>
      <p className={s.say}>{end}</p>
    </Frame>
  );
}
