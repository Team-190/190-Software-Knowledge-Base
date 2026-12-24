import { useState, type JSX } from 'react';
import { BLUE, DIM, INK, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type Zone = 'lesson' | 'files' | 'code' | 'terminal' | 'tools';
const ZONES: [Zone, string][] = [
  ['lesson', 'Lesson'],
  ['files', 'Files'],
  ['code', 'Code'],
  ['terminal', 'Terminal'],
  ['tools', 'Tools'],
];
/** Where each part is, in a 330 × 200 drawing of the IDE. */
const BOX: Record<Zone, [number, number, number, number]> = {
  lesson: [6, 30, 96, 164],
  files: [108, 30, 54, 164],
  code: [164, 30, 160, 106],
  terminal: [164, 138, 160, 56],
  tools: [6, 6, 318, 20],
};
const SAYS: Record<Zone, string> = {
  lesson: 'The lesson you’re reading. It stays here while you work, so you can read and type side by side.',
  files: 'Every file in your project. Click one to open it. Your TODOs are in these files.',
  code: 'Where you type. Red squiggles mean Java can’t understand a line yet: hover over one to see why.',
  terminal: 'Where your program runs when you press F5. What it prints shows up here, and you type to it here.',
  tools: 'The bar along the top: the views, the Tools menu (with this tour in it) and the API docs.',
};

/** The IDE's parts, one at a time. */
export function IdeMap(): JSX.Element {
  const [zone, setZone] = useState<Zone>('code');
  return (
    <Frame>
      <Choice<Zone> label="Part of the IDE" options={ZONES} value={zone} set={setZone} />
      <svg viewBox="0 0 330 200" className={s.art} role="img" aria-label="A sketch of the IDE: a bar along the top, the lesson on the left, the list of files next to it, the code in the middle, and the terminal under the code. The part you choose is lit up, and the sentence below says what it's for.">
        {ZONES.map(([z, name]) => {
          const [x, y, w, h] = BOX[z];
          const on = z === zone;
          return (
            <g key={z}>
              <rect x={x} y={y} width={w} height={h} rx="4" fill={on ? '#1d3552' : '#26282c'} stroke={on ? BLUE : DIM} strokeWidth={on ? 2.5 : 1} />
              <Text x={x + w / 2} y={y + (h > 30 ? 18 : 14)} text={name} middle bold={on} color={on ? INK : DIM} />
            </g>
          );
        })}
        {[60, 76, 92, 108].map((y) => (
          <path key={y} d={`M16 ${y}h${y % 32 ? 70 : 52}`} stroke={DIM} strokeWidth="3" strokeLinecap="round" opacity="0.5" />
        ))}
        {[64, 78, 92, 106, 120].map((y, i) => (
          <path key={y} d={`M${176 + (i % 2) * 12} ${y}h${60 + ((i * 37) % 60)}`} stroke={i === 2 ? '#e05555' : DIM} strokeWidth="3" strokeLinecap="round" opacity="0.6" strokeDasharray={i === 2 ? '3 2' : undefined} />
        ))}
        <Text x={172} y={178} text="> 2 + 3" color={DIM} />
      </svg>
      <Say>{SAYS[zone]}</Say>
    </Frame>
  );
}
