import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame } from '../Frame';
import s from '../lessons.module.css';

/** The shooter's three sockets: two motors' worth of plugs, and a wire it can ask a question through. */
export function ThreeSockets(): JSX.Element {
  const [where, setWhere] = useState<'sim' | 'real'>('sim');
  const [running, setRunning] = useState(false);
  const real = where === 'real';
  const plug = (x: number, name: string) => (
    <g transform={`translate(${x} 80)`}>
      <path d="M0 12H32V0H62V12H94V58H0Z" fill={real ? '#6b3a26' : '#1c3f6b'} stroke={real ? ORANGE : BLUE} strokeWidth="2" strokeLinejoin="round" />
      <Text x={47} y={32} text={name} middle bold color="#fff" />
      <Text x={47} y={48} text={real ? 'real motor' : 'pretend motor'} middle color="#fff" />
    </g>
  );
  return (
    <Frame>
      <Choice<'sim' | 'real'> label="Where the code runs" options={[['sim', 'In the simulator'], ['real', 'On the robot']]} value={where} set={setWhere} />
      <svg
        viewBox="0 0 330 250"
        className={s.art}
        role="img"
        aria-label="The shooter has three sockets. A flywheel plug and a hood plug fit the first two: pretend motors in the simulator, real motors on the robot. The third is a wire to RobotState, the same in both, which the shooter uses to ask whether the hopper is running whenever it wants to know."
      >
        <path d="M6 10H324V90H278V78H248V90H170V78H140V90H68V78H38V90H6Z" transform="translate(0 2)" fill="#34373d" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        <Text x={165} y={34} text="Shooter" middle bold color="#fff" />
        <circle cx="250" cy="55" r="7" fill={running ? GREEN : '#26282c'} stroke={running ? '#9be3c0' : DIM} strokeWidth="2" />
        <Text x={238} y={59.5} text="running?" end />
        {plug(6, 'Flywheel')}
        {plug(108, 'Hood')}
        <path d="M263 80V186" stroke={running ? GREEN : INK} strokeWidth="4" strokeDasharray={running ? undefined : '6 5'} />
        <circle cx="263" cy="84" r="6" fill={INK} />
        <Text x={273} y={122} text="asks" />
        <Text x={273} y={137} text="every" />
        <Text x={273} y={152} text="loop" />
        <rect x="150" y="188" width="174" height="54" rx="7" fill="#26282c" stroke={running ? GREEN : DIM} strokeWidth="2" />
        <Text x={237} y={209} text="RobotState" middle bold />
        <Text x={237} y={228} text={`hopper running: ${running ? 'yes' : 'no'}`} middle color={running ? '#fff' : INK} />
      </svg>
      <button type="button" aria-pressed={running} onClick={() => setRunning(!running)}>
        {running ? 'Stop the roller floor' : 'Run the roller floor'}
      </button>
      <p className={s.say} aria-live="polite">
        {running ? 'The answer changed, and the shooter found out by asking again.' : 'The plugs change with where the code runs. The wire doesn’t.'}
      </p>
    </Frame>
  );
}
