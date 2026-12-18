import { useState, type JSX } from 'react';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';
import { Parts, type Part } from '../parts';

type State = 'SCORE' | 'OVERRIDE_TURRET' | 'OVERRIDE_HOOD' | 'OVERRIDE_FLYWHEEL';
const NAMES = ['Turret', 'Hood', 'Flywheel'];
/** An override drives one part by hand. The other two get no new orders, so they hold the last ones. */
export function OneByHand(): JSX.Element {
  const [state, setState] = useState<State>('SCORE');
  const by = NAMES.findIndex((n) => state.endsWith(n.toUpperCase()));
  const last = ['last angle', 'last angle', 'last speed'];
  const rows: Part[] = NAMES.map((name, i) => (by < 0 ? { name, does: 'follows the hub', is: 'on' } : i === by ? { name, does: 'your volts', is: 'bad' } : { name, does: `keeps its ${last[i]}`, is: 'off' }));
  return (
    <Frame>
      <Choice<State> label="Shooter state" options={[['SCORE', 'Score'], ['OVERRIDE_TURRET', 'Turret'], ['OVERRIDE_HOOD', 'Hood'], ['OVERRIDE_FLYWHEEL', 'Flywheel']]} value={state} set={setState} />
      <svg viewBox="0 0 330 112" className={s.art} role="img" aria-label="Rows for the turret, hood and flywheel. In an override state, one of them runs on the operator's volts and the other two keep doing what they were last told.">
        <Parts rows={rows} />
      </svg>
      <Say>{by < 0 ? 'Something’s stuck? The operator can drive one part by hand. Pick one.' : `Only the ${NAMES[by].toLowerCase()} listens to the operator. Nobody sends the other two anything new.`}</Say>
    </Frame>
  );
}
