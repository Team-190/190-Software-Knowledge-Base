import { useState, type JSX } from 'react';
import { BLUE, DIM, INK, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say } from '../Frame';
import s from '../lessons.module.css';
import { Parts, type Part } from '../parts';

/** Two questions come before the shooter's state, and the first one that says yes decides everything. */
export function SafetyFirst(): JSX.Element {
  const [stowed, setStowed] = useState(false);
  const [tuck, setTuck] = useState(false);
  const at = stowed ? 0 : tuck ? 1 : 2;
  const rows: Part[][] = [
    [{ name: 'Hood', does: 'folded', is: 'good' }, { name: 'Turret', does: 'no power', is: 'good' }, { name: 'Flywheel', does: 'stopped', is: 'good' }],
    [{ name: 'Hood', does: 'folded', is: 'good' }, { name: 'Turret', does: 'as before', is: 'off' }, { name: 'Flywheel', does: 'as before', is: 'off' }],
    [{ name: 'Hood', does: 'SCORE angle', is: 'on' }, { name: 'Turret', does: 'aiming at the hub', is: 'on' }, { name: 'Flywheel', does: 'SCORE speed', is: 'on' }],
  ];
  const gate = (i: number, q: string) => (
    <g transform={`translate(0 ${i * 34})`}>
      <rect x="4" y="4" width="322" height="28" rx="14" fill={at === i ? '#1c3f6b' : '#26282c'} stroke={at === i ? BLUE : DIM} strokeWidth={at === i ? 2.5 : 1.5} opacity={at < i ? 0.45 : 1} />
      <Text x={20} y={22.5} text={q} bold={at === i} color={at === i ? '#fff' : INK} />
      <Text x={312} y={22.5} text={at === i ? 'this one' : at > i ? 'no' : 'never asked'} end color={at === i ? '#fff' : INK} />
    </g>
  );
  return (
    <Frame>
      <svg viewBox="0 0 330 222" className={s.art} role="img" aria-label="Three questions in order: is the intake stowed, must the hood fold, and which state is the shooter in. The first that applies decides what the hood, turret and flywheel do.">
        {gate(0, 'Is the intake stowed?')}
        {gate(1, 'Must the hood fold?')}
        {gate(2, 'State: SCORE')}
        <Parts rows={rows[at]} y={112} />
      </svg>
      <div className={s.controls}>
        <Check label="Intake is stowed" on={stowed} set={setStowed} />
        <Check label="Near a trench" on={tuck} set={setTuck} />
      </div>
      <Say>{stowed ? 'The driver wants to score, but the stowed intake is right next to the turret. Everything stops, whatever the state says.' : tuck ? 'Only the hood is in danger under the trench, so only the hood moves.' : 'Nothing’s in the way, so the state decides.'}</Say>
    </Frame>
  );
}
