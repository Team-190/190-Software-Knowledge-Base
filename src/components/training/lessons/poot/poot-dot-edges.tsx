import { useState, type JSX } from 'react';
import { DIM, GREEN, INK, Text } from '../../figure/art';
import { Frame, Say } from '../Frame';
import s from '../lessons.module.css';

// The first lines of Poot's Superstructure.dot, from STOW_DOWN.
const LINES: [string, string][] = [
  ['STOW_DOWN', 'L2'],
  ['STOW_DOWN', 'L3'],
  ['STOW_DOWN', 'L4'],
  ['STOW_DOWN', 'STOW_UP'],
];

/** The file gives states and edges, but no commands. The loop gives each edge one. */
export function FileHasNoCommands(): JSX.Element {
  const [done, setDone] = useState(0);
  return (
    <Frame>
      <svg viewBox="0 0 330 196" className={s.art} role="img" aria-label="Four lines of Poot's dot file, each an edge from STOW DOWN, drawn as arrows. Edges with no command are dotted; as the loop runs, each gets its command and turns solid green.">
        {LINES.map(([a, b], i) => (
          <text key={i} x={6} y={18 + i * 17} fill={i < done ? GREEN : INK} fontSize="11" fontFamily="monospace">{`${a} -> ${b}`}</text>
        ))}
        <rect x="6" y="104" width="92" height="26" rx="13" fill="#26282c" stroke={DIM} strokeWidth="1.5" />
        <Text x={52} y={121} text="STOW_DOWN" middle bold color="#fff" />
        {LINES.map(([, b], i) => {
          const y = 90 + i * 24;
          return (
            <g key={b}>
              <path d={`M98 117L222 ${y}`} stroke={i < done ? GREEN : DIM} strokeWidth={i < done ? 2.5 : 1.5} strokeDasharray={i < done ? undefined : '3 4'} />
              <rect x="226" y={y - 11} width="98" height="22" rx="11" fill="#26282c" stroke={DIM} strokeWidth="1.5" />
              <Text x={275} y={y + 4} text={b} middle bold color="#fff" />
            </g>
          );
        })}
        <Text x={6} y={190} text={done < LINES.length ? `next: getEdgeCommand(${LINES[done][0]}, ${LINES[done][1]}, …)` : 'every edge has its command'} color={done < LINES.length ? INK : GREEN} />
      </svg>
      <div className={s.controls}>
        <button type="button" onClick={() => setDone(Math.min(LINES.length, done + 1))} disabled={done >= LINES.length}>Next edge</button>
        <button type="button" onClick={() => setDone(0)}>Start over</button>
      </div>
      <Say>{done === 0 ? 'The importer read these edges from the file. Dotted means there’s no command: taking one would do nothing.' : done < LINES.length ? 'Each edge’s command comes from its two ends.' : 'Now every edge can actually move the robot.'}</Say>
    </Frame>
  );
}
