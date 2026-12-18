import { useState, type JSX } from 'react';
import { GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Choice, Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

const rad = (d: number) => (d * Math.PI) / 180;
type Arm = 'poot' | 'around';

/** Plain subtraction works while angles never cross ±180°. Poot's intake never does; an arm that goes around would. */
export function NeverCrosses({ only }: { /** Show only the arm that goes around, and let people turn on the wrap. */ only?: boolean }): JSX.Element {
  const [arm, setArm] = useState<Arm>(only ? 'around' : 'poot');
  const [wrapped, setWrapped] = useState(false);
  const [at, setAt] = useState(arm === 'poot' ? 160 : 175);
  const goal = arm === 'poot' ? 171.6 : -178;
  const show = (d: number) => (d > 180 ? d - 360 : d); // what Rotation2d reports
  const diff = wrapped ? Math.abs(((show(at) - goal + 540) % 360) - 180) : Math.abs(show(at) - goal);
  const within = diff < 1.5;
  const really = Math.abs(((at - goal + 540) % 360) - 180) < 1.5;
  const dot = (d: number, r: number) => [165 + r * Math.cos(rad(d)), 100 - r * Math.sin(rad(d))] as const;
  return (
    <Frame>
      {only ? (
        <Check label="Subtract the Rotation2ds" on={wrapped} set={setWrapped} />
      ) : (
      <Choice<Arm>
        label="Which arm"
        options={[['poot', 'Poot’s intake'], ['around', 'An arm that goes around']]}
        value={arm}
        set={(v) => {
          setArm(v);
          setAt(v === 'poot' ? 160 : 175);
        }}
      />
      )}
      <svg viewBox="0 0 330 200" className={s.art} role="img" aria-label="A circle of angles with the arm's goal and where the arm is. Where the angle numbers jump from 180 to minus 180, plain subtraction says two close angles are far apart.">
        <circle cx="165" cy="100" r="70" fill="none" stroke={INK} strokeWidth="1.5" />
        {arm === 'poot' && <path d={`M${dot(40, 70).join(' ')}A70 70 0 0 1 ${dot(172.6, 70).join(' ')}`} fill="none" stroke={GREEN} strokeWidth="6" opacity="0.4" />}
        <path d={`M${dot(180, 60).join(' ')}L${dot(180, 82).join(' ')}`} stroke={ORANGE} strokeWidth="3" />
        <Text x={dot(180, 92)[0] - 4} y={100 + 4} text="±180°" end color={ORANGE} />
        <circle cx={dot(goal, 70)[0]} cy={dot(goal, 70)[1]} r="7" fill="none" stroke="#fff" strokeWidth="2" />
        <path d={`M165 100L${dot(at, 66).join(' ')}`} stroke="#3987e5" strokeWidth="5" strokeLinecap="round" />
        <Text x={324} y={20} text={`goal ${goal}°, arm ${show(at).toFixed(0)}°`} end bold color="#fff" />
        <Text x={324} y={38} text={`difference ${diff.toFixed(1)}°`} end color={within === really ? INK : ORANGE} />
        {arm === 'poot' && <Text x={324} y={190} text="green: where it can go" end color={GREEN} />}
      </svg>
      <Slide name="Arm" min={arm === 'poot' ? 40 : 150} max={arm === 'poot' ? 172 : 210} value={at} set={setAt} says={`${show(at).toFixed(0)}°`} />
      <Say>{wrapped ? 'Rotation2d’s minus wraps the answer into ±180°, so close angles come out close.' : really && !within ? 'Right on the goal, but plain subtraction says it’s 350° away, because the numbers jump at ±180°.' : arm === 'poot' ? 'Poot’s intake stays on the green side, so subtracting is safe. Within 1.5° counts as there.' : within ? 'Close, and the numbers agree.' : 'Move the arm across the line.'}</Say>
    </Frame>
  );
}
