import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { calm, Frame, useFrames } from '../Frame';
import { Hold } from '../horse/pad';
import s from '../lessons.module.css';

const ROWS = ['whileTrue', 'onTrue', 'toggleOnTrue'] as const;
const SHOWN = 8; // seconds on screen
const TIMEOUT = 2;

/** A stretch of time something was on. No `to` means it still is. */
type Bar = { from: number; to?: number };
type Now = { t: number; held: boolean; button: Bar[]; runs: Bar[][] };
const FRESH: Now = { t: 0, held: false, button: [], runs: [[], [], []] };
const going = (bars: Bar[]) => bars.length > 0 && bars.at(-1)!.to === undefined;
const start = (bars: Bar[], t: number): Bar[] => (going(bars) ? bars : [...bars, { from: t }]);
const stop = (bars: Bar[], t: number): Bar[] => (going(bars) ? [...bars.slice(0, -1), { ...bars.at(-1)!, to: t }] : bars);

/** Time goes by. A command with a timeout ends on its own. */
function pass(now: Now, dt: number, timeout: boolean): Now {
  const t = now.t + dt;
  return { ...now, t, runs: now.runs.map((bars) => (timeout && going(bars) && t - bars.at(-1)!.from >= TIMEOUT ? stop(bars, bars.at(-1)!.from + TIMEOUT) : bars)) };
}
/** The three rules, as WPILib's Trigger has them. */
function press(now: Now, held: boolean): Now {
  if (held === now.held) return now;
  const { t, runs: [hold, once, toggle] } = now;
  return held
    ? { ...now, held, button: start(now.button, t), runs: [start(hold, t), start(once, t), going(toggle) ? stop(toggle, t) : start(toggle, t)] }
    : { ...now, held, button: stop(now.button, t), runs: [stop(hold, t), once, toggle] };
}

/** One button wired up three ways. Press it and let go, and watch which command is still running. */
export function OneButtonThreeWays(): JSX.Element {
  const [now, setNow] = useState<Now>(FRESH);
  const [timeout, setLimit] = useState(false);
  const on = now.runs.map(going);
  const busy = now.held || on.some(Boolean);
  const box = useFrames((dt) => busy && setNow((n) => pass(n, dt, timeout)));
  const x = (t: number) => Math.max(100, 326 - ((Math.max(now.t, SHOWN) - t) / SHOWN) * 226);
  const bars = (list: Bar[], y: number, h: number, color: string) =>
    list.filter((b) => (b.to ?? now.t) > now.t - SHOWN).map((b) => <rect key={b.from} x={x(b.from)} y={y} width={Math.max(1.5, x(b.to ?? now.t) - x(b.from))} height={h} rx="3" fill={color} />);
  const hold = (held: boolean) =>
    // Without animation, each press and each let-go lasts a second.
    setNow((n) => (held === n.held ? n : calm() ? pass(press(n, held), 1, timeout) : press(n, held)));
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 190" className={s.art} role="img" aria-label="A timeline of one button, and three commands bound to it. The whileTrue command runs only while the button is held. The onTrue command starts on the press and runs until it finishes. The toggleOnTrue command starts on one press and stops on the next.">
        <Text x={4} y={21} text="Button A" bold />
        <rect x="100" y="6" width="226" height="22" rx="3" fill="#26282c" />
        {bars(now.button, 6, 22, INK)}
        {ROWS.map((name, i) => {
          const y = 46 + i * 48;
          return (
            <g key={name}>
              <text x="4" y={y + 14} fontSize="12" fontWeight="600" fontFamily="var(--ifm-font-family-monospace)" fill="#fff">
                {name}
              </text>
              <Text x={4} y={y + 30} text={on[i] ? 'running' : 'stopped'} bold={on[i]} color={on[i] ? '#9be3c0' : DIM} />
              <rect x="100" y={y} width="226" height="34" rx="3" fill="#26282c" />
              {bars(now.runs[i], y, 34, i === 0 ? BLUE : i === 1 ? GREEN : '#8a6fd1')}
            </g>
          );
        })}
        <path d={`M${x(now.t)} 2V180`} stroke="#fff" strokeWidth="1.5" opacity="0.7" />
      </svg>
      <div className={s.controls}>
        <Hold on={now.held} set={hold}>
          Hold A
        </Hold>
        <button type="button" onClick={() => setNow(FRESH)}>
          Start over
        </button>
        <Check
          label={`Command ends after ${TIMEOUT} s`}
          on={timeout}
          set={(v) => {
            setLimit(v);
            setNow(FRESH);
          }}
        />
      </div>
      <p className={s.say} aria-live="polite">
        {!now.button.length
          ? 'Hold A for a moment, then let go.'
          : now.held
            ? on[0]
              ? 'All three can start on the press. Now let go.'
              : 'The command finished by itself, even though you’re still holding.'
            : on[1] && on[2]
              ? 'Only whileTrue noticed that you let go. Press again.'
              : on[1]
                ? 'The second press stopped toggleOnTrue. But this command never finishes, so nothing here can stop onTrue.'
                : on[2]
                  ? 'onTrue stopped because its command finished.'
                  : 'Everything has stopped.'}
      </p>
    </Frame>
  );
}
