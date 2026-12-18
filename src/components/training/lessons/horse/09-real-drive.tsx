import { useState, type JSX } from 'react';
import { BLUE, DIM, INK, ORANGE, RobotTop, Text } from '../../figure/art';
import { Choice, Frame } from '../Frame';
import s from '../lessons.module.css';

/** How old the camera's picture is when the code gets it. Made up, but about right. */
const LATE = 0.05;
/** The newest gyro reading by then. */
const NEWEST = 0.04;
type Stamp = 'without' | 'with';

/** Why the gyro reports when it measured: a picture is old news by the time it arrives, and the robot has turned since. */
export function WhenWasThat(): JSX.Element {
  const [stamp, setStamp] = useState<Stamp>('without');
  const [rate, setRate] = useState(360);
  const then = 30;
  const turned = rate * NEWEST;
  const used = stamp === 'with' ? then : then + turned;
  const x = (t: number) => 60 + t * 2100; // seconds along the timeline
  return (
    <Frame>
      <Choice<Stamp> label="Gyro readings" options={[['without', 'No times'], ['with', 'Each has a time']]} value={stamp} set={setStamp} />
      <svg viewBox="0 0 330 222" className={s.art} role="img" aria-label="A timeline. The camera takes a picture, and it reaches the code 50 milliseconds later. Meanwhile the robot keeps turning, so the newest gyro reading doesn't match the picture. With a time on every reading, the code can pick the one from when the picture was taken.">
        <path d={`M20 92H310`} stroke={DIM} strokeWidth="2" />
        {Array.from({ length: 6 }, (_, i) => {
          const t = i * 0.02;
          const heading = then + rate * t;
          const chosen = stamp === 'with' ? i === 0 : Math.abs(t - NEWEST) < 1e-6;
          return (
            t <= LATE && (
              <g key={i}>
                <circle cx={x(t)} cy="92" r={chosen ? 7 : 4} fill={chosen ? ORANGE : INK} />
                <Text x={x(t)} y={114} text={`${Math.round(heading)}°`} middle bold={chosen} color={chosen ? ORANGE : INK} />
                {stamp === 'with' && <Text x={x(t)} y={130} text={`${(5 + t).toFixed(2)} s`} middle />}
              </g>
            )
          );
        })}
        <path d={`M${x(0)} 84V56`} stroke={BLUE} strokeWidth="2" />
        <Text x={x(0)} y={34} text="picture" middle bold color={BLUE} />
        <Text x={x(0)} y={48} text="taken" middle bold color={BLUE} />
        <path d={`M${x(0) + 28} 40H${x(LATE) - 34}`} stroke={DIM} strokeWidth="2" strokeDasharray="4 4" />
        <path d={`M${x(LATE)} 84V56`} stroke={BLUE} strokeWidth="2" />
        <Text x={x(LATE)} y={34} text="reaches" middle bold color={BLUE} />
        <Text x={x(LATE)} y={48} text="the code" middle bold color={BLUE} />
        <Text x={326} y={96} text="gyro" end />
        <RobotTop x={56} y={184} heading={then} size={19} />
        {Math.abs(used - then) > 0.5 && <RobotTop x={56} y={184} heading={used} size={19} ghost />}
        <Text x={100} y={180} text="Really faced 30° in the picture." color={BLUE} bold />
        <Text x={100} y={198} text={`The code thinks ${Math.round(used)}°.`} color={ORANGE} bold />
      </svg>
      <label className={s.slide}>
        <span>Turning</span>
        <input type="range" min={0} max={540} step={45} value={rate} aria-label="How fast the robot turns" aria-valuetext={`${rate} degrees per second`} onChange={(e) => setRate(Number(e.target.value))} />
        <span className={s.reading}>{rate}°/s</span>
      </label>
      <p className={s.say} aria-live="polite">
        {stamp === 'with' ? 'The code looks for the reading with the same time as the picture.' : rate ? 'The code can only use the newest reading, but the robot has turned since the picture.' : 'Standing still, it doesn’t matter.'}
      </p>
    </Frame>
  );
}
