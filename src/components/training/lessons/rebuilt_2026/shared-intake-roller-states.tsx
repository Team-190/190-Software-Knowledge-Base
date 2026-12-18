import { useState, type JSX } from 'react';
import { FUEL, Text } from '../../figure/art';
import { Choice, Frame, Say, useCalm, useFrames } from '../Frame';
import { toward } from '../horse/intake';
import { Hold } from '../horse/pad';
import s from '../lessons.module.css';
import { DOWN, IN, Linkage } from './fourbar';

type State = 'STOW' | 'INTAKE' | 'AGITATE';

/** The same state can need two voltages: it depends on what else is true right now. */
export function StateAndWhen(): JSX.Element {
  const [state, setState] = useState<State>('STOW');
  const [fast, setFast] = useState(false);
  const [is, setIs] = useState(IN);
  const [spin, setSpin] = useState(0);
  const goal = state === 'STOW' ? IN : state === 'INTAKE' ? DOWN : 120;
  const moving = is !== goal;
  const volts = state === 'STOW' ? (moving ? -4 : 0) : state === 'INTAKE' ? (fast ? 11 : 5) : 3;
  const still = useCalm();
  const box = useFrames((dt) => {
    if (moving) setIs(toward(is, goal, dt * 70));
    if (volts) setSpin((a) => (a + volts * 45 * dt) % 360);
  });
  const rows: [string, string, boolean][] = [
    ['STOW, still moving', 'EXTAKE_VOLTAGE', state === 'STOW' && moving],
    ['STOW, all the way in', '0 V', state === 'STOW' && !moving],
    ['INTAKE, button held', 'INTAKE_VOLTAGE', state === 'INTAKE' && fast],
    ['INTAKE, button up', '5 V', state === 'INTAKE' && !fast],
    ['AGITATE', '3 V', state === 'AGITATE'],
  ];
  const change = (next: State) => {
    setState(next);
    if (still && next !== 'STOW') setIs(next === 'INTAKE' ? DOWN : 120); // stowing without motion shows the moving row first
  };
  return (
    <Frame box={box}>
      <Choice<State> label="Intake state" code options={[['STOW', 'STOW'], ['INTAKE', 'INTAKE'], ['AGITATE', 'AGITATE']]} value={state} set={change} />
      <svg viewBox="0 20 330 168" className={s.art} role="img" aria-label="The intake on its linkage. Its roller spits fuel out while it swings in, stops once it's in, and pulls fuel in while it's out, faster while the button is held.">
        <Linkage position={is} rollers={volts > 0 ? 'in' : volts < 0 ? 'out' : 'off'} spin={spin} />
        <Text x={324} y={40} text={`${volts} V`.replace('-', '−')} end bold color="#fff" />
        {state === 'INTAKE' && !moving && <circle cx="276" cy="172" r="9" fill={FUEL} />}
      </svg>
      <div className={s.controls}>
        <Hold on={fast} set={setFast}>
          Hold the fast button
        </Hold>
        {still && moving && (
          <button type="button" onClick={() => setIs(goal)}>
            Finish the swing
          </button>
        )}
      </div>
      <table className={s.table}>
        <tbody>
          {rows.map(([when, what, on]) => (
            <tr key={when} data-on={on || undefined}>
              <td style={{ textAlign: 'left' }}>{when}</td>
              <td>
                <code>{what}</code>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Say>{state === 'STOW' ? (moving ? 'It spits while it swings in, so no fuel gets pinched.' : 'In, and stopped. Deploy it, then stow it again and watch the first row.') : state === 'INTAKE' ? 'Hold the button, and the same state uses a different voltage.' : 'A gentle pull, to keep fuel from falling out while it shakes.'}</Say>
    </Frame>
  );
}
