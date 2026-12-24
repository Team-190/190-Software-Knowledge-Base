import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type Expr = 'minus' | 'power';
type Group = 'left' | 'right';
const E = {
  minus: { a: 8, op: '-', b: 3, c: 2, f: (x: number, y: number) => x - y, right: false },
  power: { a: 2, op: '^', b: 3, c: 2, f: (x: number, y: number) => x ** y, right: true },
};
const MONO = 'var(--ifm-font-family-monospace)';

/** A chain of the same operator: left first for most, right first for ^. */
export function PowerTower(): JSX.Element {
  const [expr, setExpr] = useState<Expr>('power');
  const [group, setGroup] = useState<Group>('left');
  const e = E[expr];
  const value = group === 'left' ? e.f(e.f(e.a, e.b), e.c) : e.f(e.a, e.f(e.b, e.c));
  const right = (group === 'right') === e.right;
  const text = group === 'left' ? `(${e.a} ${e.op} ${e.b}) ${e.op} ${e.c}` : `${e.a} ${e.op} (${e.b} ${e.op} ${e.c})`;
  const node = (x: number, y: number, t: string, color: string) => (
    <g>
      <circle cx={x} cy={y} r={15} fill="#26282c" stroke={color} strokeWidth="2" />
      <text x={x} y={y + 5} textAnchor="middle" fill={INK} fontSize="13" fontFamily={MONO}>
        {t}
      </text>
    </g>
  );
  const L = group === 'left';
  return (
    <Frame>
      <div className={s.controls}>
        <Choice<Expr> label="Chain" options={[['minus', '8 - 3 - 2'], ['power', '2 ^ 3 ^ 2']]} value={expr} set={setExpr} code />
        <Choice<Group> label="Work out" options={[['left', 'left first'], ['right', 'right first']]} value={group} set={setGroup} />
      </div>
      <svg viewBox="0 0 330 170" className={s.art} role="img" aria-label="The chain drawn as a tree: the operator worked out first is lower down, and its answer feeds the one at the top. Grouping from the left or from the right gives different answers. Minus is meant to go from the left, and power from the right.">
        <path d={L ? 'M165 30L115 80M165 30L215 80M115 80L80 130M115 80L150 130' : 'M165 30L115 80M165 30L215 80M215 80L180 130M215 80L250 130'} stroke={DIM} strokeWidth="1.5" />
        {node(165, 30, e.op, BLUE)}
        {L ? node(115, 80, e.op, BLUE) : node(115, 80, String(e.a), DIM)}
        {L ? node(215, 80, String(e.c), DIM) : node(215, 80, e.op, BLUE)}
        {L ? node(80, 130, String(e.a), DIM) : node(180, 130, String(e.b), DIM)}
        {L ? node(150, 130, String(e.b), DIM) : node(250, 130, String(e.c), DIM)}
        <text x={8} y={164} fill={right ? GREEN : ORANGE} fontSize="13" fontWeight="700" fontFamily={MONO}>
          {`${text} = ${value}${right ? '' : '  (not how it’s meant)'}`}
        </text>
      </svg>
      <Say>{e.right ? 'Powers stack from the top down: 2 ^ 3 ^ 2 means 2 to the 9th. So Power overrides rightAssociative to say true.' : 'Minus goes left to right, like reading. That’s the default, so Minus doesn’t mention it.'}</Say>
    </Frame>
  );
}
