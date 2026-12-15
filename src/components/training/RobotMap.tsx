import clsx from 'clsx';
import type { JSX } from 'react';
import styles from './training.module.css';

type Part = 'brain' | 'drive' | 'hopper' | 'intake' | 'shooter' | 'camera' | 'gamepad' | 'path';

/** Which part of the drawing a unit of lessons is about. First match wins. */
const PARTS: [RegExp, Part][] = [
  [/drive/i, 'drive'],
  [/floor|hopper|spindexer/i, 'hopper'],
  [/intake/i, 'intake'],
  [/shooter|hood|turret|aiming/i, 'shooter'],
  [/vision/i, 'camera'],
  [/controls/i, 'gamepad'],
  [/auto/i, 'path'],
  [/skeleton|commands|state/i, 'brain'],
];

/** "You are here": the robot from the side, with the part this lesson works on lit up. */
export default function RobotMap({ unit }: { unit: string }): JSX.Element | null {
  const here = PARTS.find(([re]) => re.test(unit))?.[1];
  if (!here) return null;
  const part = (name: Part) => clsx(styles.part, name === here && styles.here);
  return (
    <figure className={styles.robotMap}>
      <svg viewBox="0 0 220 128" role="img" aria-label={`This lesson is about: ${unit}`}>
        <g className={part('path')}>
          <path d="M10 121 C60 108 90 126 130 118 S190 112 208 119" strokeDasharray="5 4" />
          <path d="M202 113 L209 119 L201 123" />
        </g>
        <g className={part('intake')}>
          <path d="M62 78 L30 62" />
          <circle cx="27" cy="62" r="8" />
          <circle cx="44" cy="80" r="6" />
        </g>
        <g className={part('drive')}>
          <rect x="52" y="86" width="112" height="13" rx="4" />
          <circle cx="72" cy="104" r="8" />
          <circle cx="144" cy="104" r="8" />
        </g>
        <g className={part('hopper')}>
          <path d="M60 48 L66 79 H128 L128 48" />
          <path d="M70 74 H124" strokeDasharray="7 4" />
        </g>
        <g className={part('brain')}>
          <rect x="134" y="66" width="24" height="15" rx="2" />
          <path d="M139 71 h6 M139 76 h10" />
        </g>
        <g className={part('shooter')}>
          <circle cx="140" cy="44" r="12" />
          <path d="M126 30 C136 16 154 20 158 34" />
        </g>
        <g className={part('camera')}>
          <rect x="160" y="48" width="14" height="10" rx="2" />
          <path d="M174 53 L186 45 M174 53 L186 61" />
        </g>
        <g className={part('gamepad')}>
          <path d="M184 80 h22 c7 0 9 18 3 18 c-4 0 -5 -6 -8 -6 h-12 c-3 0 -4 6 -8 6 c-6 0 -4 -18 3 -18 z" />
          <path d="M188 84 v6 M185 87 h6" />
        </g>
      </svg>
      <figcaption>{unit}</figcaption>
    </figure>
  );
}
