import { useState, type JSX } from 'react';
import { Check } from '../../simulator/Bench';
import { Frame, Say } from '../Frame';
import { allowed, EdgeKey, GraphView } from './ss-graph';

/** Some edges are only for an arm with algae, some only for one without. The rest are always allowed. */
export function AlgaeDecides(): JSX.Element {
  const [algae, setAlgae] = useState(false);
  return (
    <Frame>
      <Check label="Has algae" on={algae} set={setAlgae} />
      <GraphView label="The simplified superstructure graph. Edges that aren't allowed right now are faded and dotted: without algae, the algae-only edges; with algae, the edges only for an empty arm." dimEdge={(e) => !allowed(e, algae)} />
      <EdgeKey />
      <Say>{algae ? 'With algae, the empty-arm edges fade: the arm would swing the ball where it shouldn’t. Gray edges stay.' : 'Without algae, the algae-only edges fade. Gray edges are always allowed.'}</Say>
    </Frame>
  );
}
