import type { JSX } from 'react';
import { FUEL, GREEN } from '../../figure/art';
import { TURNOVER } from '../rebuilt_2026/routes';
import { Trip } from '../rebuilt_2026/trip';

const { OP_1, OP_2 } = TURNOVER;
const LONG = 9.4;
const FIRST = 0.5 + OP_1.seconds;
/** While the second path drives itself, a timer beside it gets the shooter ready early. */
export function ATimerBeside(): JSX.Element {
  return (
    <Trip
      label="Turnover's two OP paths on the blue half of the field. The robot collects on the first. It shoots at the start of the second, collects again, and comes back to score."
      colors={{ SCORE_AGITATE_OP_1: GREEN, SCORE_NO_ROLLER: GREEN, HOLD: FUEL }}
      names="yellow: HOLD · green: scoring"
      marks={[{ at: FIRST + 7.8, text: 'timer', say: 'The timer beside the path ran out. The shooter goes to STOW and starts to aim, and the robot hasn’t even stopped yet.' }]}
      steps={[
        { name: 'Set up', long: 0.5, say: 'Tell the code where it starts, and put the intake out.' },
        { name: 'Path 1', route: OP_1, say: 'Out to the middle and back, with fuel. Nothing else to do here.' },
        { name: 'Path 2', route: OP_2, long: LONG, say: 'The path itself asks for scoring first, then for HOLD.' },
        { name: 'Score', long: 4, shoots: true, say: 'Now your code scores until auto is over.' },
      ]}
    />
  );
}
