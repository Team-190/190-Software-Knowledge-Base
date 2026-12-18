import type { JSX, ReactNode } from 'react';
import { DIM, GREEN, INK, ORANGE } from '../../figure/art';

/** A small superstructure graph, simplified from Redundancy's: real state names, fewer of them. */
export type State = 'STOW_DOWN' | 'L2' | 'L3' | 'L4' | 'SCORE_L4' | 'REEF_ALGAE' | 'STOW_UP' | 'BARGE' | 'SCORE_BARGE';
export type Tag = 'none' | 'noAlgae' | 'algae';

export const AT: Record<State, [number, number]> = {
  STOW_DOWN: [54, 120],
  L2: [150, 30],
  L3: [150, 80],
  L4: [150, 130],
  SCORE_L4: [272, 130],
  REEF_ALGAE: [54, 210],
  STOW_UP: [150, 236],
  BARGE: [272, 236],
  SCORE_BARGE: [272, 296],
};
const PAIRS: [State, State, Tag, Tag][] = [
  ['STOW_DOWN', 'L2', 'noAlgae', 'noAlgae'],
  ['STOW_DOWN', 'L3', 'noAlgae', 'noAlgae'],
  ['STOW_DOWN', 'L4', 'noAlgae', 'noAlgae'],
  ['L2', 'L3', 'none', 'none'],
  ['L3', 'L4', 'none', 'none'],
  ['L4', 'SCORE_L4', 'noAlgae', 'noAlgae'],
  ['STOW_DOWN', 'REEF_ALGAE', 'none', 'none'],
  ['REEF_ALGAE', 'STOW_UP', 'algae', 'none'],
  ['STOW_UP', 'BARGE', 'algae', 'algae'],
  ['BARGE', 'SCORE_BARGE', 'algae', 'none'],
  ['BARGE', 'STOW_DOWN', 'noAlgae', 'none'],
];
export type Edge = { from: State; to: State; tag: Tag };
export const EDGES: Edge[] = PAIRS.flatMap(([a, b, ab, ba]) => [
  { from: a, to: b, tag: ab },
  { from: b, to: a, tag: ba },
]);
export const STATES = Object.keys(AT) as State[];
export const edge = (from: State, to: State) => EDGES.find((e) => e.from === from && e.to === to);
export const allowed = (e: Edge, algae: boolean) => e.tag === 'none' || (e.tag === 'algae') === algae;

/** Breadth-first search, recording each step so a picture can replay it. */
export function search(start: State, goal: State, algae: boolean) {
  const parent = new Map<State, State | null>([[start, null]]);
  const queue: State[] = [start];
  const steps: { visit: State; queue: State[]; seen: State[] }[] = [];
  while (queue.length) {
    const now = queue.shift()!;
    if (now !== goal)
      for (const e of EDGES.filter((x) => x.from === now && allowed(x, algae)))
        if (!parent.has(e.to)) {
          parent.set(e.to, now);
          queue.push(e.to);
        }
    steps.push({ visit: now, queue: [...queue], seen: [...parent.keys()] });
    if (now === goal) break;
  }
  const path: State[] = [];
  if (parent.has(goal)) for (let s: State | null = goal; s; s = parent.get(s) ?? null) path.unshift(s);
  return { steps, path, parent };
}

const short = (s: State) => s.replace('SCORE_', 'SCORE ').replace('_', ' ');

/** Draws the graph. Each edge is a line; arrows show which way. */
export function GraphView({
  lit = [],
  pick,
  colorOf,
  ring,
  dimEdge,
  label,
  children,
  height = 320,
}: {
  lit?: State[];
  pick?: (s: State) => void;
  colorOf?: (s: State) => string | undefined;
  ring?: (s: State) => string | undefined;
  dimEdge?: (e: Edge) => boolean;
  label: string;
  children?: ReactNode;
  height?: number;
}): JSX.Element {
  const onPath = (e: Edge) => lit.some((s, i) => s === e.from && lit[i + 1] === e.to);
  return (
    <svg viewBox={`0 0 330 ${height}`} role="img" aria-label={label} style={{ width: '100%', height: 'auto', display: 'block', touchAction: 'manipulation' }}>
      <defs>
        <marker id="ssArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M0 0L10 5L0 10z" fill={INK} />
        </marker>
        <marker id="ssArrowLit" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M0 0L10 5L0 10z" fill={GREEN} />
        </marker>
      </defs>
      {EDGES.map((e, i) => {
        const [x1, y1] = AT[e.from];
        const [x2, y2] = AT[e.to];
        const len = Math.hypot(x2 - x1, y2 - y1);
        const [ux, uy] = [(x2 - x1) / len, (y2 - y1) / len];
        const [nx, ny] = [-uy * 4, ux * 4]; // offset each direction to its own side
        const on = onPath(e);
        const dim = dimEdge?.(e);
        return (
          <path
            key={i}
            d={`M${x1 + ux * 24 + nx} ${y1 + uy * 14 + ny}L${x2 - ux * 26 + nx} ${y2 - uy * 16 + ny}`}
            stroke={on ? GREEN : e.tag === 'algae' ? '#2fa8a0' : e.tag === 'noAlgae' ? ORANGE : INK}
            strokeWidth={on ? 3 : 1.5}
            strokeDasharray={dim ? '2 5' : undefined}
            opacity={dim ? 0.35 : 1}
            markerEnd={`url(#${on ? 'ssArrowLit' : 'ssArrow'})`}
          />
        );
      })}
      {STATES.map((s) => {
        const [x, y] = AT[s];
        return (
          <g key={s} onClick={pick ? () => pick(s) : undefined} style={{ cursor: pick ? 'pointer' : undefined }}>
            <rect x={x - 46} y={y - 13} width="92" height="26" rx="13" fill={colorOf?.(s) ?? '#26282c'} stroke={ring?.(s) ?? (lit.includes(s) ? GREEN : DIM)} strokeWidth={ring?.(s) || lit.includes(s) ? 3 : 1.5} />
            <text x={x} y={y + 4} fill="#fff" fontSize="10.5" fontWeight={700} textAnchor="middle">{short(s)}</text>
          </g>
        );
      })}
      {children}
    </svg>
  );
}

/** The key for edge colors. */
export function EdgeKey(): JSX.Element {
  return (
    <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', fontSize: '0.8rem', justifyContent: 'center' }}>
      <span><span style={{ color: INK }}>■</span> any time</span>
      <span><span style={{ color: ORANGE }}>■</span> only without algae</span>
      <span><span style={{ color: '#2fa8a0' }}>■</span> only with algae</span>
    </div>
  );
}
