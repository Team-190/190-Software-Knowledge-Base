import { useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

const UNITS: Record<string, [string, number]> = { m: ['length', 1], cm: ['length', 0.01], in: ['length', 0.0254], ft: ['length', 0.3048], kg: ['mass', 1], lb: ['mass', 0.45359237] };
type U = keyof typeof UNITS;
const MONO = 'var(--ifm-font-family-monospace)';
const n = (v: number) => String(Math.round(v * 1e5) / 1e5);

/** Every length goes through meters, every mass through kilograms. */
export function UnitLadder(): JSX.Element {
  const [from, setFrom] = useState<U>('in');
  const [to, setTo] = useState<U>('cm');
  const value = 12;
  const [a, b] = [UNITS[from], UNITS[to]];
  const same = a[0] === b[0];
  const base = value * a[1];
  return (
    <Frame>
      <div className={s.controls}>
        <Choice<U> label="from" options={Object.keys(UNITS).map((u) => [u, u])} value={from} set={setFrom} code />
        <Choice<U> label="to" options={Object.keys(UNITS).map((u) => [u, u])} value={to} set={setTo} code />
      </div>
      <svg viewBox="0 0 330 160" className={s.art} role="img" aria-label="Twelve of the first unit goes up to the base unit, meters for a length or kilograms for a mass, by multiplying by its size in the base unit. Then it comes down to the second unit by dividing by that one's size. A length and a mass have different bases, so there's no way from one to the other.">
        <rect x={6} y={100} width={96} height={34} rx="6" fill="#26282c" stroke={BLUE} strokeWidth="2" />
        <text x={54} y={122} textAnchor="middle" fill={INK} fontSize="13" fontFamily={MONO}>
          {`${value} ${from}`}
        </text>
        <rect x={117} y={14} width={96} height={34} rx="6" fill="#26282c" stroke={same ? GREEN : ORANGE} strokeWidth="2" />
        <text x={165} y={36} textAnchor="middle" fill={INK} fontSize="13" fontFamily={MONO}>
          {same ? `${n(base)} ${a[0] === 'length' ? 'm' : 'kg'}` : '?'}
        </text>
        <Arrow from={[60, 96]} to={[124, 52]} color={BLUE} width={2} />
        <Text x={40} y={72} text={`× ${a[1]}`} color={BLUE} />
        <rect x={228} y={100} width={96} height={34} rx="6" fill="#26282c" stroke={same ? GREEN : ORANGE} strokeWidth="2" />
        <text x={276} y={122} textAnchor="middle" fill={same ? GREEN : ORANGE} fontSize="13" fontWeight="700" fontFamily={MONO}>
          {same ? `${n(base / b[1])} ${to}` : `? ${to}`}
        </text>
        {same && <Arrow from={[206, 52]} to={[270, 96]} color={GREEN} width={2} />}
        {same && <Text x={252} y={72} text={`÷ ${b[1]}`} color={GREEN} />}
        <Text x={8} y={154} text={same ? `Unit("${a[0]}", ${a[1]}) and Unit("${b[0]}", ${b[1]})` : `CalcException: can't turn a ${a[0]} into a ${b[0]}`} color={same ? DIM : ORANGE} bold={!same} />
      </svg>
      <Say>{same ? 'With seven units, two steps through the base handle every pair, without a table of 49 conversions.' : 'Meters and kilograms are different bases: there’s no path between them.'}</Say>
    </Frame>
  );
}
