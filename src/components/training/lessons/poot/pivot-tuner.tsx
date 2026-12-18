import type { JSX } from 'react';
import { GREEN, INK, ORANGE, Text } from '../../figure/art';
import PositionTuner from '../../simulator/PositionTuner';
import sim from '../../simulator/simulator.module.css';
import { Pivot } from './pivot';

/** Tune a practice floor intake, measured up from the floor: gravity pulls hardest when it lies flat. */
export function PivotTuner(): JSX.Element {
  return (
    <PositionTuner
      it="the intake"
      title="Tune a practice intake pivot"
      plant={{ kS: 0.2, stick: 0.1, kV: 0.05, kA: 0.006, kG: 0.6, lag: 0.04 }}
      gravity={(a) => Math.cos((a * Math.PI) / 180)}
      unit="°"
      seconds={4.4}
      goal={(t) => (t >= 0.3 && t < 2.4 ? 110 : 4)}
      stops={[0, 132]}
      show={[-6, 125]}
      gains={{ kS: { max: 1.5, step: 0.05 }, kV: { max: 0.12, step: 0.002 }, kA: { max: 0.02, step: 0.0005 }, kG: { max: 2, step: 0.05 }, kP: { max: 3, step: 0.02 }, kI: { max: 4, step: 0.2 }, kD: { max: 0.4, step: 0.005 } }}
      plan={{ speed: { start: 80, max: 600, step: 10 }, acceleration: { start: 400, max: 4000, step: 50 }, jerk: { start: 8000, max: 80000, step: 1000 } }}
      rough={{ speed: 250, acceleration: 400 }}
      good={{ kS: [0.15, 0.25], kV: [0.048, 0.052], kA: [0.005, 0.007], kG: [0.55, 0.65], kP: [0.15, 0.35], kD: [0.12, 0.2] }}
      back={5}
      kG="Friction helps hold it, so it only moves once kG beats gravity **and** friction. When it does, take friction’s share back off: go back 5 steps. Gravity pulls hardest when the intake lies flat, so kG is multiplied by how flat it is."
      upset={{ label: 'Coral stuck in it', setup: 'Now a **coral** is stuck in the rollers. It makes the end heavier, and kG doesn’t know.', plant: { kG: 0.85 }, low: 'It droops below the plan, most when it’s low.', after: 'It fixes the droop, but keeps pushing after a move, so it swings past.' }}
      fast={{ speed: 150, acceleration: 350 }}
      say={(v) => `${v.toFixed(0)}°`}
      draw={(now, _t, heavy) => (
        <svg viewBox="0 0 330 160" className={sim.scene} role="img" aria-label="The practice intake from the side, with a dashed one where the plan says it should be">
          <Pivot x={170} y={80} angle={172 - now.value} ghost={172 - now.goal} color={Math.abs(now.value - now.goal) < 3 ? GREEN : '#3987e5'} />
          <path d="M20 154H310" stroke="#6d7178" strokeWidth="2" />
          <Text x={324} y={22} text={`${now.value.toFixed(0)}° up from the floor`} end bold color="#fff" />
          <Text x={324} y={40} text={`plan ${now.goal.toFixed(0)}°`} end color={INK} />
          {heavy && <Text x={324} y={60} text="coral stuck in it" end bold color={ORANGE} />}
        </svg>
      )}
    />
  );
}
