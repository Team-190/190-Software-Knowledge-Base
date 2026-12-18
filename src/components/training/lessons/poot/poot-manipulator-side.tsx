import { useState, type JSX } from 'react';
import { GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';
import { Swing } from './arm';

type Side = 'RIGHT' | 'LEFT';
type State = 'SCORE' | 'PRE_SCORE' | 'REEF_INTAKE' | 'ALGAE_SCORE';
const ANGLE: Record<State, number> = { SCORE: 90, PRE_SCORE: -25, REEF_INTAKE: 90, ALGAE_SCORE: 25 };
const ALGAE: State[] = ['REEF_INTAKE', 'ALGAE_SCORE'];

/** Coral angles are written for the right side and flip for the left. Algae angles never flip. */
export function MirrorCoralOnly(): JSX.Element {
  const [side, setSide] = useState<Side>('LEFT');
  const [state, setState] = useState<State>('SCORE');
  const algae = ALGAE.includes(state);
  const angle = !algae && side === 'LEFT' ? -ANGLE[state] : ANGLE[state];
  const reefX = side === 'RIGHT' ? 300 : 30;
  return (
    <Frame>
      <Choice<State> label="Arm state" code options={[['SCORE', 'SCORE'], ['PRE_SCORE', 'PRE_SCORE'], ['REEF_INTAKE', 'REEF_INTAKE'], ['ALGAE_SCORE', 'ALGAE_SCORE']]} value={state} set={setState} />
      <svg viewBox="0 0 330 170" className={s.art} role="img" aria-label="Poot from the front with the reef on its left or right. Coral states point the arm toward the reef's side; algae states always point the same way.">
        <rect x={reefX - 12} y="30" width="24" height="120" rx="4" fill="#34373d" stroke={algae ? INK : GREEN} strokeWidth="2" />
        <Text x={reefX} y={20} text="reef" middle color={INK} />
        <Swing x={165} y={100} angle={angle} color={algae ? ORANGE : GREEN} long={72} />
        <Text x={165} y={166} text={`goal ${angle}°`} middle bold color="#fff" />
      </svg>
      <Choice<Side> label="Score side" options={[['LEFT', 'Left side'], ['RIGHT', 'Right side']]} value={side} set={setSide} />
      <Say>{algae ? 'An algae state: the same angle on either side. Algae is always taken and scored the same way.' : side === 'LEFT' ? 'A coral state, mirrored: the written angle, negated.' : 'A coral state on the right: the angle as written.'}</Say>
    </Frame>
  );
}
