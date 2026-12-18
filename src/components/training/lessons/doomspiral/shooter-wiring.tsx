import { useState, type JSX } from 'react';
import { DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type Plug = 'real' | 'sim';
/** The same shooter, two places to run it, two kinds of plugs. The wrong kind builds fine, and does nothing. */
export function WhereItRuns(): JSX.Element {
  const [where, setWhere] = useState<Plug>('sim');
  const [plug, setPlug] = useState<Plug>('real');
  const ok = where === plug;
  return (
    <Frame>
      <Choice<Plug> label="Where the code runs" options={[['sim', 'In the simulator'], ['real', 'On the robot']]} value={where} set={setWhere} />
      <svg viewBox="0 0 330 132" className={s.art} role="img" aria-label="The shooter with two plugs, one for the flywheel and one for the hood. Real plugs talk to motors. Simulated plugs talk to a physics model. They only work where they belong.">
        <rect x="6" y="20" width="92" height="96" rx="8" fill="#26282c" stroke={INK} strokeWidth="2" />
        <Text x={52} y={72} text="shooter" middle bold color="#fff" />
        {['flywheel', 'hood'].map((name, i) => (
          <g key={name} transform={`translate(0 ${24 + i * 50})`}>
            <path d="M98 20H124" stroke={ok ? GREEN : ORANGE} strokeWidth="4" />
            <rect x="124" y="2" width="90" height="38" rx="6" fill="#34373d" stroke={ok ? GREEN : ORANGE} strokeWidth="2.5" />
            <Text x={169} y={18} text={name} middle />
            <Text x={169} y={33} text={plug === 'real' ? 'TalonFX' : 'TalonFXSim'} middle bold color="#fff" />
            <path d="M214 20H242" stroke={ok ? GREEN : DIM} strokeWidth="3" strokeDasharray={ok ? undefined : '3 5'} />
          </g>
        ))}
        <rect x="242" y="26" width="84" height="88" rx="8" fill="#26282c" stroke={ok ? GREEN : DIM} strokeWidth="2" />
        <Text x={284} y={66} text={where === 'real' ? 'motors' : 'physics'} middle bold color="#fff" />
        <Text x={284} y={84} text={where === 'real' ? 'on the robot' : 'model'} middle />
      </svg>
      <Choice<Plug> label="Which plugs" options={[['real', 'TalonFX'], ['sim', 'TalonFXSim']]} value={plug} set={setPlug} />
      <Say>{ok ? 'They find what they’re looking for.' : where === 'sim' ? 'These look for real motors. There aren’t any here, so nothing in the simulator moves.' : 'These turn pretend motors. The real shooter never moves!'}</Say>
    </Frame>
  );
}
