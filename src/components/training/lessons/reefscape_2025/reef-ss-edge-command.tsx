import { useState, type JSX } from 'react';
import { GREEN, ORANGE } from '../../figure/art';
import { Frame, Say } from '../Frame';
import { edge, EdgeKey, GraphView, type State } from './ss-graph';

/** Only safe moves are edges. Pick two states: is there a move straight between them? */
export function OnlySafeMoves(): JSX.Element {
  const [from, setFrom] = useState<State>('STOW_DOWN');
  const [to, setTo] = useState<State | null>('SCORE_L4');
  const e = to ? edge(from, to) : undefined;
  return (
    <Frame>
      <GraphView
        label="A simplified superstructure graph: nine states joined by arrows. Tap a state to start from, then another to go to; the picture says whether there is an edge between them."
        pick={(s) => {
          if (s === from || to) {
            setFrom(s);
            setTo(null);
          } else setTo(s);
        }}
        lit={e && to ? [from, to] : [from]}
        ring={(s) => (s === to ? (e ? GREEN : ORANGE) : undefined)}
      />
      <EdgeKey />
      <Say>{!to ? `From ${from}. Now tap where to go.` : e ? `There’s an edge: one command drives from ${from} to ${to}.` : `No edge from ${from} to ${to}: that move isn’t safe in one go. The robot gets there through other states.`}</Say>
    </Frame>
  );
}
