import { useState, type JSX } from 'react';
import { Arrow, BLUE, FUEL, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame } from '../Frame';
import s from '../lessons.module.css';

/** One thing RobotState needs: what it is, who knows it, and what goes wrong when nobody brings it. */
export type Item = { what: string; who: string; without: string };

const LEFT = { textAlign: 'left' } as const;

/** RobotState can't ask the subsystems for anything. The container carries every value over, every loop. */
export function Messenger({ items }: { items: Item[] }): JSX.Element {
  const [left, setLeft] = useState<number[]>([]); // the ones left behind, newest last
  const who = [...new Set(items.map((x) => x.who))];
  const missing = left.at(-1);
  const middle = Math.max(56, 22 + who.length * 20);
  const top = (i: number) => middle - 15 + (i - (who.length - 1) / 2) * 40;
  const height = 2 * middle - 14;
  return (
    <Frame>
      <svg viewBox={`0 0 330 ${height}`} className={s.art} role="img" aria-label="Boxes for the parts that know things, the container in the middle, and RobotState. Arrows go from each part to the container, and from the container to RobotState. There is no arrow between the parts and RobotState.">
        <Text x={48} y={14} text="They know" middle />
        <Text x={168} y={14} text="carries it over" middle />
        <Text x={284} y={14} text="needs it" middle />
        {who.map((w, i) => {
          const lost = items.some((x, j) => x.who === w && left.includes(j));
          return (
            <g key={w}>
              <rect x="4" y={top(i)} width="88" height="30" rx="6" fill="#26282c" stroke={lost ? ORANGE : INK} strokeWidth="2" />
              <Text x={48} y={top(i) + 19} text={w} middle color="#fff" />
              <Arrow from={[95, top(i) + 15]} to={[122, middle + (i - (who.length - 1) / 2) * 8]} color={lost ? ORANGE : GREEN} dashed={lost} />
            </g>
          );
        })}
        <rect x="126" y={middle - 24} width="84" height="48" rx="8" fill="#1c3f6b" stroke={BLUE} strokeWidth="2.5" />
        <Text x={168} y={middle - 3} text="Container" middle bold color="#fff" />
        <Text x={168} y={middle + 13} text="every loop" middle />
        <Arrow from={[213, middle]} to={[238, middle]} color={left.length ? ORANGE : GREEN} width={3.5} />
        <rect x="242" y={middle - 30} width="84" height="60" rx="8" fill="#26282c" stroke={left.length ? ORANGE : FUEL} strokeWidth="2.5" />
        <Text x={284} y={middle - 4} text="RobotState" middle bold color="#fff" />
        <Text x={284} y={middle + 14} text={left.length ? `${left.length} missing` : 'has it all'} middle color={left.length ? ORANGE : '#9be3c0'} bold />
      </svg>
      <table className={s.table}>
        <thead>
          <tr>
            <th style={LEFT}>Hand it over</th>
            <th style={LEFT}>From</th>
          </tr>
        </thead>
        <tbody>
          {items.map((x, i) => (
            <tr key={x.what} data-on={missing === i || undefined}>
              <td style={LEFT}>
                <Check label={x.what} on={!left.includes(i)} set={(on) => setLeft(on ? left.filter((j) => j !== i) : [...left, i])} />
              </td>
              <td style={LEFT}>{x.who}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={s.say} aria-live="polite">
        {missing === undefined ? 'Leave one behind to see what goes wrong.' : items[missing].without}
      </p>
    </Frame>
  );
}
