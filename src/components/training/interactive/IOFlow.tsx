import clsx from 'clsx';
import { useEffect, useRef, useState, type JSX } from 'react';
import { Choice, Controls, Note, Slider, Toggle } from './ui';
import s from './interactive.module.css';

type Mode = 'Real' | 'Sim' | 'Replay';
type Props = {
  /** The subsystem, and what it calls its interface. */
  subsystem: string;
  io: string;
  /** What each choice plugs in, in plain words. */
  plugs: Partial<Record<Mode, string>>;
  command?: { label: string; unit: string; max: number };
  /** rad/s per unit of command. */
  speed?: number;
  /** Where each mode's log goes. */
  logs?: Partial<Record<Mode, string[]>>;
  /** What can come unplugged on the real robot. */
  part?: string;
  /** A sensor that only reports: no command goes out. `seen` is what it reads per mode. */
  sensor?: { label: string; seen: string; none: string };
};

/** What a match log says the motor did, whatever the code asks for now. */
const recorded = (t: number) => 60 + 45 * Math.sin(t * 1.1) + 15 * Math.sin(t * 2.7);

export default function IOFlow({ subsystem, io, plugs, command = { label: 'Volts', unit: 'V', max: 12 }, speed = 12, logs, part = 'motor', sensor }: Props): JSX.Element {
  const modes = Object.keys(plugs) as Mode[];
  const [mode, setMode] = useState<Mode>(modes[0]);
  const [ask, setAsk] = useState(command.max / 4);
  const [out, setOut] = useState(false);
  const [value, setValue] = useState(0);
  const clock = useRef(0);
  const unplugged = out && mode === 'Real';

  // The motor coasts up to speed, then this stops; only a replay keeps moving, like the log it reads.
  useEffect(() => {
    if (sensor) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Unplugged: no news. Hardware libraries keep handing back the last reading.
    if (unplugged) return;
    const target = mode === 'Replay' ? undefined : ask * speed;
    if (still) return setValue(target ?? recorded(1));
    const id = setInterval(() => {
      clock.current += 0.05;
      setValue((v) => {
        if (target === undefined) return recorded(clock.current);
        const next = v + (target - v) * 0.2;
        if (Math.abs(target - next) > 0.3) return next;
        clearInterval(id);
        return target;
      });
    }, 50);
    return () => clearInterval(id);
  }, [mode, unplugged, ask, speed, sensor]);

  const seen = sensor && (mode === 'Real' ? `${sensor.seen}${unplugged ? ' (old)' : ''}` : mode === 'Replay' ? `${sensor.seen} (from the log)` : sensor.none);
  return (
    <>
      <Controls>
        {modes.length > 1 && <Choice label="Plug in" options={modes} value={mode} set={setMode} />}
        {!sensor && <Slider label={`Ask for ${command.label.toLowerCase()}`} value={ask} set={setAsk} min={0} max={command.max} step={command.max / 24} unit={command.unit} />}
        {mode === 'Real' && <Toggle label={`Unplug the ${part}`} on={out} set={setOut} />}
      </Controls>
      <div className={s.flow}>
        <div className={s.node}>
          <small>Your code</small>
          <strong>{subsystem}</strong>
          <span>never changes</span>
        </div>
        <div className={s.wires}>
          {!sensor && (
            <span className={s.wire}>
              {command.label.toLowerCase()}: {ask.toFixed(1)} {command.unit} <b>→</b>
            </span>
          )}
          <span className={s.wire}>
            <b>←</b> {sensor ? `${sensor.label}: ${seen}` : `speed: ${value.toFixed(0)} rad/s${unplugged ? ' (old)' : ''}`}
          </span>
          <span className={s.wire}>
            <b>←</b> connected: {unplugged ? 'false' : mode === 'Replay' ? 'true (from the log)' : mode === 'Sim' && sensor ? 'false' : 'true'}
          </span>
          <small>{io}</small>
        </div>
        <div className={clsx(s.node, s[mode], unplugged && s.broken)}>
          <small>{mode}</small>
          <strong>{unplugged ? `${part} unplugged` : plugs[mode]}</strong>
          {!sensor && mode !== 'Replay' && (
            <svg width="44" height="44" viewBox="-22 -22 44 44" aria-hidden>
              <circle r="19" fill="none" stroke="currentColor" strokeWidth="3" />
              {/* Faster spins look like a fuller ring, so nothing has to flash. */}
              <circle r="12" fill="none" stroke="currentColor" strokeWidth="9" opacity="0.6" pathLength="1" strokeDasharray={`${unplugged ? 0 : Math.min(1, value / (command.max * speed))} 1`} transform="rotate(-90)" />
            </svg>
          )}
        </div>
      </div>
      {logs && (
        <p className={s.logs}>
          <strong>The log goes to:</strong> {(logs[mode] ?? []).map((l) => <span key={l}>{l}</span>)}
        </p>
      )}
      <Note>
        {unplugged
          ? 'No crash. The last reading just stays there, and “connected” is how your code can tell that it’s old.'
          : mode === 'Replay'
            ? 'The numbers come from a match that already happened. Asking for something else can’t change them.'
            : ''}
      </Note>
    </>
  );
}
