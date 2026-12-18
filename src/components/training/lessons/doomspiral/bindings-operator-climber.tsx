import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { calm, Frame, Say, useFrames } from '../Frame';
import { toward } from '../horse/intake';
import s from '../lessons.module.css';
import { Panel } from '../rebuilt_2026/panel';
import { Arm, Side } from './climber';

const KEYS = {
  D8: { on: 'home', does: 'go to the default position' },
  D9: { on: 'L1', does: 'go to the L1 position' },
  E8: { on: '↺', does: 'turn slowly, while held' },
  E9: { on: '↻', does: 'turn slowly, while held' },
  H8: { on: 'zero', does: 'call this angle zero' },
};
const L1 = 115;
/** Positions are measured from zero. If zero is wrong, move the arm by hand, then say where zero is. */
export function FindHomeAgain(): JSX.Element {
  const [real, setReal] = useState(32);
  const [zero, setZero] = useState(32); // the real angle the code calls 0
  const [goal, setGoal] = useState<number>();
  const [held, setHeld] = useState('');
  const [last, setLast] = useState('');
  const step = (now: number, dt: number) => (held === 'E8' ? Math.min(150, now + 40 * dt) : held === 'E9' ? Math.max(0, now - 40 * dt) : goal === undefined ? now : toward(now, goal + zero, 100 * dt));
  const box = useFrames((dt) => setReal(step(real, dt)));
  const says = Math.round(real - zero);
  const good = zero < 3;
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 160" className={s.art} role="img" aria-label="DoomSpiral from the side with its climber arm. The code's angle and the real angle are different until the arm is folded by hand and its zero is reset.">
        <path d="M10 150H320" stroke={DIM} strokeWidth="2" />
        <Side x={110} y={150} />
        <Text x={112} y={54} text="L1" end />
        <Arm x={138} y={102} angle={real} goal={L1} color={good ? GREEN : ORANGE} long={45} />
        <Text x={326} y={50} text={`code says ${says}°`.replace('-', '−')} end color="#86b6ef" bold />
        <Text x={326} y={68} text={`really ${Math.round(real)}°`} end color={good ? '#9be3c0' : '#ffb59a'} />
      </svg>
      <Panel
        keys={KEYS}
        held={held ? [held] : []}
        press={(key, down) => {
          setHeld(down ? key : '');
          if (!down) return;
          setLast(key);
          if (key === 'H8') setZero(real);
          const to = key === 'D8' ? 0 : key === 'D9' ? L1 : undefined;
          setGoal(to);
          if (calm()) setReal(to !== undefined ? to + zero : key === 'E8' ? Math.min(150, real + 8) : key === 'E9' ? Math.max(0, real - 8) : real);
        }}
      />
      <Say>
        {!last
          ? 'The arm got bumped before the robot turned on, so the code’s zero is wrong. Press D9.'
          : good
            ? last === 'H8'
              ? 'Now the code and the arm agree. Try D9 again.'
              : 'Every position is right again, because they’re all measured from zero.'
            : last === 'H8'
              ? 'You told it this is zero, but the arm isn’t folded yet. Fold it first.'
              : last[0] === 'D'
                ? 'It went to the right number, measured from the wrong zero. Hold E9 until it’s folded, then press H8.'
                : 'Keep going until the arm is all the way down, then press H8.'}
      </Say>
    </Frame>
  );
}
