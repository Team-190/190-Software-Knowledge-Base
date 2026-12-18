import { useState, type JSX } from 'react';
import { BLUE, DIM, FUEL, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, Slide, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { Linkage, rollerAt } from './fourbar';

const LIMIT = 35;
const BACK = -45;
const KEEP = 4; // seconds of current on the graph
type Now = { t: number; is: number; way: 1 | -1; amps: number; line: [number, number][]; turns: number };
const START: Now = { t: 0, is: 95, way: 1, amps: 0, line: [], turns: 0 };

/** The intake can't see the fuel. It can feel it: the current climbs when the linkage can't move. */
export function FeelThePush(): JSX.Element {
  const [now, setNow] = useState(START);
  const [listen, setListen] = useState(true);
  const [wall, setWall] = useState(135); // where the fuel gets too packed to push
  const inner = 62;
  const box = useFrames((dt) => {
    let { t, is, way, amps, turns } = now;
    t += dt;
    const stuck = way > 0 ? is >= wall : is <= inner;
    if (stuck) amps += way * 90 * dt;
    else {
      is += way * 110 * dt;
      amps += (way * 9 - amps) * Math.min(1, dt * 12);
    }
    amps = Math.max(-80, Math.min(80, amps));
    if (listen && (way > 0 ? amps >= LIMIT : amps <= BACK)) {
      way = way > 0 ? -1 : 1;
      turns++;
      amps = way * 9;
    }
    setNow({ t, is, way, amps, turns, line: [...now.line.filter(([at]) => at > t - KEEP), [t, amps]] });
  });
  const x = (t: number) => 322 - (now.t - t) * (286 / KEEP);
  const y = (a: number) => 252 - a * 0.5;
  const [fx, fy] = rollerAt(wall);
  const stuck = !listen && Math.abs(now.amps) >= 79;
  return (
    <Frame box={box}>
      <svg viewBox="0 20 330 282" className={s.art} role="img" aria-label="The intake swings out until it pushes against packed fuel, then back in until it pushes the other way. Under it, a graph of the motor's current. The current climbs whenever the intake can't move, and each time it reaches the line, the intake turns around.">
        <Linkage position={now.is} rollers="in" spin={(now.t * 130) % 360} />
        {[0, 1, 2].map((i) => (
          <circle key={i} cx={fx + 24 + i * 17} cy={fy + 4 - (i % 2) * 14} r="9" fill={FUEL} opacity="0.9" />
        ))}
        <g>
          <path d={`M36 ${y(0)}H322`} stroke={DIM} />
          <path d={`M36 ${y(LIMIT)}H322M36 ${y(BACK)}H322`} stroke={INK} strokeDasharray="5 5" opacity={listen ? 1 : 0.35} />
          <Text x={2} y={y(LIMIT) + 4} text="35 A" />
          <Text x={2} y={y(0) + 4} text="0" />
          <Text x={2} y={y(BACK) + 4} text="−45 A" />
          <path d={now.line.map(([t, a], i) => `${i ? 'L' : 'M'}${x(t).toFixed(1)} ${y(a).toFixed(1)}`).join('')} fill="none" stroke={stuck ? ORANGE : BLUE} strokeWidth="2.5" />
          <Text x={322} y={208} text="motor current" end />
        </g>
      </svg>
      <div className={s.controls}>
        <Check label="Turn around at the dashed lines" on={listen} set={setListen} />
      </div>
      <Slide name="Fuel" min={105} max={165} value={wall} set={(v) => setWall(v)} says={wall < 125 ? 'packed' : wall < 148 ? 'some' : 'loose'} />
      <Say>{stuck ? 'It never reaches its goal, so it pushes as hard as it can, forever. The motor just gets hot.' : listen ? 'It doesn’t know how much fuel there is. The current tells it when it’s pushing on something.' : 'Now it only stops at its goal. But the fuel is in the way…'}</Say>
    </Frame>
  );
}
