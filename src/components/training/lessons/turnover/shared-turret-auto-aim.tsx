import { useMemo, useState, type JSX } from 'react';
import Graph from '../../../graph/Graph';
import { INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import PositionTuner from '../../simulator/PositionTuner';
import sim from '../../simulator/simulator.module.css';
import { calm, Frame, Say, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { rad, show, Turret, wrap } from './turret';

const LAP = 9; // seconds to drive around the hub
const HUB = [150, 104];
/** The turret's angle to the hub while the robot drives around it, always facing the same way: it crosses the back once a lap. */
const raw = (t: number) => wrap(-60 + (360 * t) / LAP);

/** One lap around the hub. With only the first half of the job, the turret whips all the way around once a lap. */
export function OneLap(): JSX.Element {
  const [t, setT] = useState(2.2);
  const [near, setNear] = useState(false);
  const [still, setStill] = useState(false);
  const run = useMemo(() => {
    const told: [number, number][] = [];
    const is: [number, number][] = [];
    let at = 300;
    for (let i = 0; i <= LAP * 50; i++) {
      const time = i / 50;
      const aim = raw(time) + 360;
      const goal = near ? at + wrap(aim - at) : aim; // a full turn up, so both stay on the graph
      told.push([time, goal]);
      at += Math.max(-9, Math.min(9, goal - at));
      is.push([time, at]);
    }
    return { told, is };
  }, [near]);
  const box = useFrames((dt) => !still && setT((v) => (v + dt) % LAP));
  const i = Math.min(LAP * 50, Math.round(t * 50));
  const angle = run.is[i][1];
  const off = Math.abs(wrap(angle - raw(t)));
  // The robot is on the far side of the turret's aim from the hub.
  const [x, y] = [HUB[0] - 78 * Math.cos(rad(raw(t))), HUB[1] + 78 * Math.sin(rad(raw(t)))];
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 208" className={s.art} role="img" aria-label="The robot drives around the hub without turning. Its turret keeps pointing at the hub. If the code doesn't pick the closest angle, the turret spins all the way around when the angle jumps from 180 to minus 180.">
        <circle cx={HUB[0]} cy={HUB[1]} r="78" fill="none" stroke={INK} opacity="0.25" strokeDasharray="4 6" />
        <rect x={HUB[0] - 15} y={HUB[1] - 15} width="30" height="30" rx="4" fill="#3b3420" stroke="#d9a514" strokeWidth="2.5" />
        <Turret x={x} y={y} heading={0} angle={angle} good={off < 6} size={17} />
        <Text x={324} y={20} text={off < 6 ? 'on the hub' : 'off the hub'} end bold color={off < 6 ? '#9be3c0' : ORANGE} />
      </svg>
      <div className={s.full}>
        <Graph label="The angle the turret is told, and where it is, over one lap" height={150} seconds={LAP} min={150} max={680} now={t} onPoint={(p) => {
          setStill(p !== undefined);
          if (p !== undefined) setT(p);
        }} series={[{ name: 'Told', unit: '°', goal: true, points: run.told }, { name: 'Turret', unit: '°', points: run.is }]} />
      </div>
      <div className={s.controls}>
        <Check label="Use the closest angle" on={near} set={(v) => {
          setNear(v);
          if (calm()) setT(v ? 7 : 6.2);
        }} />
      </div>
      <Say>{near ? 'The angle keeps counting up, so the turret never has to jump.' : off >= 6 ? 'The answer jumped from 180° to −180°, so the turret spins all the way around!' : 'The angle to the hub is right. Wait until the robot is on the far side.'}</Say>
    </Frame>
  );
}

const PLANT = { kS: 0.4, stick: 0.5, kV: 0.02, kA: 0.0025, lag: 0.04 };
/** Tune a turret that swings between two targets, with cables that pull back. */
export function TurretTuner(): JSX.Element {
  return (
    <PositionTuner
      it="the turret"
      title="Tune a practice turret"
      plant={PLANT}
      unit="°"
      seconds={4}
      goal={(t) => (t >= 0.3 && t < 2.2 ? 170 : 0)}
      stops={[-40, 260]}
      show={[-15, 195]}
      flat="A turret turns on its side, like a record player. Gravity never turns it, so there’s nothing to hold up, and kG stays at `0`."
      gains={{ kS: { max: 2, step: 0.1 }, kV: { max: 0.08, step: 0.002 }, kA: { max: 0.02, step: 0.001 }, kG: { max: 2, step: 0.1 }, kP: { max: 3, step: 0.05 }, kI: { max: 4, step: 0.2 }, kD: { max: 0.4, step: 0.01 } }}
      plan={{ speed: { start: 250, max: 700, step: 10 }, acceleration: { start: 1500, max: 8000, step: 100 }, jerk: { start: 40000, max: 200000, step: 5000 } }}
      rough={{ speed: 600, acceleration: 800 }}
      good={{ kS: [0.3, 0.5], kV: [0.018, 0.022], kA: [0.002, 0.003], kP: [0.15, 0.3], kD: [0.01, 0.05] }}
      upset={{ label: 'Stiff cables', setup: 'Now the **cables** pull back, harder the farther it turns. Feedforward doesn’t know about them.', shove: (t) => (t >= 0.5 && t < 2.4 ? -2.2 : 0), low: 'The cables hold it well short of the target.', after: 'It adds up error while the cables pull, so it swings past the target when they let go.' }}
      fast={{ speed: 400, acceleration: 4000 }}
      say={(v) => show(v)}
      draw={(now, _t, cables) => (
        <svg viewBox="0 0 330 150" className={sim.scene} role="img" aria-label="The practice turret from above, with a dashed line where the plan says it should point">
          <path d={`M120 78L${120 + 70 * Math.cos(rad(now.goal))} ${78 - 70 * Math.sin(rad(now.goal))}`} stroke={INK} strokeWidth="2" strokeDasharray="4 4" />
          <Turret x={120} y={78} heading={0} angle={now.value} good={Math.abs(now.value - now.goal) < 3} size={34} />
          <Text x={212} y={60} text={`turret ${show(now.value)}`} bold color="#fff" />
          <Text x={212} y={80} text={`plan ${show(now.goal)}`} />
          {cables && <Text x={212} y={104} text="cables pulling" bold color={ORANGE} />}
        </svg>
      )}
    />
  );
}
