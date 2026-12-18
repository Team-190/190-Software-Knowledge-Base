import type { JSX } from 'react';
import s from '../lessons.module.css';
import { Hold } from '../horse/pad';

export type Keys = Record<string, { /** A word or a sign that fits on the key. */ on: string; /** What it does. */ does: string }>;

/** The operator's X-keys panel: 8 rows of 10 keys. Only the keys this lesson uses can be pressed. */
export function Panel({ keys, held, press }: { keys: Keys; held: string[]; press: (key: string, down: boolean) => void }): JSX.Element {
  return (
    <div className={s.panel} role="group" aria-label="The operator's X-keys panel">
      <i />
      {Array.from({ length: 10 }, (_, i) => (
        <i key={i}>{i + 1}</i>
      ))}
      {[...'ABCDEFGH'].map((row) => [
        <i key={row}>{row}</i>,
        ...Array.from({ length: 10 }, (_, i) => {
          const name = `${row}${i + 1}`;
          const key = keys[name];
          return key ? (
            <Hold key={name} style={key.on.length > 3 ? { fontSize: '0.52rem' } : undefined} on={held.includes(name)} set={(down) => press(name, down)} label={`${name}: ${key.does}`}>
              {key.on}
            </Hold>
          ) : (
            <span key={name} />
          );
        }),
      ])}
    </div>
  );
}
