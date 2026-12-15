import { useState, type JSX } from 'react';
import { COLORS, ticks } from '../../graph/Graph';
import { deadband, lookup } from './model/tables';
import { Button, Choice, Controls, Note, Slider, Stat, Stats } from './ui';
import s from './interactive.module.css';

type Props =
  | { kind: 'stick'; /** Where the stick sits when nobody touches it. */ drift?: number }
  | { kind: 'table'; x: { name: string; unit: string; max: number }; y: { name: string; unit: string; max: number }; points: [number, number][]; /** What really works, to compare the table with. */ truth?: [number, number][]; ask: number };

export default function CurveExplorer(p: Props): JSX.Element {
  return p.kind === 'stick' ? <Stick {...p} /> : <Table {...p} />;
}

const W = 520;
const H = 240;
const L = 50;
const B = 34;
const px = (v: number, max: number) => L + (v / max) * (W - L - 14);
const py = (v: number, max: number) => H - B - (v / max) * (H - B - 12);

function Axes({ x, y }: { x: { name: string; max: number }; y: { name: string; max: number } }): JSX.Element {
  return (
    <>
      {ticks(0, y.max, 4).map((v) => (
        <g key={`y${v}`}>
          <line x1={L} x2={W - 14} y1={py(v, y.max)} y2={py(v, y.max)} className={s.grid} />
          <text x={L - 7} y={py(v, y.max)} dy="0.32em" textAnchor="end" className={s.tick}>
            {v}
          </text>
        </g>
      ))}
      {ticks(0, x.max, 5).map((v) => (
        <text key={`x${v}`} x={px(v, x.max)} y={H - B + 14} textAnchor="middle" className={s.tick}>
          {v}
        </text>
      ))}
      <text x={(L + W) / 2} y={H - 3} textAnchor="middle" className={s.rowName}>
        {x.name}
      </text>
      <text transform={`translate(12 ${(H - B) / 2}) rotate(-90)`} textAnchor="middle" className={s.rowName}>
        {y.name}
      </text>
    </>
  );
}

function Stick({ drift = 0.06 }: { drift?: number }): JSX.Element {
  const [push, setPush] = useState(drift);
  const [band, setBand] = useState(0);
  const [shape, setShape] = useState<'straight' | 'squared'>('straight');
  const out = (v: number) => {
    const d = deadband(v, band);
    return shape === 'squared' ? d * d : d;
  };
  const line = Array.from({ length: 101 }, (_, i) => `${i ? 'L' : 'M'}${px(i / 100, 1)} ${py(out(i / 100), 1)}`).join('');
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className={s.plot} role="img" aria-label={`A stick pushed ${Math.round(push * 100)} percent drives at ${Math.round(out(push) * 100)} percent speed`}>
        <Axes x={{ name: 'How far the stick is pushed', max: 1 }} y={{ name: 'Robot speed', max: 1 }} />
        <path d={line} fill="none" stroke={COLORS[0]} strokeWidth="2.5" />
        <line x1={px(push, 1)} x2={px(push, 1)} y1={py(0, 1)} y2={py(out(push), 1)} className={s.now} />
        <circle cx={px(push, 1)} cy={py(out(push), 1)} r="6" fill={COLORS[0]} className={s.dot} />
      </svg>
      <Controls>
        <Slider label="Stick" value={push} set={setPush} min={0} max={1} step={0.01} />
        <Slider label="Deadband" value={band} set={setBand} min={0} max={0.4} step={0.01} />
        <Choice label="Then" options={[{ value: 'straight', label: 'leave it' }, { value: 'squared', label: 'square it' }]} value={shape} set={setShape} />
        <Button onClick={() => setPush(drift)}>Let go of the stick</Button>
      </Controls>
      <Stats>
        <Stat label="Robot speed" value={`${(out(push) * 100).toFixed(1)}%`} />
        <Stat label="Stands still when you let go" value={out(drift) === 0 ? 'yes' : 'no, it creeps'} good={out(drift) === 0} />
      </Stats>
    </>
  );
}

function Table({ x, y, points: start, truth, ask }: Extract<Props, { kind: 'table' }>): JSX.Element {
  const [points, setPoints] = useState(start);
  const [at, setAt] = useState(ask);
  const rows = [...points].sort((a, b) => a[0] - b[0]);
  const value = lookup(points, at);
  const real = truth && lookup(truth, at);
  const path = [[0, rows[0]?.[1] ?? 0], ...rows, [x.max, rows.at(-1)?.[1] ?? 0]] as [number, number][];
  const draw = (list: [number, number][]) => list.map((r, i) => `${i ? 'L' : 'M'}${px(r[0], x.max)} ${py(r[1], y.max)}`).join('');
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className={s.plot} role="img" aria-label={`The table gives ${value.toFixed(1)} ${y.unit} at ${at.toFixed(1)} ${x.unit}`}>
        <Axes x={{ name: `${x.name} (${x.unit})`, max: x.max }} y={{ name: `${y.name} (${y.unit})`, max: y.max }} />
        {truth && <path d={draw(truth)} fill="none" className={s.ideal} />}
        <path d={draw(path)} fill="none" stroke={COLORS[0]} strokeWidth="2.5" />
        {rows.map((r) => (
          <circle key={r[0]} cx={px(r[0], x.max)} cy={py(r[1], y.max)} r="5" fill={COLORS[0]} className={s.dot} />
        ))}
        <line x1={px(at, x.max)} x2={px(at, x.max)} y1={py(0, y.max)} y2={py(value, y.max)} className={s.now} />
        <circle cx={px(at, x.max)} cy={py(value, y.max)} r="6" fill={COLORS[1]} className={s.dot} />
      </svg>
      <Controls>
        <Slider label={`Ask at`} value={at} set={setAt} min={0} max={x.max} step={x.max / 100} unit={x.unit} show={(v) => v.toFixed(2)} />
        {truth && (
          <Button onClick={() => setPoints((list) => [...list.filter((r) => Math.abs(r[0] - at) > x.max / 200), [at, lookup(truth, at)]])}>Test a shot here and add it</Button>
        )}
        {truth && <Button onClick={() => setPoints(start)}>Start over</Button>}
      </Controls>
      <Stats>
        <Stat label="The table says" value={`${value.toFixed(1)} ${y.unit}`} />
        {real !== undefined && <Stat label="What really works" value={`${real.toFixed(1)} ${y.unit}`} good={Math.abs(real - value) < y.max * 0.03} />}
        <Stat label="Points measured" value={points.length} />
      </Stats>
      {truth && <Note>Solid line: your table. Dashed line: what really scores.</Note>}
    </>
  );
}
