import { useState, type JSX } from 'react';
import { BLUE, DIM, INK, ORANGE, RobotTop, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { calm, Choice, Frame, useFrames } from '../Frame';
import s from '../lessons.module.css';
import { Stick } from './drive';

type Mode = 'off' | 'auto' | 'teleop';
type Holder = 'nobody' | 'auto' | 'sticks';
const MID = { x: 165, y: 66 };
const REACH = { x: 112, y: 36 };
const onPath = (t: number) => ({ x: MID.x + REACH.x * Math.cos(t), y: MID.y - REACH.y * Math.sin(t), heading: (Math.atan2(REACH.y * Math.cos(t), -REACH.x * Math.sin(t)) * 180) / Math.PI });
const START = { mode: 'off' as Mode, has: 'nobody' as Holder, ran: false, t: 0, robot: onPath(0) };
const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

/** Only one thing can have the drive. An auto that nobody cancels keeps it, and the sticks do nothing. */
export function WhoHasTheDrive(): JSX.Element {
  const [now, setNow] = useState(START);
  const [cancels, setCancels] = useState(false);
  const [stick, setStick] = useState({ x: 0, y: 0 });

  const step = (dt: number, push = stick) =>
    setNow((n) => {
      if (n.has === 'auto') return { ...n, t: n.t + dt * 0.9, robot: onPath(n.t + dt * 0.9) };
      if (n.has === 'sticks' && (push.x || push.y)) return { ...n, robot: { ...n.robot, x: clamp(n.robot.x + push.x * dt * 90, 22, 308), y: clamp(n.robot.y - push.y * dt * 90, 22, 110) } };
      return n;
    });
  const box = useFrames((dt) => now.has !== 'nobody' && step(dt));
  const push = (p: { x: number; y: number }) => {
    setStick(p);
    if (calm()) step(0.2, p);
  };
  const auto = () => setNow({ ...START, mode: 'auto', has: 'auto', ran: true });
  const teleop = () => setNow((n) => ({ ...n, mode: 'teleop', has: n.has === 'auto' && !cancels ? 'auto' : 'sticks' }));

  const stuck = now.mode === 'teleop' && now.has === 'auto';
  const say = {
    off: 'Switch to autonomous, then to teleop. Then try to drive with the stick.',
    auto: 'The auto has the drive, so the stick does nothing. That’s fine: drivers don’t drive in autonomous.',
    teleop: stuck
      ? 'It’s teleop, but nobody told the auto to stop. It still has the drive, and the driver can’t do anything.'
      : now.ran
        ? 'The auto was canceled. That freed the drive, so the sticks have it now.'
        : 'The sticks have the drive. No auto ever ran, so there was nothing to cancel.',
  }[now.mode];
  return (
    <Frame box={box}>
      <Choice<Mode> label="Robot mode" options={[['off', 'Disabled'], ['auto', 'Autonomous'], ['teleop', 'Teleop']]} value={now.mode} set={(mode) => mode !== now.mode && { off: () => setNow(START), auto, teleop }[mode]()} />
      <svg viewBox="0 0 330 232" className={s.art} role="group" aria-label="A robot following its autonomous path on a field, and the driver's stick. A line from the robot shows who has the drive: the auto or the sticks.">
        <rect x="2" y="2" width="326" height="128" rx="4" fill="#26282c" stroke={DIM} strokeWidth="2" />
        <ellipse cx={MID.x} cy={MID.y} rx={REACH.x} ry={REACH.y} fill="none" stroke={ORANGE} strokeWidth="2" strokeDasharray="5 6" opacity={now.has === 'auto' ? 1 : 0.35} />
        <Text x={MID.x} y={MID.y + 4} text="the auto’s path" middle />
        <RobotTop {...now.robot} size={13} />

        <Text x={4} y={154} text="Who has the drive?" />
        {(
          [
            ['auto', 'The auto', ORANGE],
            ['sticks', 'The sticks', BLUE],
          ] as const
        ).map(([who, name, color], i) => {
          const on = now.has === who;
          return (
            <g key={who} opacity={on ? 1 : 0.5}>
              <rect x="4" y={164 + i * 34} width="150" height="28" rx="6" fill={on ? (who === 'auto' ? '#6b3a26' : '#1c3f6b') : '#26282c'} stroke={on ? color : DIM} strokeWidth={on ? 3 : 2} />
              <Text x={14} y={182 + i * 34} text={name} bold={on} color={on ? '#fff' : INK} />
              {on && <Text x={144} y={182 + i * 34} text="✓" end color="#fff" />}
            </g>
          );
        })}
        <Stick x={258} y={180} r={32} at={stick} set={push} label="The driver's stick" release={() => setStick({ x: 0, y: 0 })} />
        <Text x={258} y={229} text="the driver’s stick" middle />
      </svg>
      <Check
        label="Teleop cancels the auto"
        on={cancels}
        set={(on) => {
          setCancels(on);
          setNow(START);
        }}
      />
      <p className={s.say} aria-live="polite">
        {say}
      </p>
    </Frame>
  );
}
