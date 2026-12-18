import { useState, type JSX } from 'react';
import { BLUE, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say, useCalm, useFrames } from '../Frame';
import PositionTuner from '../../simulator/PositionTuner';
import sim from '../../simulator/simulator.module.css';
import s from '../lessons.module.css';
import { Arm, Side } from '../doomspiral/climber';

const GOAL = 60;
type Slot = 'gentle' | 'stiff';
type Load = 'free' | 'robot';
/** One set of gains can't do both jobs: swing a light arm, and lift a whole robot. */
export function TwoSets(): JSX.Element {
  const [slot, setSlot] = useState<Slot>('gentle');
  const [load, setLoad] = useState<Load>('free');
  const [t, setT] = useState(0);
  const still = useCalm();
  const box = useFrames((dt) => setT(t + dt));
  const settle = GOAL * (1 - Math.exp(-t * 3));
  const good = (slot === 'gentle') === (load === 'free');
  const at = load === 'robot' && slot === 'gentle' ? Math.max(8, settle * 0.25) : good ? (still ? GOAL : settle) : GOAL + (still ? 5 : 7 * Math.sin(t * 22));
  const pick = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setT(0);
  };
  return (
    <Frame box={box}>
      <Choice<Load> label="What the arm is doing" options={[['free', 'Swinging free'], ['robot', 'Lifting the robot']]} value={load} set={pick(setLoad)} />
      <svg viewBox="0 0 330 160" className={s.art} role="img" aria-label="The climber's arm and the angle it should go to. Gentle gains work when it swings free but can't lift the robot. Stiff gains lift the robot but make the free arm shake.">
        <path d="M20 148H310" stroke="#6d7178" strokeWidth="2" />
        <Side x={130} y={load === 'robot' ? 148 - Math.max(0, at) * 0.4 : 148} />
        <Arm x={136} y={(load === 'robot' ? 148 - Math.max(0, at) * 0.4 : 148) - 48} angle={180 - at} goal={180 - GOAL} color={good ? GREEN : ORANGE} />
        <Text x={324} y={20} text={load === 'robot' ? 'hooked on the tower' : 'nothing attached'} end />
      </svg>
      <Choice<Slot> label="Which gains" options={[['gentle', 'Gentle gains'], ['stiff', 'Stiff gains']]} value={slot} set={pick(setSlot)} />
      <Say>{good ? (load === 'free' ? 'Smooth. Now make it lift the robot.' : 'Strong enough to lift everything.') : load === 'robot' ? 'It barely lifts. Those gains were made for an arm with nothing on it.' : 'Far too strong for a light arm. It shakes.'}</Say>
    </Frame>
  );
}

/** Tune an arm that swings up over its robot's back, with gravity that changes with its angle. */
export function ClimberTuner(): JSX.Element {
  return (
    <PositionTuner
      it="the arm"
      title="Tune a practice climber"
      plant={{ kS: 0.3, stick: 0.4, kV: 0.04, kA: 0.007, kG: 2, lag: 0.05 }}
      gravity={(a) => Math.cos((a * Math.PI) / 180)}
      unit="°"
      seconds={4.4}
      goal={(t) => (t >= 0.3 && t < 2.4 ? 115 : 15)}
      stops={[0, 160]}
      show={[-8, 135]}
      gains={{ kS: { max: 1.5, step: 0.1 }, kV: { max: 0.12, step: 0.004 }, kA: { max: 0.03, step: 0.001 }, kG: { max: 4, step: 0.1 }, kP: { max: 3, step: 0.05 }, kI: { max: 4, step: 0.2 }, kD: { max: 0.5, step: 0.01 } }}
      plan={{ speed: { start: 100, max: 300, step: 10 }, acceleration: { start: 500, max: 3000, step: 50 }, jerk: { start: 12000, max: 60000, step: 1000 } }}
      rough={{ speed: 250, acceleration: 300 }}
      good={{ kS: [0.2, 0.4], kV: [0.036, 0.044], kA: [0.004, 0.009], kG: [1.8, 2.1], kP: [0.25, 0.5], kD: [0.03, 0.1] }}
      upset={{ label: 'Heavy hook', setup: 'Now someone bolts a **heavier hook** to the end. kG is too low for it, so the arm sags.', plant: { kG: 2.8 }, low: 'It still sags, most when the arm is level.', after: 'It fixes the sag, but keeps pushing after a move, so it swings past.' }}
      fast={{ speed: 150, acceleration: 1200 }}
      say={(v) => `${v.toFixed(0)}°`}
      draw={(now, _t, heavy) => (
        <svg viewBox="0 0 330 150" className={sim.scene} role="img" aria-label="The practice climber from the side, with a dashed line where the plan says the arm should be">
          <Side x={110} y={144} />
          <Arm x={116} y={94} angle={now.value} goal={now.goal} color={Math.abs(now.value - now.goal) < 3 ? GREEN : BLUE} long={44} />
          <Text x={324} y={22} text={`arm ${now.value.toFixed(0)}°`} end bold color="#fff" />
          <Text x={324} y={40} text={`plan ${now.goal.toFixed(0)}°`} end color={INK} />
          {heavy && <Text x={324} y={60} text="heavy hook on" end bold color={ORANGE} />}
        </svg>
      )}
    />
  );
}
