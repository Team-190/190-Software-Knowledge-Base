import { useState, type JSX } from 'react';
import { BLUE, DIM, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame } from '../Frame';
import s from '../lessons.module.css';

const STICK = 1.5;
/** One override: the button, and whether the code takes over while it's held or while it isn't (`up`). Speeds are made up. */
type Override = { name: string; when: string; /** The button's full name, if `when` is short. */ button?: string; speed: number; up?: boolean };
/** Horse's rotation overrides, in the list's order. */
const LIST: Override[] = [
  { name: 'Aim at the hub', when: 'right bumper', speed: -2.4 },
  { name: 'Straighten out', when: 'left trigger', speed: 0.8 },
];

/** The list is checked from the top. The first condition that's true decides, and the joystick is the fallback. */
export function FirstOneWins({ title = 'Who turns the robot? Checked from the top:', list = LIST, slowable = true, says }: { title?: string; list?: Override[]; /** What each winner means, the joystick last. */ says?: string[]; /** Whether slow mode can ever change the turning. */ slowable?: boolean }): JSX.Element {
  const [held, setHeld] = useState(list.map((x, i) => i === 1 || !!x.up));
  const [slow, setSlow] = useState(false);
  const wants = list.map((x, i) => held[i] !== !!x.up);
  const N = list.length;
  const win = wants.indexOf(true); // -1 is the joystick
  const speed = win >= 0 ? list[win].speed : STICK * (slow ? 0.5 : 1);
  const show = (v: number) => `${v.toFixed(v === 0.75 ? 2 : 1).replace('-', '−')} rad/s`;
  const row = (i: number, title: string, note: string, value: number, state: string) => {
    const on = i === (win < 0 ? N : win);
    const skipped = i > (win < 0 ? N : win);
    const y = 24 + i * 56;
    return (
      <g key={i} opacity={skipped ? 0.4 : 1}>
        <rect x="4" y={y} width="236" height="46" rx="7" fill={on ? '#1c3f6b' : '#26282c'} stroke={on ? BLUE : DIM} strokeWidth={on ? 3 : 2} />
        <Text x={14} y={y + 19} text={title} bold color="#fff" />
        <Text x={14} y={y + 36} text={note} />
        <Text x={230} y={y + 19} text={show(value)} end bold={on} />
        <Text x={230} y={y + 36} text={state} end color={on ? '#86b6ef' : INK} bold={on} />
        {on && <path d={`M240 ${y + 23}H262V${24 + N * 28 + 23}H270`} fill="none" stroke={BLUE} strokeWidth="3.5" />}
      </g>
    );
  };
  return (
    <Frame>
      <div className={s.controls}>
        {list.map((x, i) => (
          <Check key={x.name} label={`Hold the ${x.button ?? x.when}`} on={held[i]} set={(on) => setHeld(held.map((h, j) => (j === i ? on : h)))} />
        ))}
        {slowable && <Check label="Slow mode" on={slow} set={setSlow} />}
      </div>
      <svg viewBox={`0 0 330 ${88 + N * 56}`} className={s.art} role="img" aria-label={`A list of who can turn the robot, checked from top to bottom: ${list.map((x) => x.name.toLowerCase()).join(', then ')}, then the joystick. The first one that wants to turn the robot sets the speed.${slowable ? ' Slow mode only changes the joystick’s number.' : ''}`}>
        <Text x={4} y={14} text={title} />
        {list.map((x, i) => row(i, x.name, `if ${x.when} ${x.up ? 'isn’t' : 'is'} held`, x.speed, win < 0 || i < win ? 'no, next' : i === win ? 'yes, use this' : 'not checked'))}
        {row(N, 'The joystick', slow ? 'slowed to half' : 'if nobody else wants it', STICK * (slow ? 0.5 : 1), win < 0 ? 'use this' : 'not checked')}
        <circle cx="299" cy={47 + N * 28} r="28" fill="#26282c" stroke={ORANGE} strokeWidth="3" />
        <Text x={299} y={44 + N * 28} text="turn" middle />
        <Text x={299} y={59 + N * 28} text={show(speed).replace(' rad/s', '')} middle bold color="#fff" />
      </svg>
      <p className={s.say} aria-live="polite">
        {says ? says[win < 0 ? N : win] : wants[0] && wants[1] ? 'Both want to turn the robot. The first one in the list wins.' : win >= 0 ? `The driver still moves the robot, but ${win ? 'the code turns it to the nearest straight direction' : 'the code aims it'}.${slow ? ' Slow mode doesn’t touch this number.' : ''}` : 'Nobody else wants to turn, so the driver does.'}
      </p>
    </Frame>
  );
}
