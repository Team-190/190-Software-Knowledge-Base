import { useMemo, useState, type JSX } from 'react';
import Graph from '../../../graph/Graph';
import { INK, ORANGE, Text } from '../../figure/art';
import { calm, Frame, Say, Slide, useFrames } from '../Frame';
import { Launcher } from '../horse/shooter';
import s from '../lessons.module.css';

const END = 2.4;
const START = 24; // where the hood really is
const STOP = 1.5; // when it reaches the stop
/** Current: a little to move, then a lot once the hood can't. */
const amps = (t: number) => (t < STOP ? 8 * (1 - Math.exp(-t / 0.08)) + 2 * Math.sin(t * 23) * Math.exp(-t) + (t < 0.3 ? 7 * Math.sin((t / 0.3) * Math.PI) : 0) : 8 + 22 * (1 - Math.exp(-(t - STOP) / 0.1)));
const EDGE = 2;

/** Push the hood down gently. It has found its stop when the current settles at the number you watch for. */
export function FeelForTheStop(): JSX.Element {
  const [want, setWant] = useState(10);
  const [t, setT] = useState(0);
  const [going, setGoing] = useState(false);
  const points = useMemo(() => Array.from({ length: 241 }, (_, i) => [i / 100, amps(i / 100)] as [number, number]), []);
  const end = points.find(([, a]) => Math.abs(a - want) < EDGE)?.[0] ?? Infinity;
  const stop = Math.min(END, end);
  const box = useFrames((dt) => {
    if (!going) return;
    const next = Math.min(stop, t + dt);
    setT(next);
    if (next === stop) setGoing(false);
  });
  const hood = Math.max(0, START * (1 - t / STOP));
  const done = t > 0 && !going;
  const found = done && end < Infinity;
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 132" className={s.art} role="img" aria-label="The hood from the side, pushed down toward its bottom stop. A number shows where the code thinks it is.">
        <g transform="translate(110 78) scale(.85)">
          <Launcher hood={hood} aim />
        </g>
        <Text x={196} y={56} text={`really at ${hood.toFixed(0)}°`} bold color="#fff" />
        <Text x={196} y={78} text={found ? `code says 0°` : 'code says: no idea'} bold color={found && hood > 0.5 ? ORANGE : INK} />
      </svg>
      <div className={s.full}>
        <Graph label="The hood motor's current while it pushes down. It jumps when the hood reaches its stop." height={120} seconds={END} min={0} max={40} now={t} series={[{ name: 'Watch for', unit: 'A', goal: true, points: [[0, want], [END, want]] }, { name: 'Motor current', unit: 'A', points: points.filter(([at]) => at <= t) }]} />
      </div>
      <Slide name="Watch for" min={6} max={38} value={want} set={(v) => {
        setWant(v);
        setT(0);
        setGoing(false);
      }} says={`${want} A`} />
      <div className={s.controls}>
        <button type="button" onClick={() => {
          setT(calm() ? stop : 0);
          setGoing(!calm());
        }}>
          Push it down
        </button>
      </div>
      <Say>
        {!done ? 'The code doesn’t know where the hood is. Push it down, and stop when the current gets near your number.' : !found ? 'The current never got there, so the command never ended. It’s still pushing!' : hood > 0.5 ? 'It saw that current while the hood was still moving. Now it calls this spot zero, so every shot is off.' : 'It stopped at the hard stop, and calls that zero. Right!'}
      </Say>
    </Frame>
  );
}
