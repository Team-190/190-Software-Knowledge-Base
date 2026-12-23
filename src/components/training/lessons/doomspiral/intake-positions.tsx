import { useState, type JSX } from 'react';
import { Text } from '../../figure/art';
import { Choice, Frame, Say, useCalm, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { DOWN, IN, Linkage } from '../rebuilt_2026/fourbar';

type State = 'STOW' | 'INTAKE' | 'AGITATE';
/** DoomSpiral's angles, as its code measures them. The drawing's angles are its own. */
const ANGLE: Record<State, string> = { STOW: '9°', INTAKE: '168.134766° + 18°', AGITATE: '168.134766° + 18°' };
const SAYS: Record<State, string> = {
  STOW: 'STOW: folded in at 9°, inside the bumpers. The robot starts here.',
  INTAKE: 'INTAKE: out on the floor. The CAD puts the roller on the carpet at 168.134766°, and 18° more presses it down so it grips the fuel.',
  AGITATE: 'AGITATE starts in the same place as INTAKE. The agitate command swings it in and out from there, so the map only says where it starts.',
};

/** Each intake state is a place for the linkage. Two states can share one. */
export function ThreePlaces(): JSX.Element {
  const [state, setState] = useState<State>('STOW');
  const [angle, setAngle] = useState(IN);
  const goal = state === 'STOW' ? IN : DOWN;
  const still = useCalm();
  const box = useFrames((dt) => setAngle((a) => (Math.abs(goal - a) < 0.5 ? goal : a + Math.sign(goal - a) * Math.min(Math.abs(goal - a), 140 * dt))));
  return (
    <Frame box={box}>
      <svg viewBox="0 20 330 180" className={s.art} role="img" aria-label="DoomSpiral's four-bar intake moving to the place for the state you pick: folded in for STOW, out on the floor for INTAKE and AGITATE.">
        <Linkage position={IN} faint />
        <Linkage position={DOWN} faint />
        <Linkage position={still ? goal : angle} rollers={state === 'STOW' ? 'off' : 'in'} />
        <Text x={6} y={36} text={`${state} → ${ANGLE[state]}`} bold color="#86b6ef" />
      </svg>
      <Choice<State> label="State" options={[['STOW', 'STOW'], ['INTAKE', 'INTAKE'], ['AGITATE', 'AGITATE']]} value={state} set={setState} code />
      <Say>{SAYS[state]}</Say>
    </Frame>
  );
}
