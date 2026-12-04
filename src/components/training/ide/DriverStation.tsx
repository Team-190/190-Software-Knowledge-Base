import clsx from 'clsx';
import { useEffect, useRef, useState, type JSX } from 'react';
import { HalSimClient, type Mode } from './halsim';
import styles from './ide.module.css';

/**
 * Browser Driver Station for the simulated robot: mode, enable/disable, joystick (gamepad or
 * WASD to move, Q/E to turn), and a live table of every output the robot program reports (motors, encoders, ...).
 */
export default function DriverStation({
  url,
  running,
  hiddenTypes = [],
}: {
  url: string;
  running: boolean;
  /** HAL device types to leave out of the outputs list, e.g. DIO on robots that don't use it. */
  hiddenTypes?: readonly string[];
}): JSX.Element {
  const client = useRef<HalSimClient | null>(null);
  const [connected, setConnected] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [mode, setMode] = useState<Mode>('teleop');
  const [keyboard, setKeyboard] = useState(false);
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!running) return undefined;
    // The sim needs a moment after "running" before halsim_ws accepts connections; retry briefly.
    let cancelled = false;
    let attempt = 0;
    const connect = () => {
      const c = new HalSimClient(url, hiddenTypes);
      client.current = c;
      c.onOpen = () => setConnected(true);
      c.onClose = () => {
        setConnected(false);
        setEnabled(false);
        if (!cancelled && attempt++ < 10) setTimeout(connect, 1500);
      };
      c.onChange = () => setTick((t) => t + 1);
      c.connect();
    };
    connect();
    return () => {
      cancelled = true;
      client.current?.close();
      client.current = null;
    };
  }, [url, running]);

  useEffect(() => {
    client.current?.setState(enabled, mode);
  }, [enabled, mode, connected]);

  useEffect(() => {
    if (!keyboard) return undefined;
    const pressed = new Set<string>();
    const update = () => {
      const y = (pressed.has('s') ? 1 : 0) - (pressed.has('w') ? 1 : 0);
      const x = (pressed.has('d') ? 1 : 0) - (pressed.has('a') ? 1 : 0);
      // Q/E = right stick X (Xbox axis 4), for turning a swerve drive.
      const turn = (pressed.has('e') ? 1 : 0) - (pressed.has('q') ? 1 : 0);
      client.current?.setKeyboardAxes([x, y, 0, 0, turn, 0]);
    };
    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('.monaco-editor')) return;
      pressed.add(e.key.toLowerCase());
      update();
    };
    const up = (e: KeyboardEvent) => {
      pressed.delete(e.key.toLowerCase());
      update();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [keyboard]);

  // Disable on spacebar, like the real Driver Station's e-stop habit (Enter would conflict with editing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && enabled && !(e.target instanceof HTMLElement && e.target.closest('.monaco-editor'))) {
        e.preventDefault();
        setEnabled(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);

  const values = [...(client.current?.values ?? new Map()).entries()].sort(([a], [b]) => a.localeCompare(b));

  return (
    <div className={styles.ds}>
      <div className={styles.dsHeader}>
        <strong>Driver Station</strong>
        <span className={clsx(styles.dot, connected ? styles.dotOn : styles.dotOff)} />
        <span className={styles.muted}>{running ? (connected ? 'connected' : 'connecting…') : 'sim stopped'}</span>
      </div>
      <div className={styles.modes} role="radiogroup" aria-label="Robot mode">
        {(['teleop', 'autonomous', 'utility'] as Mode[]).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={mode === m}
            disabled={enabled}
            className={clsx(styles.modeBtn, mode === m && styles.modeActive)}
            onClick={() => setMode(m)}>
            {m[0].toUpperCase() + m.slice(1)}
          </button>
        ))}
      </div>
      <div className={styles.enableRow}>
        <button
          type="button"
          disabled={!connected}
          className={clsx('button button--sm', enabled ? 'button--secondary' : 'button--success')}
          onClick={() => setEnabled(true)}>
          Enable
        </button>
        <button
          type="button"
          disabled={!connected}
          className={clsx('button button--sm', enabled ? 'button--danger' : 'button--secondary')}
          onClick={() => setEnabled(false)}>
          Disable
        </button>
      </div>
      <label className={`${styles.muted} ${styles.checkboxLabel}`}>
        <input type="checkbox" checked={keyboard} onChange={(e) => setKeyboard(e.target.checked)} /> WASD + Q/E joystick
      </label>
      <p className={styles.muted}>Space disables. A connected gamepad is used as joystick 0.</p>
      <div className={styles.simValues}>
        {values.length === 0 && <p className={styles.muted}>Robot outputs (motors, encoders, …) appear here.</p>}
        {values.map(([device, data]) => (
          <div key={device} className={styles.simDevice}>
            <div className={styles.simDeviceName}>{device}</div>
            {Object.entries(data).map(([k, v]) => (
              <div key={k} className={styles.simValue}>
                <span>{k.replace(/^</, '')}</span>
                <code>{typeof v === 'number' ? v.toFixed(3) : JSON.stringify(v)}</code>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
