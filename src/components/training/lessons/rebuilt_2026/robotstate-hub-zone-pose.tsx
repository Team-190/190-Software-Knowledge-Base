import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, RobotTop, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type Who = 'unknown' | 'blue' | 'red';
const HUB = [250, 92];
const REAL = [92, 118];
/** Three guesses of where the robot is. The one made for this hub only looks at this hub's tags, so it fits best here. */
const GUESS: Record<Who, { x: number; y: number; name: string }> = {
  unknown: { x: 76, y: 92, name: 'global' },
  blue: { x: 94, y: 115, name: 'blue hub zone' },
  red: { x: 124, y: 146, name: 'red hub zone' },
};

export function ThreeGuesses(): JSX.Element {
  const [who, setWho] = useState<Who>('unknown');
  const g = GUESS[who];
  // The robot aims from where it thinks it is, so its shot is off by the same amount.
  const end = [HUB[0] + (REAL[0] - g.x), HUB[1] + (REAL[1] - g.y)];
  const good = who === 'blue';
  return (
    <Frame>
      <Choice<Who> label="Which alliance the robot thinks it's on" options={[['unknown', 'Not known yet'], ['blue', 'Blue'], ['red', 'Red']]} value={who} set={setWho} />
      <svg viewBox="0 0 330 204" className={s.art} role="img" aria-label="The real robot near the blue hub, with three outlines around it: the guesses from the global estimate and from the two hub zones. The blue hub zone's guess is the closest. The shot misses by as much as the guess is off.">
        <rect x={HUB[0] - 22} y={HUB[1] - 22} width="44" height="44" rx="4" fill="#1d3552" stroke={BLUE} strokeWidth="2.5" />
        {[[-14, -34], [14, -34], [-34, -10], [-34, 12]].map(([dx, dy]) => (
          <rect key={`${dx}${dy}`} x={HUB[0] + dx - 5} y={HUB[1] + dy - 5} width="10" height="10" fill="#fff" stroke="#111" strokeWidth="3" />
        ))}
        <RobotTop x={REAL[0]} y={REAL[1]} heading={9} size={24} />
        {(Object.keys(GUESS) as Who[]).map((k) => (
          <rect key={k} x={GUESS[k].x - 25} y={GUESS[k].y - 25} width="50" height="50" rx="4" fill="none" stroke={k === who ? (good ? GREEN : ORANGE) : DIM} strokeWidth={k === who ? 3 : 1.5} strokeDasharray="5 4" />
        ))}
        <path d={`M${REAL.join(' ')}L${end.join(' ')}`} stroke={good ? GREEN : ORANGE} strokeWidth="2.5" strokeDasharray="2 7" strokeLinecap="round" />
        <circle cx={end[0]} cy={end[1]} r="7" fill={good ? GREEN : ORANGE} />
        <Text x={8} y={190} text={`dashed: where the ${g.name} estimate says it is`} color={INK} />
      </svg>
      <Say>{who === 'unknown' ? 'Before it knows the alliance, it can only use the global guess. It works everywhere, but it isn’t the best up close.' : good ? 'This guess is made for our own hub, using the tags around it. It’s the best one for shooting here.' : 'This guess is made for the other side of the field. Here, it’s the worst one.'}</Say>
    </Frame>
  );
}
