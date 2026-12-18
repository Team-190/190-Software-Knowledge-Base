import { useState, type JSX } from 'react';
import { DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type How = 'finish' | 'turn';
const CHANGE = 0.5; // when the driver changes their mind, s
const UP = 1.4; // one full move, s

const ease = (k: number) => k * k * (3 - 2 * k);

/** Halfway to L4, the driver asks for STOW. Finishing the edge first takes a long trip up and back. */
export function TurnAround(): JSX.Element {
  const [how, setHow] = useState<How>('finish');
  const height = (t: number) => {
    if (t <= CHANGE || how === 'finish') {
      if (t <= UP) return ease(t / UP);
      return 1 - ease(Math.min(1, (t - UP) / UP));
    }
    const from = ease(CHANGE / UP);
    return from * (1 - ease(Math.min(1, (t - CHANGE) / (UP * from))));
  };
  const end = how === 'finish' ? 2 * UP : CHANGE + UP * ease(CHANGE / UP);
  const X = (t: number) => 30 + t * 100;
  const Y = (h: number) => 150 - h * 120;
  const line = Array.from({ length: 141 }, (_, i) => `${i ? 'L' : 'M'}${X(i * 0.02).toFixed(1)} ${Y(height(i * 0.02)).toFixed(1)}`).join('');
  return (
    <Frame>
      <Choice<How> label="When the goal changes" options={[['finish', 'Finish the edge'], ['turn', 'Turn around']]} value={how} set={setHow} />
      <svg viewBox="0 0 330 180" className={s.art} role="img" aria-label="The elevator's height over time. It starts toward L4; at half a second the goal changes to stow. Finishing the edge goes all the way up and back; turning around comes straight back down.">
        <path d={`M${X(0)} ${Y(0)}H${X(2.9)}M${X(0)} ${Y(0)}V20`} stroke={DIM} />
        <path d={`M${X(0)} ${Y(1)}H${X(2.9)}`} stroke={DIM} strokeDasharray="3 4" />
        <Text x={X(0) - 4} y={Y(1) + 4} text="L4" end color={INK} />
        <Text x={X(0) - 4} y={Y(0) + 4} text="stow" end color={INK} />
        <path d={`M${X(CHANGE)} 20V${Y(0)}`} stroke={ORANGE} strokeDasharray="3 3" />
        <Text x={X(CHANGE) + 4} y={22} text="driver: stow" color={ORANGE} />
        <path d={line} fill="none" stroke={how === 'turn' ? GREEN : ORANGE} strokeWidth="3" />
        <Text x={X(2.9)} y={174} text={`back at stow: ${end.toFixed(2)} s`} end bold color={how === 'turn' ? GREEN : ORANGE} />
      </svg>
      <Say>{how === 'finish' ? 'The edge to L4 keeps going to the top, then the robot comes all the way back down.' : 'Cancel the edge and take the edge back: current and next swap, and the elevator comes straight down.'}</Say>
    </Frame>
  );
}
