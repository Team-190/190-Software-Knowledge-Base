import { useState, type JSX } from 'react';
import { GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, Slide } from '../Frame';
import { GraphView, type State } from './ss-graph';

// STOW_DOWN → L4 runs 0–0.8 s, then L4 → SCORE_L4 runs 0.8–1.2 s. Made up.
const EDGES: [State, State, number, number][] = [
  ['STOW_DOWN', 'L4', 0, 0.8],
  ['L4', 'SCORE_L4', 0.8, 1.2],
];

/** Current only changes when an edge finishes. Change it when the edge starts, and the code says the robot is somewhere it isn't yet. */
export function OnlyWhenDone(): JSX.Element {
  const [t, setT] = useState(0.4);
  const [early, setEarly] = useState(false);
  const running = EDGES.find(([, , a, b]) => t >= a && t < b);
  const finished = EDGES.filter(([, , , b]) => t >= b);
  const last = finished[finished.length - 1];
  let current: State = last ? last[1] : 'STOW_DOWN';
  let previous: State | '—' = last ? last[0] : '—';
  const next: State | '—' = running ? running[1] : '—';
  if (early && running) {
    previous = running[0];
    current = running[1];
  }
  const row = (y: number, name: string, value: string, color = '#fff') => (
    <g>
      <Text x={10} y={y} text={name} color={INK} />
      <Text x={110} y={y} text={value} bold color={color} />
    </g>
  );
  return (
    <Frame>
      <GraphView label="The simplified superstructure graph with the path from STOW DOWN to L4 to SCORE L4 drawn in green, and below it the superstructure's Previous, Current and Next states at the chosen time." lit={['STOW_DOWN', 'L4', 'SCORE_L4']} ring={(s) => (s === current ? (early && running ? ORANGE : GREEN) : undefined)} height={390}>
        <Text x={10} y={326} text={running ? `moving ${running[0]} → ${running[1]}` : 'at the goal'} bold color="#fff" />
        {row(346, 'Previous', previous)}
        {row(364, 'Current', current, early && running ? ORANGE : GREEN)}
        {row(382, 'Next', next)}
      </GraphView>
      <Slide name="Time" min={0} max={1.4} step={0.05} value={t} set={setT} says={`${t.toFixed(2)} s`} />
      <Check label="Arrive as soon as the edge starts" on={early} set={setEarly} />
      <Say>{early && running ? `The code says Current is ${current}, but the robot is still moving there. Its action would run too early.` : running ? 'An edge is running, so nothing moves on. Current is where the robot last was.' : 'The last edge finished: Next became Current, and Current is the goal.'}</Say>
    </Frame>
  );
}
