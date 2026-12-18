import { useState, type JSX } from 'react';
import { INK, ORANGE, Text } from '../../figure/art';
import { Frame, Say, Slide, useCalm, useFrames } from '../Frame';
import { toward } from '../horse/intake';
import s from '../lessons.module.css';
import { AngleLine, MAX, rad, show, wrap } from './turret';

/** The cables wind up around the middle of the turret: a spiral that gets tighter as it turns. */
function Cables({ angle }: { angle: number }): JSX.Element {
  const from = MAX / 2;
  const turns = Math.abs(angle - from);
  const way = Math.sign(angle - from) || 1;
  const points = Array.from({ length: 60 }, (_, i) => {
    const part = i / 59;
    const a = rad(-90 + way * turns * part);
    const r = 52 - 30 * part;
    return `${i ? 'L' : 'M'}${(80 + r * Math.cos(a)).toFixed(1)} ${(66 - r * Math.sin(a)).toFixed(1)}`;
  });
  const tight = turns > 280;
  return (
    <g>
      <circle cx="80" cy="66" r="58" fill="#26282c" stroke={INK} strokeWidth="2" />
      <path d="M80 124V118" stroke={tight ? ORANGE : '#8fbcf2'} strokeWidth="4" />
      <path d={points.join('')} fill="none" stroke={tight ? ORANGE : '#8fbcf2'} strokeWidth="4" strokeLinecap="round" />
      <g transform={`rotate(${-(angle - from)} 80 66)`}>
        <circle cx="80" cy="66" r="14" fill="#34373d" stroke={INK} strokeWidth="2" />
        <path d="M80 66V82" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      </g>
    </g>
  );
}

/** Same direction, less twist: of all the angles that point that way, take the one closest to the middle. */
export function LessTwist(): JSX.Element {
  const [aim, setAim] = useState(600);
  const [now, setNow] = useState(600);
  const [going, setGoing] = useState(false);
  const middle = MAX / 2;
  const pick = middle + wrap(aim - middle);
  const still = useCalm();
  const box = useFrames((dt) => {
    if (!going) return;
    setNow(toward(now, pick, dt * 260));
    if (now === pick) setGoing(false);
  });
  const at = going && still ? pick : now;
  const marks = [-2, -1, 0, 1, 2].map((n) => pick + 360 * n);
  const done = Math.abs(at - pick) < 1;
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 222" className={s.art} role="img" aria-label="The turret's cables from above, wound around its middle, next to a line of every angle it can be at. Unwrapping moves it to the green dot that's closest to the middle of the line, and the cables loosen.">
        <Cables angle={at} />
        <Text x={160} y={44} text={`turret: ${show(at)}`} bold color="#86b6ef" />
        <Text x={160} y={64} text={`${Math.round(Math.abs(at - middle))}° of twist`} bold color={Math.abs(at - middle) > 280 ? ORANGE : '#9be3c0'} />
        <Text x={160} y={84} text={`points at ${show(wrap(aim))}`} />
        <AngleLine y={172} now={at} marks={marks} pick={pick} middle />
      </svg>
      <Slide name="Turret" min={0} max={MAX} step={5} value={Math.round(now)} set={(v) => {
        setAim(v);
        setNow(v);
        setGoing(false);
      }} says={show(at)} />
      <div className={s.controls}>
        <button type="button" onClick={() => setGoing(true)} disabled={done}>
          Unwrap
        </button>
      </div>
      <Say>{going && !done ? 'It swings around to the same direction, with less twist.' : done ? 'This is already the angle closest to the middle. It can turn far either way from here.' : `Unwrapping would take it to ${show(pick)}: the same direction, and closer to the middle.`}</Say>
    </Frame>
  );
}
