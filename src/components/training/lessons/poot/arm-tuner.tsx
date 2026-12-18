import type { JSX } from 'react';
import { GREEN, INK, ORANGE, Text } from '../../figure/art';
import PositionTuner from '../../simulator/PositionTuner';
import sim from '../../simulator/simulator.module.css';
import { Swing } from './arm';

/** Tune a practice arm, measured up from level: it rests on a bumper, and swings up and over. */
export function ArmTuner(): JSX.Element {
  return (
    <PositionTuner
      it="the arm"
      title="Tune a practice arm"
      plant={{ kS: 0.15, stick: 0.1, kV: 0.03, kA: 0.003, kG: 0.5, lag: 0.04 }}
      gravity={(a) => Math.cos((a * Math.PI) / 180)}
      unit="°"
      seconds={4.4}
      goal={(t) => (t >= 0.3 && t < 2.4 ? 135 : 5)}
      stops={[0, 200]}
      show={[-8, 150]}
      gains={{ kS: { max: 1, step: 0.05 }, kV: { max: 0.08, step: 0.001 }, kA: { max: 0.01, step: 0.0005 }, kG: { max: 1.5, step: 0.05 }, kP: { max: 2, step: 0.02 }, kI: { max: 3, step: 0.1 }, kD: { max: 0.3, step: 0.005 } }}
      plan={{ speed: { start: 100, max: 800, step: 10 }, acceleration: { start: 500, max: 6000, step: 50 }, jerk: { start: 10000, max: 120000, step: 1000 } }}
      rough={{ speed: 300, acceleration: 500 }}
      good={{ kS: [0.1, 0.2], kV: [0.029, 0.031], kA: [0.0025, 0.0035], kG: [0.45, 0.55], kP: [0.1, 0.3], kD: [0.06, 0.12] }}
      back={5}
      kG="Friction helps hold it, so it only lifts once kG beats gravity **and** friction. When it does, take friction’s share back off: go back 5 steps. Past straight up, gravity pulls the other way, and kG follows it."
      upset={{ label: 'Holding algae', setup: 'Now the arm holds an **algae ball**. Its end is much heavier, and kG doesn’t know.', plant: { kG: 0.8 }, low: 'It droops below the plan when it’s near level.', after: 'It fixes the droop, but keeps pushing after a move, so it swings past.' }}
      fast={{ speed: 200, acceleration: 700 }}
      say={(v) => `${v.toFixed(0)}°`}
      draw={(now, _t, heavy) => (
        <svg viewBox="0 0 330 160" className={sim.scene} role="img" aria-label="The practice arm, with a dashed arm where the plan says it should be">
          <Swing x={150} y={96} angle={90 - now.value} ghost={90 - now.goal} color={Math.abs(now.value - now.goal) < 3 ? GREEN : '#3987e5'} />
          <Text x={324} y={22} text={`${now.value.toFixed(0)}° up from level`} end bold color="#fff" />
          <Text x={324} y={40} text={`plan ${now.goal.toFixed(0)}°`} end color={INK} />
          {heavy && <Text x={324} y={60} text="holding algae" end bold color={ORANGE} />}
        </svg>
      )}
    />
  );
}
