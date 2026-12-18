import { useState, type JSX } from 'react';
import { GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';
import { deg, rad, Turret } from './turret';

const HUB = [270, 60];
const SPOT = [84, 128];
/** The driver parks at a known spot because the robot is lost. So don't ask the robot where it is. */
export function IgnoreTheGuess(): JSX.Element {
  const [lost, setLost] = useState(60);
  const [use, setUse] = useState<'guess' | 'spot'>('guess');
  const guess = [SPOT[0] + lost * 0.9, SPOT[1] - lost * 0.75];
  const from = use === 'spot' ? SPOT : guess;
  const angle = deg(Math.atan2(from[1] - HUB[1], HUB[0] - from[0]));
  const right = deg(Math.atan2(SPOT[1] - HUB[1], HUB[0] - SPOT[0]));
  const hit = Math.abs(angle - right) < 3;
  return (
    <Frame>
      <Choice<'guess' | 'spot'> label="Where to aim from" options={[['guess', 'Aim from its guess'], ['spot', 'Aim from the shot’s spot']]} value={use} set={setUse} />
      <svg viewBox="0 0 330 190" className={s.art} role="img" aria-label="The robot parked against the tower, at a known spot. A dashed outline shows where it thinks it is. Aiming from that guess misses. Aiming from the known spot hits, however wrong the guess is.">
        <rect x="6" y="94" width="42" height="68" fill="#34373d" stroke={INK} />
        <Text x={27} y={132} text="tower" middle />
        <rect x={HUB[0] - 20} y={HUB[1] - 20} width="40" height="40" rx="5" fill="#3b3420" stroke="#d9a514" strokeWidth="2.5" />
        <path d={`M${SPOT.join(' ')}L${SPOT[0] + 300 * Math.cos(rad(angle))} ${SPOT[1] - 300 * Math.sin(rad(angle))}`} stroke={hit ? GREEN : ORANGE} strokeWidth="2.5" strokeDasharray="3 6" />
        <Turret x={SPOT[0]} y={SPOT[1]} heading={0} angle={angle} good={hit} size={28} />
        {lost > 6 && (
          <g>
            <rect x={guess[0] - 28} y={guess[1] - 28} width="56" height="56" rx="5" fill="none" stroke="#86b6ef" strokeWidth="2" strokeDasharray="5 4" />
            <Text x={guess[0]} y={guess[1] - 35} text="thinks it’s here" middle color="#86b6ef" />
          </g>
        )}
      </svg>
      <Slide name="How lost" min={0} max={90} value={lost} set={setLost} says={`${(lost / 60).toFixed(1)} m`} />
      <Say>{use === 'spot' ? 'It pretends to be exactly at the shot’s spot. The driver made sure that’s true, so it hits.' : hit ? 'The guess is fine here, so either way works. Now make it lost.' : 'The cameras are broken, so the guess is wrong, and the shot misses. That’s why the driver pressed this button!'}</Say>
    </Frame>
  );
}
