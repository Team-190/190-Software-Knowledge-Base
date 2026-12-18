import { useState, type JSX } from 'react';
import { Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, useCalm, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { IntakeSide, OUT, toward } from './intake';
import { Hold, Pad } from './pad';

type Held = 'leftBumper' | 'rightTrigger' | 'B';
const START = { extension: 'STOW', rollers: 'IDLE' };

/** Setting a state happens once, at the press. Letting go does nothing by itself: the release needs its own command. */
export function LettingGo(): JSX.Element {
  const [held, setHeld] = useState<Held>();
  const [release, setRelease] = useState(false);
  const [state, setState] = useState(START);
  const [log, setLog] = useState<string[]>([]);
  const [out, setOut] = useState(0);
  const [spin, setSpin] = useState(0);
  const goal = state.extension === 'STOW' ? 0 : state.extension === 'INTAKE' ? OUT : OUT / 2;
  const on = state.rollers === 'INTAKE';
  const box = useFrames((dt) => {
    if (out !== goal) setOut(toward(out, goal, dt * 0.6));
    if (on) setSpin((spin + dt * 300) % 36000);
  });
  const ran = (name: string, now: Partial<typeof START>) => {
    setState((was) => ({ ...was, ...now }));
    setLog((all) => [...all, name].slice(-3));
  };
  const hold = (key: Held) => (down: boolean) => {
    setHeld(down ? key : undefined);
    if (down) {
      if (key === 'leftBumper') ran('driver-leftBumper-true', { extension: 'INTAKE', rollers: 'INTAKE' });
      if (key === 'rightTrigger') ran('driver-rightTrigger-true', { extension: 'MANUAL_EXTEND' });
      if (key === 'B') ran('driver-B-true', { extension: 'STOW', rollers: 'IDLE' });
    } else if (release) {
      if (key === 'leftBumper') ran('driver-leftBumper-false', { rollers: 'IDLE' });
      if (key === 'rightTrigger') ran('driver-rightTrigger-false', { extension: 'INTAKE' });
    }
  };
  const stuck = !held && !release && (on || state.extension === 'MANUAL_EXTEND');
  const say = stuck
    ? `Nobody is touching the controller, but ${on ? 'the rollers are still spinning' : 'the intake still thinks the trigger is in charge'}. Nothing told it to change back.`
    : held
      ? 'The command ran once, the moment you pressed. Now let go.'
      : log.length
        ? release && log.at(-1)!.endsWith('false')
          ? 'Letting go ran its own command. You can see its name in the log.'
          : 'That one only needs a press.'
        : 'Hold a button, then let go.';
  const still = useCalm();
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 296" className={s.art} role="img" aria-label="The driver's controller above the intake, with a log of the commands that ran. Pressing a button runs a command once. Letting go changes nothing unless the release has its own command.">
        <Pad lit={held ? [held] : []} />
        <Text x={4} y={172} text="Log" bold />
        {(log.length ? log : ['nothing yet']).map((name, i, all) => (
          <text key={`${i}${name}`} x="44" y={172 + i * 16} fontSize="12" fontFamily="var(--ifm-font-family-monospace)" fill={i === all.length - 1 ? '#fff' : '#9a9da4'}>
            {name}
          </text>
        ))}
        <g transform="translate(0 212)">
          <IntakeSide out={still ? goal : out} rollers={on ? 'in' : 'off'} spin={spin} />
        </g>
      </svg>
      <div className={s.controls}>
        <Hold on={held === 'leftBumper'} set={hold('leftBumper')}>
          Hold left bumper
        </Hold>
        <Hold on={held === 'rightTrigger'} set={hold('rightTrigger')}>
          Hold right trigger
        </Hold>
        <Hold on={held === 'B'} set={hold('B')}>
          Press B
        </Hold>
      </div>
      <Check
        label="Letting go runs a command too"
        on={release}
        set={(v) => {
          setRelease(v);
          setState(START);
          setLog([]);
        }}
      />
      <p className={s.say} aria-live="polite">
        {say}
      </p>
    </Frame>
  );
}
