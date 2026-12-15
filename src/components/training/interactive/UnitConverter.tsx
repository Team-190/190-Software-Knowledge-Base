import { useState, type JSX } from 'react';
import { Choice, Controls, Note, Slider, Stat, Stats } from './ui';
import s from './interactive.module.css';

type Props =
  /** Turning gears, down to a distance if there's a wheel or drum. */
  | { kind: 'gears'; driving: number; driven: number; /** Meters. */ drum?: number; from: string; to: string }
  /** A measurement, and what a robot would do with the bare number. */
  | { kind: 'mixup'; label: string; value: number; max: number; unit: string; perUnit: number; si: string }
  /** Two quantities with units to compare or add. */
  | { kind: 'measures'; left: Amount; right: Amount };
type Amount = { label: string; value: number; max: number; units: Record<string, number>; unit: string };

export default function UnitConverter(p: Props): JSX.Element {
  return p.kind === 'gears' ? <Gears {...p} /> : p.kind === 'mixup' ? <Mixup {...p} /> : <Measures {...p} />;
}

function Gear({ teeth, at, turn, label, beside }: { teeth: number; at: number; turn: number; label: string; beside?: boolean }): JSX.Element {
  const r = teeth * 1.15;
  const points = Array.from({ length: teeth * 4 }, (_, i) => {
    const a = (i / (teeth * 4)) * Math.PI * 2;
    const R = i % 4 < 2 ? r + 2.6 : r - 2.6;
    return `${(R * Math.cos(a)).toFixed(1)},${(R * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
  return (
    <g transform={`translate(${at} 112)`}>
      <g transform={`rotate(${turn * 360})`}>
        <polygon points={points} className={s.gear} />
        <line x1="0" y1="0" x2={r - 5} y2="0" className={s.mark} />
      </g>
      <text x={beside ? -r - 10 : 0} y={beside ? 4 : r + 20} textAnchor={beside ? 'end' : 'middle'} className={s.rowName}>
        {label}
      </text>
    </g>
  );
}

function Gears({ driving, driven, drum, from, to }: Extract<Props, { kind: 'gears' }>): JSX.Element {
  const [turns, setTurns] = useState(0);
  const [big, setBig] = useState(driven);
  const out = (turns * driving) / big;
  const reach = (driving + big) * 1.15;
  return (
    <>
      <svg viewBox="0 12 360 200" className={s.plot} role="img" aria-label={`${turns} turns of the ${driving}-tooth gear make ${out.toFixed(2)} turns of the ${big}-tooth gear`}>
        <Gear teeth={driving} at={140} turn={turns} label={`${from}: ${driving} teeth`} beside />
        <Gear teeth={big} at={140 + reach} turn={-out + 0.5 / big} label={`${to}: ${big} teeth`} />
      </svg>
      <Controls>
        <Slider label={`Turn the ${from.toLowerCase()}`} value={turns} set={setTurns} min={0} max={8} step={0.05} unit="turns" show={(v) => v.toFixed(2)} />
        <Slider label={`Teeth on the ${to.toLowerCase()}`} value={big} set={setBig} min={driving} max={72} step={1} />
      </Controls>
      <Stats>
        <Stat label={from} value={`${turns.toFixed(2)} turns`} />
        <Stat label={to} value={`${out.toFixed(2)} turns`} />
        <Stat label="Same, in radians" value={`${(out * 2 * Math.PI).toFixed(2)} rad`} />
        {drum && <Stat label="Pulls" value={`${(out * Math.PI * drum).toFixed(3)} m`} />}
      </Stats>
    </>
  );
}

function Mixup({ label, value: start, max, unit, perUnit, si }: Extract<Props, { kind: 'mixup' }>): JSX.Element {
  const [value, setValue] = useState(start);
  const [read, setRead] = useState<'bare' | 'converted'>('bare');
  const meters = read === 'bare' ? value : value * perUnit;
  const right = value * perUnit;
  // The right size is drawn the same every time; the wrong one runs off the edge.
  const wide = (v: number) => Math.min(404, (v / (max * perUnit)) * 130);
  return (
    <>
      <Controls>
        <Slider label={label} value={value} set={setValue} min={max / 20} max={max} step={max / 40} unit={unit} show={(v) => v.toFixed(2)} />
        <Choice label="Put in the code" options={[{ value: 'bare', label: 'the number as measured' }, { value: 'converted', label: `converted to ${si}` }]} value={read} set={setRead} />
      </Controls>
      <svg viewBox="0 0 420 110" className={s.plot} role="img" aria-label={`The robot thinks it's ${meters.toFixed(2)} ${si}. It's really ${right.toFixed(2)} ${si}.`}>
        <rect x="8" y="14" width={wide(right)} height="26" rx="4" className={s.held} />
        <text x={16 + wide(right)} y="32" className={s.rowName}>
          really {right.toFixed(2)} {si}
        </text>
        <rect x="8" y="58" width={wide(meters)} height="26" rx="4" className={s.state} />
        <text x={meters === right ? 16 + wide(meters) : 16} y="76" className={meters === right ? s.rowName : s.stateName}>
          what the robot thinks: {meters.toFixed(2)} {si}
        </text>
      </svg>
      <Stats>
        <Stat label="Off by" value={meters === right ? 'nothing' : `${(meters / right).toFixed(1)} times`} good={meters === right} />
      </Stats>
    </>
  );
}

function Measures({ left, right }: Extract<Props, { kind: 'measures' }>): JSX.Element {
  const [a, setA] = useState(left.value);
  const [b, setB] = useState(right.value);
  const [ua, setUa] = useState(left.unit);
  const [ub, setUb] = useState(right.unit);
  const [typed, setTyped] = useState<'numbers' | 'measures'>('numbers');
  const real = [a * left.units[ua], b * right.units[ub]];
  const less = typed === 'numbers' ? a < b : real[0] < real[1];
  const truth = real[0] < real[1];
  return (
    <>
      <Controls>
        <Choice label="The code holds" options={[{ value: 'numbers', label: 'bare numbers' }, { value: 'measures', label: 'numbers with units' }]} value={typed} set={setTyped} />
        <Slider label={left.label} value={a} set={setA} min={0} max={left.max} step={left.max / 50} unit={ua} show={(v) => v.toFixed(1)} />
        <Choice label="measured in" options={Object.keys(left.units)} value={ua} set={setUa} />
        <Slider label={right.label} value={b} set={setB} min={0} max={right.max} step={right.max / 50} unit={ub} show={(v) => v.toFixed(1)} />
        <Choice label="measured in" options={Object.keys(right.units)} value={ub} set={setUb} />
      </Controls>
      <Stats>
        <Stat label={`The code says: ${left.label.toLowerCase()} is under ${right.label.toLowerCase()}`} value={less ? 'true' : 'false'} />
        <Stat label="Really" value={truth ? 'true' : 'false'} good={truth === less} />
      </Stats>
      <Note>{truth === less ? '' : typed === 'numbers' ? `It compared ${a.toFixed(1)} with ${b.toFixed(1)} and never knew they were in different units.` : ''}</Note>
    </>
  );
}
