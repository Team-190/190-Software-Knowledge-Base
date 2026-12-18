import { useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, FUEL, GREEN, INK, ORANGE, RobotTop, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { calm, Choice, Frame, useFrames } from '../Frame';
import { Stick } from '../horse/drive';
import s from '../lessons.module.css';

const deg = (r: number) => (r * 180) / Math.PI;
const rad = (d: number) => (d * Math.PI) / 180;
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
const toward = (from: number, to: number, by: number) => from + Math.max(-by, Math.min(by, wrap(to - from)));
const HUB = { x: 262, y: 58 };
const START = { x: 92, heading: 20, turret: 8, side: 0 };
const ROBOT_Y = 150;

/**
 * Who aims, the turret or the whole robot. A free turret aims by itself, so the driver can turn. If it's
 * locked, the robot turns until the turret points at the hub, except while the shoot button is held.
 * Without a turret, the shooter is fixed to the robot's right side, and the robot aims while a button is held.
 */
export function Aiming({ turret }: { turret: boolean }): JSX.Element {
  const [at, setAt] = useState(START);
  const [locked, setLocked] = useState(false);
  const [main, setMain] = useState(false);
  const [snap, setSnap] = useState(false);
  const [stick, setStick] = useState(0);
  const barrel = at.heading + (turret ? at.turret : -90);
  const aim = deg(Math.atan2(ROBOT_Y - HUB.y, HUB.x - at.x));
  const robotAims = turret ? locked && !main : main;

  const step = (dt: number, push = stick, now = { locked, main, snap }) =>
    setAt((p) => {
      const to = deg(Math.atan2(ROBOT_Y - HUB.y, HUB.x - p.x));
      if (turret ? now.locked && !now.main : now.main) return { ...p, heading: toward(p.heading, to - (turret ? p.turret : -90), dt * 160) };
      const heading = now.snap ? toward(p.heading, p.side, dt * 160) : p.heading - push * dt * 110;
      // The turret turns faster than the robot, so it keeps up.
      return { ...p, heading, turret: turret && !now.locked ? p.turret + wrap(toward(p.heading + p.turret, to, dt * 400) - p.heading - p.turret) - wrap(heading - p.heading) : p.turret };
    });
  const box = useFrames((dt) => step(dt));
  const set = (next: Partial<{ locked: boolean; main: boolean; snap: boolean }>) => {
    const now = { locked, main, snap, ...next };
    setLocked(now.locked);
    setMain(now.main);
    setSnap(now.snap);
    if (next.snap) setAt((p) => ({ ...p, side: Math.round(p.heading / 90) * 90 }));
    if (calm()) step(3, 0, now);
  };
  const on = Math.abs(wrap(barrel - aim)) < 2;
  const tip = (r: number): [number, number] => [at.x + r * Math.cos(rad(barrel)), ROBOT_Y - r * Math.sin(rad(barrel))];
  const turner = robotAims ? 'the code, to aim' : snap ? 'the code, to straighten' : 'the driver';
  const say = turret
    ? robotAims
      ? stick
        ? 'The stick does nothing: the code is turning the robot to aim.'
        : 'The turret can’t move, so the code turns the whole robot until the turret points at the hub.'
      : locked
        ? snap
          ? 'While the right bumper is held, the code stops aiming, so the left trigger gets its turn.'
          : 'While the right bumper is held, the code stops aiming, and the driver can turn the robot.'
        : snap
          ? 'The code squares up the robot, and the turret keeps aiming by itself.'
          : 'The turret does the aiming, so the driver is free to turn the robot. Try it.'
    : robotAims
      ? 'The shooter can’t turn by itself, so the code turns the whole robot: its right side faces the hub.'
      : snap
        ? 'The code turns the robot to the nearest side.'
        : 'The driver turns the robot. Hold a button to let the code do it.';
  return (
    <Frame box={box}>
      {turret && (
        <Choice<'free' | 'locked'>
          label="The turret"
          options={[
            ['free', 'Turret works'],
            ['locked', 'Turret locked'],
          ]}
          value={locked ? 'locked' : 'free'}
          set={(v) => set({ locked: v === 'locked', main: false })}
        />
      )}
      <svg viewBox="0 0 330 310" className={s.art} role="group" aria-label={turret ? 'The robot from above with a turret on it, and the hub. A free turret stays pointed at the hub while the driver turns the robot. With the turret locked, the whole robot turns to point it at the hub.' : 'The robot from above, with a shooter fixed to its right side, and the hub. While the aim button is held, the whole robot turns until its right side faces the hub.'}>
        <rect x="2" y="2" width="326" height="222" rx="4" fill="#26282c" stroke={DIM} strokeWidth="2" />
        <rect x={HUB.x - 18} y={HUB.y - 18} width="36" height="36" rx="4" fill="#3b3524" stroke={FUEL} strokeWidth="2.5" />
        <Text x={HUB.x} y={HUB.y + 34} text="hub" middle />
        <path d={`M${at.x} ${ROBOT_Y}L${HUB.x} ${HUB.y}`} stroke={on ? GREEN : DIM} strokeWidth="2" strokeDasharray="4 6" />
        <RobotTop x={at.x} y={ROBOT_Y} heading={at.heading} size={25} />
        <Arrow from={turret ? [at.x, ROBOT_Y] : tip(22)} to={tip(50)} color={on ? GREEN : ORANGE} width={6} />
        {turret && <circle cx={at.x} cy={ROBOT_Y} r="11" fill="#34373d" stroke={on ? GREEN : ORANGE} strokeWidth="3" />}
        <Text x={12} y={22} text={turret ? 'arrow: the turret' : 'arrow: the shooter'} bold color={on ? '#9be3c0' : ORANGE} />
        <Text x={12} y={216} text={`Who turns the robot: ${turner}`} bold color="#fff" />
        <Stick x={60} y={268} r={30} at={{ x: stick, y: 0 }} flat set={(p) => { setStick(p.x); if (calm()) step(0.2, p.x); }} release={() => setStick(0)} label="The driver's turning stick" />
        <Text x={108} y={264} text="the driver’s turning stick" />
        <Text x={108} y={280} text={robotAims || snap ? 'ignored right now' : 'turns the robot'} color={robotAims || snap ? ORANGE : INK} bold />
      </svg>
      <label className={s.slide}>
        <span>Drive along</span>
        <input type="range" min={40} max={290} step={5} value={at.x} onChange={(e) => { setAt({ ...at, x: Number(e.target.value) }); if (calm()) step(3, 0); }} aria-label="Where the robot is" aria-valuetext={`${Math.round(((at.x - 40) / 250) * 100)}% along`} />
      </label>
      <div className={s.controls}>
        {(!turret || locked) && <Check label={turret ? 'Hold the right bumper (shoot)' : 'Hold the right trigger (aim)'} on={main} set={(v) => set({ main: v })} />}
        <Check label="Hold the left trigger (straighten)" on={snap} set={(v) => set({ snap: v })} />
      </div>
      <p className={s.say} aria-live="polite">
        {say}
      </p>
    </Frame>
  );
}
