import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { calm, Frame, Say, useFrames } from '../Frame';
import { toward } from '../horse/intake';
import { Hold } from '../horse/pad';
import s from '../lessons.module.css';
import { Arm, Side } from './climber';

const UP = 115;
const DONE = 20;
/** Deploying is safe, so one press does it all. Climbing isn't, so it only goes while you hold. */
export function PressOrHold(): JSX.Element {
  const [arm, setArm] = useState(0);
  const [job, setJob] = useState<'deploy' | 'climb' | ''>('');
  const [up, setUp] = useState(false); // whether the hook is out, so it can climb
  const [stopped, setStopped] = useState(false);
  const goal = job === 'deploy' ? UP : job === 'climb' ? DONE : arm;
  const go = (to: number) => {
    setArm(to);
    if (to === UP) setUp(true);
    if (to === goal && job === 'deploy') setJob('');
  };
  const box = useFrames((dt) => job && arm !== goal && go(toward(arm, goal, dt * (job === 'deploy' ? 110 : 45))));
  // The hook stays on the rung, so the robot is what moves.
  const turn = (Math.min(arm, UP) * Math.PI) / 180;
  const [over, lift] = up ? [150.6 - (170 + 46 * Math.cos(turn)), Math.max(0, 41.7 - 46 * Math.sin(turn))] : [0, 0];
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 170" className={s.art} role="img" aria-label="DoomSpiral from the side, next to the tower's rung. One press of X turns the arm onto the rung. Holding Y pulls the robot up, and letting go stops it wherever it is.">
        <path d="M10 160H320" stroke={DIM} strokeWidth="2" />
        <path d="M24 160V70H151" stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" />
        <Text x={24} y={60} text="rung" />
        <g transform={`translate(${over.toFixed(1)} ${(-lift).toFixed(1)})`}>
          <Side x={142} y={160} />
          <Arm x={170} y={112} angle={arm} color={arm === DONE && up ? GREEN : job ? BLUE : ORANGE} long={46} />
        </g>
        <Text x={326} y={34} text={up ? (arm === DONE ? 'climbed' : job === 'climb' ? 'pulling up' : 'hooked on') : job ? 'deploying' : 'folded'} end bold color="#fff" />
      </svg>
      <div className={s.controls}>
        <button type="button" disabled={up || !!job} onClick={() => (calm() ? (setArm(UP), setUp(true)) : setJob('deploy'))}>
          Press X
        </button>
        <Hold
          on={job === 'climb'}
          set={(v) => {
            if (!up) return;
            setJob(v ? 'climb' : '');
            setStopped(!v);
            if (v && calm()) setArm(toward(arm, DONE, 35));
          }}
        >
          Hold Y
        </Hold>
        <button
          type="button"
          onClick={() => {
            setArm(0);
            setUp(false);
            setJob('');
            setStopped(false);
          }}
        >
          Start over
        </button>
      </div>
      <Say>{!up ? (job ? 'You let go already, and it keeps going. onTrue runs the whole command.' : 'Press X once to deploy the hook.') : arm === DONE ? 'All the way up.' : job === 'climb' ? 'It climbs while you hold. Let go early.' : stopped ? 'Letting go stopped it right there, in case something looked wrong. Hold again to go on.' : 'Now hold Y to climb.'}</Say>
    </Frame>
  );
}
