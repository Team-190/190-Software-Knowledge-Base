import { useState, type JSX } from 'react';
import { GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';
import { Swing } from './arm';

type Holding = 'nothing' | 'coral' | 'algae';
const SLOT: Record<Holding, number> = { nothing: 0, coral: 1, algae: 2 };
const SAG: Record<Holding, number> = { nothing: 0, coral: 6, algae: 22 }; // degrees, with empty-arm gains. Made up.

/** Three sets of gains for three loads. A method that picks the right one does nothing until something calls it. */
export function NobodyCalls(): JSX.Element {
  const [holding, setHolding] = useState<Holding>('algae');
  const [called, setCalled] = useState(false);
  const slot = called ? SLOT[holding] : 0;
  const sag = slot === SLOT[holding] ? 0 : SAG[holding];
  return (
    <Frame>
      <Choice<Holding> label="Holding" options={[['nothing', 'Nothing'], ['coral', 'Coral'], ['algae', 'Algae']]} value={holding} set={setHolding} />
      <svg viewBox="0 0 330 160" className={s.art} role="img" aria-label="Poot's arm held level with something in it. With the slot that matches the load it stays level; with the empty-arm gains a heavy load sags.">
        <Swing x={130} y={96} angle={90 + sag} ghost={90} color={sag ? ORANGE : GREEN} long={90} />
        {holding !== 'nothing' && <circle cx={130 + 90 * Math.cos((sag * Math.PI) / 180)} cy={96 + 90 * Math.sin((sag * Math.PI) / 180)} r={holding === 'algae' ? 16 : 7} fill={holding === 'algae' ? '#2fa8a0' : '#f2f2f2'} />}
        <Text x={324} y={22} text={`slot ${slot}`} end bold color="#fff" />
        <Text x={324} y={40} text={`made for: ${['nothing', 'coral', 'algae'][slot]}`} end color={INK} />
      </svg>
      <Check label="setSlot() is called every loop" on={called} set={setCalled} />
      <Say>{!called && holding !== 'nothing' ? 'The method is right, but nothing calls it, so the arm always has its empty gains. With a heavy load it sags.' : called ? 'Each load gets its own gains, and the arm holds level.' : 'With nothing in it, the empty-arm gains are right anyway.'}</Say>
    </Frame>
  );
}
