import { useState, type JSX } from 'react';
import { GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say } from '../Frame';
import s from '../lessons.module.css';
import { Pivot } from './pivot';

export { PivotTuner } from './pivot-tuner';

const STAGES: [number, number][] = [[60, 12], [52, 28], [64, 18], [20, 9]];

/** Four stages multiply. Written with whole numbers, Java throws away each stage's leftover. */
export function FourStages(): JSX.Element {
  const [whole, setWhole] = useState(true);
  const each = STAGES.map(([a, b]) => (whole ? Math.trunc(a / b) : a / b));
  const total = each.reduce((p, x) => p * x, 1);
  const right = STAGES.reduce((p, [a, b]) => p * (a / b), 1);
  const motorTurns = 1; // the drawing: how far the intake swings for one motor turn
  const swing = (360 * motorTurns) / right;
  return (
    <Frame>
      <Check label="Typed as 52 / 28, with no .0" on={whole} set={setWhole} />
      <svg viewBox="0 0 330 236" className={s.art} role="img" aria-label="Poot's four gear stages, each a big gear over a small one, multiplied together. Written as whole numbers, Java drops the leftovers and the total comes out far too small.">
        {STAGES.map(([a, b], i) => (
          <g key={i}>
            <Text x={16 + (i % 2) * 150} y={22 + Math.floor(i / 2) * 40} text={`${a}${whole ? '' : '.0'} / ${b}${whole ? '' : '.0'}`} bold color="#fff" />
            <Text x={16 + (i % 2) * 150} y={38 + Math.floor(i / 2) * 40} text={`= ${Number.isInteger(each[i]) ? each[i] : each[i].toFixed(3)}`} color={whole && Math.trunc(a / b) !== a / b ? ORANGE : GREEN} />
            {i % 2 === 0 && <Text x={140} y={30 + i * 20} text="×" middle color={INK} />}
          </g>
        ))}
        <Text x={16} y={110} text={`total: ${total.toFixed(1)}`} bold color={whole ? ORANGE : GREEN} />
        <Text x={16} y={128} text={`one motor turn: really ${swing.toFixed(1)}°, code thinks ${(360 / total).toFixed(1)}°`} color={INK} />
        <Pivot x={230} y={186} angle={150} />
        <path d="M60 228H320" stroke="#6d7178" strokeWidth="2" />
      </svg>
      <Say>{whole ? `52 / 28 in Java is 1, not 1.857: two whole numbers give a whole number. The code would think the intake moves ${(right / total).toFixed(1)} times as far as it does.` : 'Each stage keeps its leftover, and the total is right.'}</Say>
    </Frame>
  );
}
