import { useState, type JSX } from 'react';
import { DIM, GREEN, ORANGE, Text } from '../../figure/art';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';
import { Turret } from './turret';

const PER = 46;
const HUB = [165, 34];
const FAR = 3; // meters straight back from the hub
const START = -0.6;
const time = (d: number) => 0.35 + 0.22 * d; // made up: farther shots take longer
/** Where will the robot be when the fuel lands? Guess, use the guess to get a better one, and go around until it stops moving. */
export function GoAround(): JSX.Element {
  const [speed, setSpeed] = useState(2.5);
  const [loops, setLoops] = useState(0);
  const rows = [{ d: Math.hypot(START, FAR), x: START, t: 0 }];
  for (let i = 0; i < 8; i++) {
    const t = time(rows[i].d);
    const x = START + speed * t;
    rows.push({ d: Math.hypot(x, FAR), x, t });
  }
  const now = rows[loops];
  const before = rows[Math.max(0, loops - 1)];
  const change = Math.abs(now.d - before.d);
  const done = loops > 0 && change < 0.005;
  const [x, y] = [HUB[0] + START * PER, HUB[1] + FAR * PER];
  // Fired now, the fuel keeps the robot's sideways speed all the way there. Aim from the guess.
  const angle = (Math.atan2(FAR, -now.x) * 180) / Math.PI;
  return (
    <Frame>
      <svg viewBox="0 0 330 226" className={s.art} role="img" aria-label="The robot drives sideways past the hub. Outlines show where each guess says it will be when the fuel lands. Each time around, the new outline is closer to the last one.">
        <rect x={HUB[0] - 17} y={HUB[1] - 17} width="34" height="34" rx="4" fill="#3b3420" stroke="#d9a514" strokeWidth="2.5" />
        {rows.slice(1, loops + 1).map((r, i) => (
          <g key={i}>
            <rect x={HUB[0] + r.x * PER - 18} y={y - 18} width="36" height="36" rx="4" fill="none" stroke={i === loops - 1 ? (done ? GREEN : ORANGE) : DIM} strokeWidth={i === loops - 1 ? 3 : 1.5} strokeDasharray="5 4" />
          </g>
        ))}
        {loops > 0 && <path d={`M${HUB[0] + now.x * PER} ${y}L${HUB.join(' ')}`} stroke={done ? GREEN : ORANGE} strokeWidth="2" strokeDasharray="4 5" />}
        <Turret x={x} y={y} heading={0} angle={angle} good={done} size={18} />
        {speed > 0 && <path d={`M${x - 12} ${y + 32}h${speed * 14}m-7 -5l7 5l-7 5`} fill="none" stroke="#86b6ef" strokeWidth="3" />}
        <Text x={8} y={18} text={`distance ${now.d.toFixed(2)} m`} bold color="#fff" />
        {loops > 0 && <Text x={8} y={38} text={`${now.t.toFixed(2)} s in the air`} />}
        {loops > 0 && <Text x={322} y={18} text={`changed by ${Math.round(change * 100)} cm`} end bold color={done ? '#9be3c0' : ORANGE} />}
      </svg>
      <Slide name="Drive at" min={0} max={4} step={0.5} value={speed} set={(v) => {
        setSpeed(v);
        setLoops(0);
      }} says={`${speed.toFixed(1)} m/s`} />
      <div className={s.controls}>
        <button type="button" disabled={done || loops === 8} onClick={() => setLoops(loops + 1)}>
          Go around
        </button>
        <button type="button" disabled={!loops} onClick={() => setLoops(0)}>
          Start over
        </button>
      </div>
      <Say>{!loops ? 'The time in the air depends on the distance. But the distance depends on where you’ll be by then. Start with the distance from here.' : done ? `The answer stopped changing after ${loops} ${loops === 1 ? 'time' : 'times'}. Aim and shoot as if you were in the green box.` : 'A new place means a new distance, so a new time in the air. Go around again.'}</Say>
    </Frame>
  );
}
