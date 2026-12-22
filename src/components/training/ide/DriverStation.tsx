import clsx from 'clsx';
import { useEffect, useRef, useState, type JSX } from 'react';
import { HalSimClient, type Mode } from './halsim';
import styles from './ide.module.css';

const DRIVE_KEYS = new Set(['w', 'a', 's', 'd', 'q', 'e']);
const MODES: { id: Mode; label: string }[] = [
  { id: 'teleop', label: 'Teleop' },
  { id: 'autonomous', label: 'Auto' },
  { id: 'utility', label: 'Utility' },
];

type Props = {
  url: string;
  running: boolean;
  /** HAL device types to leave out of the outputs list, e.g. DIO on robots that don't use it. */
  hiddenTypes?: readonly string[];
  /** The outputs panel above the bar. */
  expanded: boolean;
  onExpand: (open: boolean) => void;
  onSimulate: () => void;
  onStop: () => void;
  /** Enabled or disabled, or the mode changed (the activity tracker). */
  onState?: (enabled: boolean, mode: string) => void;
};

/**
 * Browser Driver Station for the simulated robot, as a bar along the bottom of the IDE like the real
 * one: simulate/stop, mode, enable/disable, and the joystick (a gamepad, or the keyboard). It stays
 * connected for as long as the sim runs, whatever else is on screen. Expanding it lists every output
 * the robot program reports (motors, encoders, ...).
 *
 * Keys typed inside VS Code or a tool go to that iframe and never reach this page, so keyboard
 * driving works only while the Drive button has focus, and the button says which it is.
 */
export default function DriverStation({ url, running, hiddenTypes = [], expanded, onExpand, onSimulate, onStop, onState }: Props): JSX.Element {
  const client = useRef<HalSimClient | null>(null);
  const [connected, setConnected] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [mode, setMode] = useState<Mode>('teleop');
  const [driving, setDriving] = useState(false);
  const [gamepad, setGamepad] = useState(false);
  const [, setTick] = useState(0);
  const pressed = useRef(new Set<string>());

  useEffect(() => {
    if (!running) return undefined;
    // The sim needs a moment after "running" before halsim_ws accepts connections; retry briefly.
    let cancelled = false;
    let attempt = 0;
    const connect = () => {
      if (cancelled) return;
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, running]);

  useEffect(() => {
    client.current?.setState(enabled, mode);
  }, [enabled, mode, connected]);
  const onStateRef = useRef(onState);
  onStateRef.current = onState;
  // Enabling, disabling and mode changes, for the mentors' page.
  const firstState = useRef(true);
  useEffect(() => {
    if (firstState.current) {
      firstState.current = false;
      return;
    }
    onStateRef.current?.(enabled, mode);
  }, [enabled, mode]);

  useEffect(() => {
    const look = () => setGamepad(Boolean(navigator.getGamepads?.().find((g) => g)));
    window.addEventListener('gamepadconnected', look);
    window.addEventListener('gamepaddisconnected', look);
    return () => {
      window.removeEventListener('gamepadconnected', look);
      window.removeEventListener('gamepaddisconnected', look);
    };
  }, []);

  // Space disables, like the real Driver Station (Enter would conflict with editing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && enabled) {
        e.preventDefault();
        setEnabled(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);

  const sendKeys = () => {
    const has = (k: string) => (pressed.current.has(k) ? 1 : 0);
    // Q/E = right stick X (Xbox axis 4), for turning a swerve drive.
    client.current?.setKeyboardAxes([has('d') - has('a'), has('s') - has('w'), 0, 0, has('e') - has('q'), 0]);
  };
  const stopDriving = () => {
    // Losing focus mid-press would never send the key-up: let go of everything.
    pressed.current.clear();
    sendKeys();
    setDriving(false);
  };
  const onDriveKey = (down: boolean) => (e: React.KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (!DRIVE_KEYS.has(k) || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    if (down) pressed.current.add(k);
    else pressed.current.delete(k);
    sendKeys();
  };

  const values = [...(client.current?.values ?? new Map<string, Record<string, unknown>>()).entries()].sort(([a], [b]) => a.localeCompare(b));
  const status = !running ? 'Not simulating' : connected ? (enabled ? 'Enabled' : 'Disabled') : 'Connecting…';

  return (
    <section className={styles.dsWrap} aria-label="Driver Station">
      {expanded && (
        <div className={styles.dsPanel}>
          {values.length === 0 && <p className={styles.muted}>What the robot's motors and sensors are doing shows up here while it's simulating.</p>}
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
      )}
      <div className={styles.dsBar}>
        <button type="button" className={styles.dsSim} onClick={running ? onStop : onSimulate}>
          <i className={`codicon codicon-${running ? 'debug-stop' : 'debug-start'}`} />
          {running ? 'Stop' : 'Simulate'}
        </button>
        <span className={styles.dsStatus} role="status">
          <span className={clsx(styles.dot, connected ? (enabled ? styles.dotEnabled : styles.dotOn) : styles.dotOff)} />
          {status}
        </span>
        <div className={styles.modes} role="radiogroup" aria-label="Robot mode">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={mode === m.id}
              disabled={enabled}
              className={clsx(styles.modeBtn, mode === m.id && styles.modeActive)}
              onClick={() => setMode(m.id)}>
              {m.label}
            </button>
          ))}
        </div>
        <div className={styles.enableRow}>
          <button type="button" disabled={!connected || enabled} className={clsx(styles.dsButton, styles.dsEnable)} onClick={() => setEnabled(true)}>
            Enable
          </button>
          <button type="button" disabled={!connected} className={clsx(styles.dsButton, enabled && styles.dsDisable)} title="Space also disables" onClick={() => setEnabled(false)}>
            Disable
          </button>
        </div>
        {gamepad ? (
          <span className={styles.dsStatus}>
            <i className="codicon codicon-game" /> Gamepad ready
          </span>
        ) : (
          <button
            type="button"
            className={clsx(styles.dsDrive, driving && styles.dsDriving)}
            disabled={!connected}
            title="W A S D drives, Q and E turn"
            onClick={(e) => e.currentTarget.focus()}
            onFocus={() => setDriving(true)}
            onBlur={stopDriving}
            onKeyDown={onDriveKey(true)}
            onKeyUp={onDriveKey(false)}>
            <i className="codicon codicon-keyboard" /> {driving ? 'Driving: W A S D, Q E to turn' : 'Click to drive with the keyboard'}
          </button>
        )}
        <span className={styles.titleSpacer} />
        <button type="button" className={styles.dsMore} aria-expanded={expanded} onClick={() => onExpand(!expanded)}>
          Robot outputs <i className={`codicon codicon-chevron-${expanded ? 'down' : 'up'}`} />
        </button>
      </div>
    </section>
  );
}
