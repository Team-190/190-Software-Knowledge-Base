import { useState, type JSX } from 'react';
import { BLUE, DIM, INK, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Choice, Frame, Say, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { Hopper, STOPPED, turn } from './clopper';

/** `if`, `else if`, `else`: only the first one that fits runs. So the order decides what happens in a jam. */
export function JamFirst(): JSX.Element {
  const [jam, setJam] = useState(true);
  const [top, setTop] = useState(true);
  const [bottom, setBottom] = useState(true);
  const [order, setOrder] = useState<'tunnel' | 'jam'>('tunnel');
  const [turned, setTurned] = useState(STOPPED);
  const tests = { tunnel: { name: 'both tunnel rollers run', yes: top && bottom, does: 'forward', side: 11 }, jam: { name: 'there’s a jam', yes: jam, does: 'reverse', side: -12 } };
  const list = [tests[order], tests[order === 'jam' ? 'tunnel' : 'jam']];
  const hit = list.findIndex((x) => x.yes);
  const side = hit < 0 ? 0 : list[hit].side;
  const volts = { floor: 9, top: top ? 11 : 0, bottom: bottom ? 11 : 0, side };
  const box = useFrames((dt) => setTurned((t) => turn(t, volts, dt)));
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 292" className={s.art} role="img" aria-label="Three branches in a row: if, else if, else. The first one that's true decides the wall roller. Under them, the hopper from above with the wall roller turning that way.">
        {[...list.map((x) => ({ ...x, name: `${x.name}?` })), { name: 'anything else', yes: true, does: 'stop' }].map((x, i) => {
          const on = i === (hit < 0 ? 2 : hit);
          const later = i > (hit < 0 ? 2 : hit);
          return (
            <g key={i} opacity={later ? 0.4 : 1}>
              <rect x="4" y={2 + i * 30} width="322" height="25" rx="6" fill={on ? '#1c3f6b' : '#26282c'} stroke={on ? BLUE : DIM} strokeWidth="2" />
              <Text x={14} y={19 + i * 30} text={['if', 'else if', 'else'][i]} bold color={INK} />
              <Text x={66} y={19 + i * 30} text={x.name} color="#fff" />
              <Text x={316} y={19 + i * 30} text={on ? x.does : later ? 'never asked' : 'no'} end bold={on} color={on ? '#fff' : INK} />
            </g>
          );
        })}
        <g transform="translate(0 96)">
          <Hopper id="jf" volts={volts} turned={turned} mark="side" fuel={jam ? [[186, 84], [205, 84]] : []} />
        </g>
      </svg>
      <Choice<'tunnel' | 'jam'> label="Which question comes first" options={[['tunnel', 'Tunnel first'], ['jam', 'Jam first']]} value={order} set={setOrder} />
      <div className={s.controls}>
        <Check label="Jam" on={jam} set={setJam} />
        <Check label="Top runs" on={top} set={setTop} />
        <Check label="Bottom runs" on={bottom} set={setBottom} />
      </div>
      <Say>
        {jam
          ? side < 0
            ? 'It backs the jam out.'
            : side > 0
              ? 'It keeps pushing into the jam! The first question was already true, so the second was never asked.'
              : ''
          : side
            ? 'The tunnel is taking fuel, so the side rollers help it along.'
            : 'The tunnel isn’t taking fuel. Pushing more in would only pack it tighter.'}
      </Say>
    </Frame>
  );
}
