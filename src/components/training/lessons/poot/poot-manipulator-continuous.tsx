import { useState, type JSX } from 'react';
import { GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { Swing } from './arm';

const FROM = 170;
const TO = -170;

/** With no hard stops, the arm can take the short way round. The controller only does if it's told the arm is continuous. */
export function ShortWayRound(): JSX.Element {
  const [continuous, setContinuous] = useState(false);
  const [t, setT] = useState(0);
  const turn = continuous ? 20 : TO - FROM; // degrees to travel
  const box = useFrames((dt) => setT((x) => (x > 2.6 ? 0 : x + dt)));
  const k = Math.min(1, t / 1.6);
  const at = FROM + turn * (k * k * (3 - 2 * k));
  return (
    <Frame box={box}>
      <Check label="Continuous" on={continuous} set={setContinuous} />
      <svg viewBox="0 0 330 190" className={s.art} role="img" aria-label="Poot's arm from the front, going from 170 degrees to minus 170. Not continuous, it swings the long way, 340 degrees, through the top. Continuous, it goes 20 degrees the short way, through the bottom.">
        <Swing x={165} y={92} angle={at} ghost={TO} color={continuous ? GREEN : ORANGE} long={70} body={false} />
        <Text x={165} y={14} text="0°" middle color={INK} />
        <Text x={165} y={186} text="±180°" middle color={INK} />
        <Text x={6} y={30} text={`from ${FROM}° to ${TO}°`} bold color="#fff" />
        <Text x={6} y={48} text={`turns ${Math.abs(turn)}°`} bold color={continuous ? GREEN : ORANGE} />
      </svg>
      <Say>{continuous ? 'The controller knows −170° is 20° past 170°, and goes the short way.' : 'The numbers are 340 apart, so the arm swings all the way over the top: slow, and through the elevator.'}</Say>
    </Frame>
  );
}
