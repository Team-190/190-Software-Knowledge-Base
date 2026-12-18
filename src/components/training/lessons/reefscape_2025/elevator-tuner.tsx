import type { JSX } from 'react';
import { GREEN, INK, ORANGE, Text } from '../../figure/art';
import PositionTuner from '../../simulator/PositionTuner';
import sim from '../../simulator/simulator.module.css';
import { Lift } from './elevator';

/** Tune a practice elevator: kG holds it up the same at every height. */
export function ElevatorTuner(): JSX.Element {
  return (
    <PositionTuner
      it="the carriage"
      title="Tune a practice elevator"
      plant={{ kS: 0.2, stick: 0.1, kV: 6.5, kA: 0.6, kG: 0.45, lag: 0.04 }}
      unit="m"
      seconds={4.4}
      goal={(t) => (t >= 0.3 && t < 2.4 ? 1.1 : 0.15)}
      stops={[0, 1.4]}
      show={[-0.05, 1.3]}
      gains={{ kS: { max: 1.5, step: 0.05 }, kV: { max: 12, step: 0.25 }, kA: { max: 2, step: 0.05 }, kG: { max: 1.5, step: 0.05 }, kP: { max: 400, step: 5 }, kI: { max: 200, step: 10 }, kD: { max: 20, step: 0.5 } }}
      plan={{ speed: { start: 0.6, max: 4, step: 0.1 }, acceleration: { start: 3, max: 25, step: 0.5 }, jerk: { start: 60, max: 600, step: 10 } }}
      rough={{ speed: 1.5, acceleration: 4 }}
      good={{ kS: [0.15, 0.25], kV: [6.25, 6.75], kA: [0.5, 0.7], kG: [0.4, 0.5], kP: [30, 60], kD: [1.5, 4] }}
      kG="Friction helps hold it, so it only rises once kG beats gravity **and** friction. When it does, take friction’s share back off: go back 5 steps. An elevator lifts the same weight at every height, so one number holds it everywhere."
      upset={{ label: 'Holding algae', setup: 'Now the robot picks up an **algae ball**. It weighs the carriage down, and kG doesn’t know.', plant: { kG: 0.65 }, low: 'It sags below the plan, all the time.', after: 'It fixes the sag, but keeps pushing after a move, so it overshoots.' }}
      back={5}
      fast={{ speed: 1.5, acceleration: 6 }}
      say={(v) => `${(v * 100).toFixed(0)} cm`}
      draw={(now, _t, heavy) => (
        <svg viewBox="0 0 330 170" className={sim.scene} role="img" aria-label="The practice elevator from the side, with a dashed carriage where the plan says it should be">
          <Lift x={120} floor={162} top={156} at={now.value * 110} ghost={now.goal * 110} color={Math.abs(now.value - now.goal) < 0.03 ? GREEN : '#3987e5'} />
          <Text x={324} y={22} text={`carriage ${(now.value * 100).toFixed(0)} cm`} end bold color="#fff" />
          <Text x={324} y={40} text={`plan ${(now.goal * 100).toFixed(0)} cm`} end color={INK} />
          {heavy && <Text x={324} y={60} text="holding algae" end bold color={ORANGE} />}
        </svg>
      )}
    />
  );
}
