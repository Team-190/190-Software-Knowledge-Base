import { useState, type JSX } from 'react';
import { BLUE, GREEN, INK, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say } from '../Frame';
import s from '../lessons.module.css';
import { GraphView, search, type State } from './ss-graph';

/** Breadth-first search, one visit at a time: the queue, what's been seen, and the path walked back through parents. */
export function OneRingAtATime(): JSX.Element {
  const [goal, setGoal] = useState<State>('SCORE_L4');
  const [algae, setAlgae] = useState(false);
  const [i, setI] = useState(0);
  const start: State = 'REEF_ALGAE';
  const { steps, path } = search(start, goal, algae);
  const step = i === 0 ? { visit: start, queue: [start], seen: [start] } : steps[Math.min(i, steps.length) - 1];
  const done = i > steps.length;
  return (
    <Frame>
      <Check label="Has algae" on={algae} set={(v) => { setAlgae(v); setI(0); }} />
      <GraphView
        label="The simplified superstructure graph, searched breadth-first from REEF ALGAE. Seen states are shaded; the state being visited has a blue ring. When the search ends, the path is drawn in green."
        pick={(s) => { if (s !== start) { setGoal(s); setI(0); } }}
        lit={done ? path : []}
        colorOf={(s) => (step.seen.includes(s) ? '#1c3f6b' : undefined)}
        ring={(s) => (s === goal ? GREEN : !done && i > 0 && s === step.visit ? BLUE : s === start ? INK : undefined)}
        height={350}
      >
        <Text x={4} y={328} text={done ? (path.length ? `first step: ${path[1] ?? start}` : 'no path: return empty') : i === 0 ? 'nothing visited yet' : `visiting ${step.visit}`} bold color={done && path.length ? GREEN : '#fff'} />
        <Text x={4} y={346} text={done ? `path: ${path.map((x) => x.replace('SCORE_', 'S_')).join('→') || 'none'}` : `queue: ${step.queue.join(', ') || 'empty'}`} color={INK} />
      </GraphView>
      <div className={s.controls}>
        <button type="button" onClick={() => setI(Math.min(steps.length + 1, i + 1))} disabled={done}>Next visit</button>
        <button type="button" onClick={() => setI(0)}>Start over</button>
      </div>
      <Say>{done ? (path.length ? 'Walked back from the goal through each state’s parent. The superstructure only needs the first step.' : 'The goal was never reached with these edges.') : i === 0 ? `From ${start} to ${goal}. Tap another state to change the goal.` : 'Take the first state from the queue; add each neighbor not seen yet, and remember where it came from.'}</Say>
    </Frame>
  );
}
