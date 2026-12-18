import { useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, INK, ORANGE, Text } from '../../figure/art';
import { Frame } from '../Frame';
import s from '../lessons.module.css';

type Last = 'none' | 'edit' | 'copy' | 'restart' | 'lost';

/** A tuned number lives in the running robot, not in your code. A restart throws it away unless you copied it. */
export function TwoCopies(): JSX.Element {
  const [code, setCode] = useState(0);
  const [robot, setRobot] = useState(0);
  const [last, setLast] = useState<Last>('none');
  const show = (v: number) => v.toFixed(1);
  const edit = (by: number) => {
    setRobot((v) => Math.max(0, Math.round((v + by) * 10) / 10));
    setLast('edit');
  };
  const different = code !== robot;
  const say: Record<Last, string> = {
    none: 'Raise the number from the dashboard, as if you were tuning.',
    edit: different ? 'The robot uses the new number right away. Your code still has the old one. Now restart the robot.' : 'Both are the same again.',
    copy: 'Now your code has it too. Restart all you like. (Commit it, so your team has it as well.)',
    restart: 'The robot read the number from your code, and it’s the right one.',
    lost: 'Gone. The robot started over with the number in your code.',
  };
  return (
    <Frame>
      <svg viewBox="0 0 330 168" className={s.art} role="img" aria-label="Two copies of one number: one in your code, and one in the running robot. The dashboard changes only the robot's. Restarting the robot copies the code's number over it.">
        <rect x="4" y="22" width="136" height="76" rx="8" fill="#26282c" stroke={INK} strokeWidth="2" />
        <Text x={72} y={14} text="In your code" middle bold />
        <text x="72" y="68" textAnchor="middle" fontSize="24" fontWeight="800" fill="#fff">
          {show(code)}
        </text>
        <Text x={72} y={88} text="a saved file" middle />
        <rect x="190" y="22" width="136" height="76" rx="8" fill="#1d3552" stroke={BLUE} strokeWidth="2.5" />
        <Text x={258} y={14} text="In the running robot" middle bold />
        <text x="258" y="68" textAnchor="middle" fontSize="24" fontWeight="800" fill={different ? '#f0b27a' : '#fff'}>
          {show(robot)}
        </text>
        <Text x={258} y={88} text="this one is used" middle />
        <Arrow from={[144, 46]} to={[186, 46]} color={last === 'restart' || last === 'lost' ? ORANGE : DIM} width={3} />
        <Arrow from={[186, 76]} to={[144, 76]} color={last === 'copy' ? '#9be3c0' : DIM} width={3} dashed />
        <Arrow from={[258, 130]} to={[258, 102]} color={last === 'edit' ? BLUE : DIM} width={3} />
        <rect x="196" y="132" width="124" height="30" rx="7" fill="#26282c" stroke={INK} strokeWidth="1.5" />
        <Text x={258} y={151} text="dashboard" middle />
        <Text x={4} y={126} text="solid: on every restart" />
        <Text x={4} y={146} text="dashed: only if you copy" />
      </svg>
      <div className={s.controls}>
        <span>Dashboard:</span>
        <button type="button" aria-label="Lower the number" onClick={() => edit(-0.5)}>
          −
        </button>
        <button type="button" aria-label="Raise the number" onClick={() => edit(0.5)}>
          +
        </button>
        <button
          type="button"
          onClick={() => {
            setCode(robot);
            setLast('copy');
          }}
        >
          Copy into the code
        </button>
        <button
          type="button"
          onClick={() => {
            setLast(different ? 'lost' : 'restart');
            setRobot(code);
          }}
        >
          Restart the robot
        </button>
      </div>
      <p className={s.say} aria-live="polite">
        {say[last]}
      </p>
    </Frame>
  );
}
