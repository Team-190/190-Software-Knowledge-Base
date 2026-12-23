import { useState, type JSX } from 'react';
import { Text } from '../../figure/art';
import { Choice, Frame, Say, useCalm, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { DOWN, IN, Linkage } from '../rebuilt_2026/fourbar';

type State = 'STOW' | 'INTAKE' | 'AGITATE';
const SAYS: Record<State, string> = {
  STOW: 'STOW: tucked in at the smallest angle, inside the frame perimeter.',
  INTAKE: 'INTAKE: all the way out at the largest angle, roller on the carpet.',
  AGITATE: 'AGITATE starts from the same spot as INTAKE. The agitate command then swings it in and out to shake fuel loose; the map only says where it begins.',
};

/** Each intake state is a place for the linkage to go. Two states can share a place. */
export function ThreePlaces(): JSX.Element {
  const [state, setState] = useState<State>('STOW');
  const [angle, setAngle] = useState(IN);
  const goal = state === 'STOW' ? IN : DOWN;
  const still = useCalm();
  const box = useFrames((dt) => setAngle((a) => (Math.abs(goal - a) < 0.5 ? goal : a + Math.sign(goal - a) * Math.min(Math.abs(goal - a), 140 * dt))));
  return (
    <Frame box={box}>
      <svg viewBox="0 20 330 180" className={s.art} role="img" aria-label="The intake's four-bar linkage moving to the angle for the state you pick: tucked in for STOW, out on the floor for INTAKE and AGITATE.">
        <Linkage position={IN} faint />
        <Linkage position={DOWN} faint />
        <Linkage position={still ? goal : angle} rollers={state === 'STOW' ? 'off' : 'in'} />
        <Text x={6} y={36} text={`${state} → ${goal === IN ? 'min' : 'max'} angle (${goal}°)`} bold color="#86b6ef" />
      </svg>
      <Choice<State> label="State" options={[['STOW', 'STOW'], ['INTAKE', 'INTAKE'], ['AGITATE', 'AGITATE']]} value={state} set={setState} code />
      <Say>{SAYS[state]}</Say>
    </Frame>
  );
}
