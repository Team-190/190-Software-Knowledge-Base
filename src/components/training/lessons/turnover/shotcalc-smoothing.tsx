import { useMemo, useState, type JSX } from 'react';
import Graph from '../../../graph/Graph';
import { Check } from '../../simulator/Bench';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

const LONG = 2;
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
const noise = (i: number) => 5 * Math.sin(i * 2.4) + 4 * Math.sin(i * 5.1 + 1);
/** The raw aim jitters, then crosses the back, where 180 turns into -180. */
export function CalmTheAim(): JSX.Element {
  const [slow, setSlow] = useState(0);
  const [short, setShort] = useState(false);
  const { raw, smooth, late } = useMemo(() => {
    const out: [number, number][] = [];
    const told: [number, number][] = [];
    let at = 150;
    let worst = 0;
    for (let i = 0; i <= LONG * 50; i++) {
      const t = i / 50;
      const real = 150 + (t < 0.4 ? 0 : (t - 0.4) * 45);
      const now = wrap(real + noise(i));
      const alpha = 0.02 / (slow + 0.02);
      const error = now - at;
      at = wrap(at + (short ? wrap(error) : error) * alpha);
      out.push([t, now]);
      told.push([t, at]);
      if (short && t > 0.6) worst = Math.max(worst, Math.abs(wrap(real - at)));
    }
    return { raw: out, smooth: told, late: worst };
  }, [slow, short]);
  return (
    <Frame>
      <div className={s.full} role="group" aria-label="A jittery aim angle that flips from 180 to minus 180, and the smoothed angle following it">
        <Graph label="The raw aim angle, which jitters and jumps from 180 to minus 180, and the smoothed one" height={190} seconds={LONG} min={-200} max={200} series={[{ name: 'Raw', unit: '°', points: raw }, { name: 'Smoothed', unit: '°', points: smooth }]} />
      </div>
      <Slide name="Smoothing" min={0} max={0.4} step={0.02} value={slow} set={setSlow} says={`${slow.toFixed(2)} s`} />
      <div className={s.controls}>
        <Check label="Go the short way" on={short} set={setShort} />
      </div>
      <Say>{slow === 0 ? 'No smoothing: the turret shakes along with every reading.' : !short ? 'At 180° the raw angle flips to −180°. The smoothed one goes the long way, through 0. The turret would swing all the way around!' : late > 12 ? 'Calm, but late. Too much smoothing, and the aim trails behind the hub.' : 'Calmer, and it goes right across the back.'}</Say>
    </Frame>
  );
}
