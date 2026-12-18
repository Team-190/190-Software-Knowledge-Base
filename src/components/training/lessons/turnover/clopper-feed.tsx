import { useState, type JSX } from 'react';
import { Frame, Say, useCalm, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { Hopper, STOPPED, turn } from './clopper';

const SPOTS = 12;
/** Where the nth piece sits when the pile is `up` deep. */
const spot = (i: number, up: number): [number, number] => [114 + (i % 4) * 30 + (Math.floor(i / 4) % 2) * 4, up + Math.floor(i / 4) * 19];

/** Five small buttons, and what happens when you only press half of them. */
export function HalfAFeed(): JSX.Element {
  const [floor, setFloor] = useState(false);
  const [tunnel, setTunnel] = useState(false);
  const [turned, setTurned] = useState(STOPPED);
  const [pile, setPile] = useState(0); // 0: back of the hopper, 1: at the wall and gap
  const [gone, setGone] = useState(0);
  const still = useCalm();
  const volts = { floor: floor ? 9 : 0, top: tunnel ? 11 : 0, bottom: tunnel ? 11 : 0, side: tunnel ? 11 : 0 };
  const step = (dt: number) => {
    setTurned((t) => turn(t, volts, dt));
    if (floor && pile < 1) setPile(Math.min(1, pile + dt * 0.9));
    if (tunnel && pile >= 1 && gone < SPOTS && (floor || gone < 4)) setGone(Math.min(SPOTS, gone + dt * 5));
  };
  const box = useFrames((dt) => (floor || tunnel) && step(dt));
  const press = (f: boolean, t: boolean) => {
    setFloor(f);
    setTunnel(t);
    if (gone >= SPOTS) {
      setGone(0);
      setPile(0);
    }
    if (still) {
      if (f) setPile(1);
      if (t && (f || pile >= 1)) setGone(f ? SPOTS : 4);
    }
  };
  const out = Math.floor(gone);
  const fuel = Array.from({ length: SPOTS - out }, (_, i) => spot(i + out, 132 - 40 * pile));
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 196" className={s.art} role="img" aria-label="The hopper from above with twelve pieces of fuel. With only the floor running, the fuel packs up against the stopped tunnel. With only the tunnel running, the first few go and the rest stay behind. With both, it empties.">
        <Hopper id="hf" volts={volts} turned={turned} fuel={fuel} />
      </svg>
      <div className={s.controls}>
        <button type="button" aria-pressed={floor} onClick={() => press(!floor, tunnel)}>
          {floor ? 'Stop' : 'Feed'} the floor
        </button>
        <button type="button" aria-pressed={tunnel} onClick={() => press(floor, !tunnel)}>
          {tunnel ? 'Stop' : 'Feed'} the tunnel
        </button>
        <button type="button" onClick={() => press(true, true)}>
          Feed both
        </button>
      </div>
      <Say>
        {out >= SPOTS
          ? 'Empty. Both halves have to run, so one command that does both is handy.'
          : floor && !tunnel
            ? 'The floor packs fuel against a tunnel that isn’t moving. That’s how jams start.'
            : tunnel && !floor
              ? 'The tunnel takes what it can reach. Nothing brings it the rest.'
              : floor
                ? 'The floor brings it, and the tunnel takes it.'
                : 'Try one half at a time first.'}
      </Say>
    </Frame>
  );
}
