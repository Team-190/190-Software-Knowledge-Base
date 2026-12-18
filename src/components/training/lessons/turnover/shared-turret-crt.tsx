import { useState, type JSX } from 'react';
import { BLUE, DIM, FUEL, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

const BIG = 86;
const ONE = 13;
const TWO = 14;
const END = (ONE * TWO) / BIG; // turret turns until the two encoders line up again
const part = (v: number) => ((v % 1) + 1) % 1;

/** Two little gears with one tooth of difference. Each repeats many times, but the gap between them never does. */
export function OneToothApart(): JSX.Element {
  const [turns, setTurns] = useState(0.4);
  const a = part((turns * BIG) / ONE);
  const b = part((turns * BIG) / TWO);
  const gap = part(a - b);
  const dial = (cx: number, r: number, teeth: number, v: number, color: string) => (
    <g>
      <circle cx={cx} cy="52" r={r} fill="#26282c" stroke={color} strokeWidth="2.5" />
      <circle cx={cx} cy="52" r={r + 3} fill="none" stroke={color} strokeWidth="5" strokeDasharray={`${(Math.PI * (r + 3)) / teeth} ${(Math.PI * (r + 3)) / teeth}`} opacity="0.7" />
      <path d={`M${cx} 52L${cx + (r - 7) * Math.sin(2 * Math.PI * v)} ${52 - (r - 7) * Math.cos(2 * Math.PI * v)}`} stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <Text x={cx} y={106} text={`${teeth} teeth: ${v.toFixed(2)}`} middle bold color={color} />
    </g>
  );
  const X = (t: number) => 34 + (t / END) * 288;
  const Y = (v: number) => 226 - v * 92;
  const saw = (teeth: number) => {
    const out: string[] = [];
    const count = (END * BIG) / teeth;
    for (let i = 0; i < count; i++) out.push(`M${X((i * teeth) / BIG).toFixed(1)} ${Y(0)}L${X(Math.min(END, ((i + 1) * teeth) / BIG)).toFixed(1)} ${Y(Math.min(1, count - i))}`);
    return out.join('');
  };
  const same = Math.round(((END * BIG) / ONE) * 1); // how many times gear one reads the same number
  return (
    <Frame>
      <svg viewBox="0 0 330 246" className={s.art} role="img" aria-label="Two small gears with 13 and 14 teeth, each with a hand showing how far around it is. Under them, a graph over more than two turns of the turret: each gear's reading goes up and starts over many times. The gap between the two readings goes up once, in one straight line.">
        {dial(76, 34, ONE, a, BLUE)}
        {dial(178, 36, TWO, b, ORANGE)}
        <Text x={274} y={42} text="gap" middle />
        <text x="274" y="68" textAnchor="middle" fontSize="24" fontWeight="700" fill="#9be3c0">
          {gap.toFixed(2)}
        </text>
        <path d={`M34 ${Y(0)}H322M34 ${Y(0)}V${Y(1)}`} stroke={DIM} />
        <path d={saw(ONE)} stroke={BLUE} strokeWidth="1.5" opacity="0.75" fill="none" />
        <path d={saw(TWO)} stroke={ORANGE} strokeWidth="1.5" opacity="0.75" fill="none" />
        <path d={`M${X(0)} ${Y(0)}L${X(END)} ${Y(1)}`} stroke={GREEN} strokeWidth="3.5" />
        <path d={`M${X(turns)} ${Y(0)}V${Y(1)}`} stroke="#fff" strokeDasharray="3 3" />
        <circle cx={X(turns)} cy={Y(gap)} r="5" fill={GREEN} stroke="#fff" strokeWidth="2" />
        <circle cx={X(turns)} cy={Y(a)} r="4" fill={BLUE} />
        <circle cx={X(turns)} cy={Y(b)} r="4" fill={ORANGE} />
        <Text x={30} y={Y(1) + 4} text="1" end />
        <Text x={30} y={Y(0) + 4} text="0" end />
        <Text x={322} y={242} text="turret turns →" end color={INK} />
        <path d={`M${X(1)} ${Y(0)}v5M${X(2)} ${Y(0)}v5`} stroke={FUEL} strokeWidth="2" />
        <Text x={X(1)} y={242} text="1 turn" middle />
      </svg>
      <Slide name="Turret" min={0} max={2.1} step={0.005} value={turns} set={setTurns} says={`${turns.toFixed(2)} turns`} />
      <Say>{`One encoder alone reads ${a.toFixed(2)} at ${same} different turret angles. The gap between them is ${gap.toFixed(2)} at only one.`}</Say>
    </Frame>
  );
}
