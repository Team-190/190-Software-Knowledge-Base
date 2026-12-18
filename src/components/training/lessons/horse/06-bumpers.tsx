import { useState, type JSX } from 'react';
import { BLUE, DIM, INK, ORANGE, Text } from '../../figure/art';
import { FIELD } from '../../model/field';
import { Choice, Frame } from '../Frame';
import s from '../lessons.module.css';

const INCH = 0.0254;
type Read = 'raw' | 'real';

/** The robot on the field, to scale, if its size in inches is taken as meters. */
export function GiantRobot({ name = 'Horse', wide = 34.25, long = 32.25 }: { name?: string; wide?: number; long?: number }): JSX.Element {
  const [read, setRead] = useState<Read>('raw');
  const raw = read === 'raw';
  const k = raw ? 294 / wide : 19.2; // drawing units per meter
  const size = raw ? 1 : INCH;
  const [w, h] = [long * size * k, wide * size * k]; // the nose points right, so its width runs up the page
  const [cx, cy] = [165, 156];
  return (
    <Frame>
      <Choice<Read> label="What the code gets" options={[['raw', `${wide}, as typed`], ['real', 'In meters']]} value={read} set={setRead} />
      <svg viewBox="0 0 330 312" className={s.art} role="img" aria-label={`The field from above with the robot drawn to scale. If ${wide} is taken as meters, the robot is more than four times as wide as the field. Converted to meters, it's small.`}>
        {raw && <rect x={cx - w / 2} y={cy - h / 2} width={w} height={h} rx="10" fill="#6b3a26" stroke={ORANGE} strokeWidth="3" />}
        <rect x={cx - (FIELD.x * k) / 2} y={cy - (FIELD.y * k) / 2} width={FIELD.x * k} height={FIELD.y * k} fill="#26282c" stroke={INK} strokeWidth="2" />
        <path d={`M${cx} ${cy - (FIELD.y * k) / 2}v${FIELD.y * k}`} stroke={DIM} />
        <Text x={cx} y={raw ? cy + 4 : cy - 92} text={raw ? 'the whole field' : `the field, ${FIELD.x} by ${FIELD.y} m`} middle />
        {raw ? <Text x={cx} y={40} text={`“${name}”`} middle bold color="#fff" /> : <rect x={cx - 60 - w / 2} y={cy - h / 2} width={w} height={h} rx="2" fill="#1c4f8f" stroke={BLUE} strokeWidth="2" />}
        {!raw && <Text x={cx - 60} y={cy + 28} text={name} middle bold />}
      </svg>
      <p className={s.say} aria-live="polite">
        {raw ? `The code can’t tell it was inches. It thinks the robot is ${Math.floor(wide)} meters wide, more than four times as wide as the field.` : 'Less than a meter each way.'}
      </p>
    </Frame>
  );
}
