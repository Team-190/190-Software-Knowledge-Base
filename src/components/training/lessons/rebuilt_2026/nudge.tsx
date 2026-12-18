import { useState, type JSX } from 'react';
import { BLUE, DIM, FUEL, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Frame, Say } from '../Frame';
import s from '../lessons.module.css';
import { Panel } from './panel';

const KEYS = {
  F4: { on: '+', does: 'flywheel faster' },
  F5: { on: '−', does: 'flywheel slower' },
  F6: { on: '+', does: 'hood up' },
  F7: { on: '−', does: 'hood down' },
};
/** Where the shooter is for each of three shots: meters from the hub. */
const FROM = [2, 3, 4];
const G = 9.81;
const RISE = 1.3;
/** How far off the middle of the hub the fuel is when it comes back down to the hub's height. */
function lands(far: number, faster: number, hood: number, worn: number): { off: number; points: string } {
  const a = ((68 - hood) * Math.PI) / 180;
  // The speed that's exactly right with the hood where it started.
  const b = (68 * Math.PI) / 180;
  const right = Math.sqrt((G * far * far) / (2 * Math.cos(b) ** 2 * (far * Math.tan(b) - RISE)));
  const v = right * (1 + faster / 100) * (1 - worn / 100);
  const [vx, vy] = [v * Math.cos(a), v * Math.sin(a)];
  const t = (vy + Math.sqrt(Math.max(0, vy * vy - 2 * G * RISE))) / G;
  const points = Array.from({ length: 25 }, (_, i) => {
    const at = (t * i) / 24;
    return `${i ? 'L' : 'M'}${(282 - (far - vx * at) * 62).toFixed(1)} ${(176 - (vy * at - (G * at * at) / 2) * 40).toFixed(1)}`;
  }).join('');
  return { off: vx * t - far, points };
}

/** One nudge changes every shot after it, near and far. */
export function EveryShotAfter(): JSX.Element {
  const [faster, setFaster] = useState(0);
  const [hood, setHood] = useState(0);
  const [held, setHeld] = useState('');
  const shots = FROM.map((far) => ({ far, ...lands(far, faster, hood, 8) }));
  const good = shots.filter((x) => Math.abs(x.off) < 0.3).length;
  const off = shots[1].off;
  return (
    <Frame>
      <svg viewBox="0 0 330 190" className={s.art} role="img" aria-label="Three shots at the hub from three distances, seen from the side. A nudge to the flywheel or the hood moves where all three come down.">
        <path d="M4 176H326" stroke={DIM} strokeWidth="1.5" />
        <path d="M263 124L270 176H294L301 124" fill="#1d3552" stroke={BLUE} strokeWidth="2.5" strokeLinejoin="round" />
        <Text x={282} y={158} text="hub" middle />
        {shots.map((x) => {
          const ok = Math.abs(x.off) < 0.3;
          return (
            <g key={x.far}>
              <path d={x.points} fill="none" stroke={ok ? GREEN : ORANGE} strokeWidth="2.5" strokeDasharray="2 6" strokeLinecap="round" />
              <circle cx={282 + x.off * 62} cy={124} r="6" fill={FUEL} stroke={ok ? '#fff' : ORANGE} strokeWidth="2" />
              <rect x={282 - x.far * 62 - 8} y="166" width="16" height="10" rx="2" fill="#1c4f8f" stroke="#fff" strokeWidth="1.5" />
            </g>
          );
        })}
        <Text x={4} y={16} text={`Flywheel ${faster > 0 ? '+' : ''}${faster}%`.replace('-', '−')} color={INK} />
        <Text x={4} y={34} text={`Hood ${hood > 0 ? '+' : ''}${hood}°`.replace('-', '−')} color={INK} />
        <Text x={326} y={16} text={`${good} of 3 go in`} end bold color={good === 3 ? '#9be3c0' : '#ffb59a'} />
      </svg>
      <Panel
        keys={KEYS}
        held={held ? [held] : []}
        press={(key, down) => {
          setHeld(down ? key : '');
          if (!down) return;
          const way = key[1] === '4' || key[1] === '6' ? 1 : -1;
          if (key[1] < '6') setFaster(Math.max(-12, Math.min(24, faster + way * 2)));
          else setHood(Math.max(-10, Math.min(20, hood + way * 2)));
        }}
      />
      <Say>{good === 3 ? 'All three go in. Each nudge moved every shot, so you fix it once and keep shooting.' : off < 0 ? 'Every shot is short today. The wheel is a bit worn. Try the keys in row F.' : 'Now they go too far.'}</Say>
    </Frame>
  );
}
