import { useState, type JSX } from 'react';
import { BLUE, DIM, INK, Text } from '../../figure/art';
import { calm, Frame, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { IntakeSide, OUT, toward } from './intake';

type Switch = 'Extension' | 'Rollers';
/** What each command does: which switch it touches, and where it puts it. */
const COMMANDS: Record<string, [Switch, string]> = {
  extend: ['Extension', 'INTAKE'],
  retract: ['Extension', 'STOW'],
  intakeRollers: ['Rollers', 'INTAKE'],
  extakeRollers: ['Rollers', 'EXTAKE'],
  stopRollers: ['Rollers', 'STOP'],
};
const SPOTS: Record<Switch, string[]> = { Extension: ['STOW', 'INTAKE'], Rollers: ['STOP', 'INTAKE', 'EXTAKE'] };

/** Two switches that don't know about each other. Each command moves one of them. */
export function TwoSwitches(): JSX.Element {
  const [set, setSet] = useState<Record<Switch, string>>({ Extension: 'STOW', Rollers: 'STOP' });
  const [last, setLast] = useState<string>();
  const [at, setAt] = useState(0);
  const [spin, setSpin] = useState(0);
  const goal = set.Extension === 'INTAKE' ? OUT : 0;
  const way = set.Rollers === 'INTAKE' ? 1 : set.Rollers === 'EXTAKE' ? -1 : 0;
  const box = useFrames((dt) => {
    if (at !== goal) setAt(toward(at, goal, dt * 0.5));
    if (way) setSpin(spin + way * dt * 300);
  });
  const run = (name: string) => {
    const [which, to] = COMMANDS[name];
    setSet((all) => ({ ...all, [which]: to }));
    setLast(name);
    if (calm()) setAt((was) => (which === 'Extension' ? (to === 'INTAKE' ? OUT : 0) : was));
  };
  const panel = (which: Switch, x: number) => (
    <g transform={`translate(${x} 0)`}>
      <rect x="1" y="1" width="156" height="96" rx="8" fill="#26282c" stroke={last && COMMANDS[last][0] === which ? BLUE : DIM} strokeWidth={last && COMMANDS[last][0] === which ? 3 : 1.5} />
      <Text x={79} y={19} text={which} middle bold />
      {SPOTS[which].map((spot, i) => {
        const on = set[which] === spot;
        return (
          <g key={spot} transform={`translate(28 ${40 + i * 21})`}>
            <circle r="7" fill={on ? BLUE : '#141516'} stroke={on ? '#fff' : DIM} strokeWidth="1.5" />
            <Text x={16} y={4.5} text={spot} bold={on} color={on ? '#fff' : INK} />
          </g>
        );
      })}
    </g>
  );
  return (
    <Frame box={box}>
      <svg
        viewBox="0 0 330 196"
        className={s.art}
        role="img"
        aria-label="Two switches above a drawing of the intake. The Extension switch can be at STOW or INTAKE, and slides the intake in and out. The Rollers switch can be at STOP, INTAKE or EXTAKE, and turns the rollers. Extend and retract move only the Extension switch. IntakeRollers, extakeRollers and stopRollers move only the Rollers switch."
      >
        {panel('Extension', 3)}
        {panel('Rollers', 170)}
        <g transform="translate(0 108)">
          <IntakeSide out={at} rollers={way > 0 ? 'in' : way < 0 ? 'out' : 'off'} spin={spin} />
        </g>
      </svg>
      <div className={s.controls}>
        {Object.keys(COMMANDS).map((name) => (
          <button key={name} type="button" className={s.code} onClick={() => run(name)}>
            {name}
          </button>
        ))}
      </div>
      <p className={s.say} aria-live="polite">
        {last ? `${last} moved the ${COMMANDS[last][0]} switch to ${COMMANDS[last][1]}. It left the other switch alone.` : 'Each button runs one command. Watch which switch it moves.'}
      </p>
    </Frame>
  );
}
