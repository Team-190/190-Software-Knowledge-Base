import { useState, type JSX } from 'react';
import { BLUE, DIM, INK, Text } from '../../figure/art';
import { Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type Card = { post: 'LEFT' | 'RIGHT'; height: string };

/** A record can't be changed. Toggling makes a new one, with the other post and the same height. */
export function NewCard(): JSX.Element {
  const [cards, setCards] = useState<Card[]>([{ post: 'LEFT', height: 'L3' }]);
  const now = cards.at(-1)!;
  const card = (c: Card, i: number, old: boolean) => (
    <g key={i} transform={`translate(${20 + i * 26} ${18 + i * 16})`} opacity={old ? 0.45 : 1}>
      <rect width="150" height="70" rx="7" fill="#26282c" stroke={old ? DIM : BLUE} strokeWidth="2.5" />
      <Text x={12} y={22} text="OperatorInputData" color={INK} />
      <Text x={12} y={42} text={`post: ${c.post}`} bold color="#fff" />
      <Text x={12} y={60} text={`height: ${c.height}`} bold color="#fff" />
    </g>
  );
  const shown = cards.slice(-3);
  return (
    <Frame>
      <svg viewBox="0 0 330 150" className={s.art} role="img" aria-label="Cards holding the selected post and height. Each toggle adds a new card with the other post and the same height; the old ones are left behind, unchanged.">
        {shown.map((c, i) => card(c, i, i < shown.length - 1))}
        <g transform="translate(250 40)">
          <path d="M-36 40H36" stroke={INK} strokeWidth="3" />
          {(['LEFT', 'RIGHT'] as const).map((p, i) => (
            <circle key={p} cx={i ? 20 : -20} cy="26" r="9" fill={now.post === p ? BLUE : '#34373d'} stroke="#fff" strokeWidth="2" />
          ))}
          <Text x={0} y={64} text="reef face" middle />
        </g>
      </svg>
      <div className={s.controls}>
        <button type="button" onClick={() => setCards([...cards, { post: now.post === 'LEFT' ? 'RIGHT' : 'LEFT', height: now.height }])}>
          Press toggle
        </button>
      </div>
      <Say>{cards.length === 1 ? 'The record holds both choices. Press toggle.' : `A new card, with the other post and the height copied over. The old card never changed.`}</Say>
    </Frame>
  );
}
