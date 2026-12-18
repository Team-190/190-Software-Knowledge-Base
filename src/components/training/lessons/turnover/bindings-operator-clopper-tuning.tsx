import { useState, type JSX } from 'react';
import { BLUE, DIM, INK, Text } from '../../figure/art';
import { Frame, Say } from '../Frame';
import s from '../lessons.module.css';
import { Panel } from '../rebuilt_2026/panel';

const KEYS = {
  B6: { on: '+', does: 'floor faster' },
  B7: { on: '−', does: 'floor slower' },
  C6: { on: '+', does: 'tunnel faster' },
  C7: { on: '−', does: 'tunnel slower' },
  D6: { on: '+', does: 'side rollers faster' },
  D7: { on: '−', does: 'side rollers slower' },
  F3: { on: 'feed', does: 'feed, while held' },
};
const ROWS = [
  { name: 'Floor', base: 7 },
  { name: 'Tunnel', base: 9 },
  { name: 'Side rollers', base: 5 },
];

/** A nudge is saved, even when nothing is turning. You see it the next time that roller runs. */
export function NudgeForLater(): JSX.Element {
  const [by, setBy] = useState([0, 0, 0]);
  const [held, setHeld] = useState('');
  const feeding = held === 'F3';
  const nudged = by.some(Boolean);
  return (
    <Frame>
      <svg viewBox="0 0 330 124" className={s.art} role="img" aria-label="Three bars, one for each set of rollers: the voltage each one will use, and whether it's turning now.">
        {ROWS.map(({ name, base }, i) => {
          const y = 8 + i * 38;
          const now = base + by[i] * 0.5;
          const on = feeding && i < 2;
          const w = (v: number) => (v / 13) * 212;
          return (
            <g key={name}>
              <Text x={4} y={y + 16} text={name} bold color="#fff" />
              <rect x="88" y={y} width={w(now)} height="22" rx="4" fill={on ? BLUE : '#34373d'} stroke={on ? '#fff' : DIM} strokeWidth="1.5" />
              <path d={`M${88 + w(base)} ${y - 4}V${y + 26}`} stroke={INK} strokeWidth="2" strokeDasharray="3 3" />
              <Text x={96} y={y + 16} text={`${now.toFixed(1)} V${on ? '' : ', stopped'}`} color="#fff" />
            </g>
          );
        })}
        <Text x={326} y={122} text="dashed: where it started" end color={DIM} />
      </svg>
      <Panel
        keys={KEYS}
        held={held ? [held] : []}
        press={(key, down) => {
          setHeld(down ? key : '');
          const row = 'BCD'.indexOf(key[0]);
          if (down && row >= 0) setBy(by.map((v, i) => (i === row ? Math.max(-5, Math.min(5, v + (key[1] === '6' ? 1 : -1))) : v)));
        }}
      />
      <Say>{feeding ? (nudged ? 'Now it’s turning, with your change in it.' : 'The floor and tunnel run at the voltages in the constants.') : held ? 'One press is one step, however long you hold it.' : nudged ? 'Nothing is turning, but the change is saved. Hold F3 to feed.' : 'Press B6 a few times. Then hold F3.'}</Say>
    </Frame>
  );
}
