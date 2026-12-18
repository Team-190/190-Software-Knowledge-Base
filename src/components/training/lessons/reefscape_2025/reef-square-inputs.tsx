import { useState, type JSX } from 'react';
import { BLUE, DIM, Text } from '../../figure/art';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

/** A square whose side is the push. How much of the big square it covers is the speed. */
export function ActualSquare(): JSX.Element {
  const [push, setPush] = useState(5);
  const cells = push * push;
  return (
    <Frame>
      <svg viewBox="0 0 330 214" className={s.art} role="img" aria-label={`A board of 100 small squares. A push of ${push * 10} percent lights a square ${push} wide and ${push} tall: ${cells} of the 100.`}>
        {Array.from({ length: 100 }, (_, i) => {
          const [x, y] = [i % 10, Math.floor(i / 10)];
          const on = x < push && y < push;
          return <rect key={i} x={16 + x * 19} y={176 - y * 19} width="17" height="17" rx="2" fill={on ? BLUE : '#34373d'} />;
        })}
        <path d={`M16 204h${push * 19 - 2}`} stroke={DIM} strokeWidth="4" strokeLinecap="round" />
        <Text x={226} y={70} text="Push" />
        <Text x={226} y={90} text={`${push * 10}%`} bold color="#fff" />
        <Text x={226} y={128} text="Speed" />
        <Text x={226} y={148} text={`${cells}%`} bold color="#fff" />
      </svg>
      <Slide name="Push" min={0} max={10} value={push} set={setPush} says={`${push * 10}%`} />
      <Say>{push === 10 ? 'A full push is still full speed. Nothing is lost.' : push === 0 ? 'No push, no speed.' : push < 5 ? 'Down here, a small move of the stick changes the speed only a little. Good for lining up.' : push === 5 ? 'Half the push, but only a quarter of the speed.' : 'Up here, the speed climbs quickly.'}</Say>
    </Frame>
  );
}
