import { useId, useState, type JSX } from 'react';
import { BLUE, DIM, FUEL, GREEN, INK, RobotTop, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { calm, Frame, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { toward } from './intake';
import { Hold } from './pad';
import { Launcher } from './shooter';

const AIMED = -35; // which way the nose points when the shooter, on the back, points at the hub
const AWAY = 60;
const EVERY = 0.4;

/** One bumper, two jobs. The drive checks the bumper every loop, so it stops by itself. The shooter was told once, so it has to be told again. */
export function OneBumperTwoJobs(): JSX.Element {
  const [held, setHeld] = useState(false);
  const [shooting, setShooting] = useState(false);
  const [stops, setStops] = useState(false);
  const [nose, setNose] = useState(AWAY);
  const [wheel, setWheel] = useState(0);
  const [turn, setTurn] = useState(0);
  const clip = useId().replace(/:/g, '');
  const [fed, setFed] = useState(0); // seconds since fuel started going
  const [used, setUsed] = useState(false);
  const step = (dt: number) => {
    if (held && nose !== AIMED) setNose(toward(nose, AIMED, dt * 130));
    if (!held && nose !== AWAY) setNose(toward(nose, AWAY, dt * 90));
    if (wheel !== (shooting ? 1 : 0)) setWheel(toward(wheel, shooting ? 1 : 0, dt * 1.1));
    if (wheel) setTurn((turn + wheel * dt * 700) % 360);
    // Fuel starts once it's ready and aimed. After that, nothing checks again.
    if (shooting && (fed || (wheel === 1 && nose === AIMED))) setFed(fed + dt);
  };
  const box = useFrames(step);
  const hold = (on: boolean) => {
    setHeld(on);
    if (on) {
      setUsed(true);
      setShooting(true);
    } else if (stops) {
      setShooting(false);
      setFed(0);
    }
    if (calm()) {
      setNose(on ? AIMED : AWAY);
      setWheel(on || !stops ? 1 : 0);
      setFed(on || !stops ? 0.1 : 0);
    }
  };
  const row = (y: number, name: string, on: boolean, text: string) => (
    <g>
      <rect x="112" y={y} width="214" height="40" rx="7" fill={on ? '#1c3f6b' : '#26282c'} stroke={on ? BLUE : DIM} strokeWidth="2" />
      <Text x={122} y={y + 16} text={name} bold color="#fff" />
      <Text x={122} y={y + 32} text={text} />
    </g>
  );
  const say = held
    ? 'Both jobs start from the same press.'
    : shooting
      ? 'The drive let go by itself, because it checks the bumper every loop. The shooter was never told to stop.'
      : used
        ? 'The drive let go by itself, and the release told the shooter to stop.'
        : 'Hold the bumper for a few seconds, then let go.';
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 254" className={s.art} role="img" aria-label="One bumper wired to two jobs. The drive aims the robot's back at the hub while the bumper is held, and stops by itself on release. The shooter starts on the press, and keeps shooting after the release unless it is told to stop.">
        <rect x="4" y="32" width="76" height="34" rx="12" fill={held ? '#1c5cab' : '#3b3e45'} stroke={held ? '#fff' : DIM} strokeWidth="2" />
        <Text x={42} y={53} text="RB" middle bold color="#fff" />
        <path d="M80 49H96M96 24V74M96 24H112M96 74H112" fill="none" stroke={held ? BLUE : DIM} strokeWidth="3" />
        {row(4, 'Drive', held, held ? 'aiming at the hub' : 'the sticks turn it')}
        {row(54, 'Shooter and floor', shooting, fed ? 'shooting' : shooting ? 'getting ready' : 'stopped')}
        <rect x="14" y="106" width="32" height="32" fill="#1d3552" stroke={BLUE} strokeWidth="2" />
        <Text x={30} y={126} text="hub" middle />
        <g transform="translate(106 188)">
          <RobotTop x={0} y={0} heading={nose} size={21} />
          <path transform={`rotate(${-nose})`} d="M-30 0H-21" stroke={FUEL} strokeWidth="7" />
          {held && nose === AIMED && <path transform={`rotate(${-nose})`} d="M-34 0H-82" stroke={GREEN} strokeWidth="2" strokeDasharray="4 4" />}
        </g>
        <Text x={14} y={246} text="yellow: shooter, on the back" />
        <clipPath id={clip}>
          <rect x="180" y="104" width="150" height="150" />
        </clipPath>
        <g clipPath={`url(#${clip})`}>
          <g transform="translate(256 178)">
          <Launcher hood={18} turn={turn} fuel={fed ? [(fed % EVERY) - 0.3, (fed % EVERY) + EVERY - 0.3].filter((x) => x < fed) : []} />
          </g>
        </g>
        <Text x={322} y={246} text={wheel === 1 ? 'up to speed' : wheel ? 'changing speed' : 'still'} end color={INK} />
      </svg>
      <div className={s.controls}>
        <Hold on={held} set={hold}>
          Hold the right bumper
        </Hold>
        <Check
          label="Letting go stops the shooter"
          on={stops}
          set={(v) => {
            setStops(v);
            setShooting(false);
            setFed(0);
            setUsed(false);
          }}
        />
      </div>
      <p className={s.say} aria-live="polite">
        {say}
      </p>
    </Frame>
  );
}
