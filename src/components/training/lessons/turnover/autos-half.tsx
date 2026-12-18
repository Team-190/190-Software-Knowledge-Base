import { useState, type JSX } from 'react';
import { BLUE, GREEN, ORANGE, px, py, RobotTop, Text, FieldBack } from '../../figure/art';
import { FIELD, type Point } from '../../model/field';
import { Check } from '../../simulator/Bench';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';
import { flip } from '../rebuilt_2026/field';
import { TURNOVER } from '../rebuilt_2026/routes';

export { PathTuner } from '../horse/51-auto-backup-shoot';

const PATH = TURNOVER.LEFT_HALF_SWEEP.points;
const draw = (points: Point[]) => points.map((p, i) => `${i ? 'L' : 'M'}${px(p.x).toFixed(1)} ${py(p.y).toFixed(1)}`).join('');
/** Paths are drawn for blue. PathPlanner turns them around for red by itself, but the starting pose is up to you. */
export function StartOnRed(): JSX.Element {
  const [side, setSide] = useState<'blue' | 'red'>('blue');
  const [flips, setFlips] = useState(false);
  const red = side === 'red';
  const start = PATH[0];
  const real = red ? flip(start) : start;
  const told = red && flips ? flip(start) : start;
  const good = !red || flips;
  const way = (right: boolean) => (right ? 0 : 180);
  const high = py(FIELD.y - 7.47);
  return (
    <Frame>
      <Choice<'blue' | 'red'> label="Alliance" options={[['blue', 'Blue alliance'], ['red', 'Red alliance']]} value={side} set={setSide} />
      <div className={s.full} role="img" aria-label="The whole field with the Left Half path. On red, the robot really starts at the opposite corner. If the starting pose isn't flipped, the code thinks it's still on the blue side." style={{ maxWidth: 460 }}>
        <FieldBack>
          <path d={draw(red ? PATH.map(flip) : PATH)} fill="none" stroke={red ? '#e5534b' : BLUE} strokeWidth="2.5" />
          {!good && <path d={`M${px(real.x)} ${py(real.y)}L${px(told.x)} ${py(told.y)}`} stroke={ORANGE} strokeDasharray="4 5" />}
          <RobotTop x={px(real.x)} y={py(real.y)} heading={way(red)} size={9} />
          <RobotTop x={px(told.x)} y={py(told.y)} heading={way(red && flips)} size={9} ghost />
          <Text x={px(told.x) + (good && red ? 0 : 16)} y={good && red ? high - 24 : py(told.y) + 22} text={good ? 'the code agrees' : 'the code thinks it’s here'} middle={good && red} color={good ? '#9be3c0' : ORANGE} />
          {!good && <Text x={px(real.x)} y={py(real.y) - 18} text="really here" middle color="#86b6ef" />}
          <circle cx={px(real.x)} cy={py(real.y)} r="2.5" fill={good ? GREEN : '#fff'} />
        </FieldBack>
      </div>
      <Check label="Flip the starting pose for red" on={flips} set={setFlips} />
      <Say>{!red ? (flips ? 'On blue, flipping does nothing, so it’s safe to leave on.' : 'On blue it works either way. Now try red.') : good ? 'Both alliances work, with one line of code.' : 'The path starts across the field from where the code thinks it is. The robot will race to “get back” to it.'}</Say>
    </Frame>
  );
}
