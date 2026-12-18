import { useState, type JSX } from 'react';
import { GREEN, ORANGE } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';
import { Timeline } from '../timeline';

const DRIVE = 2;
/** An auto drives to its shot with the shooter put away. If the turret aims on the way, the shot goes sooner. */
export function AimOnTheWay(): JSX.Element {
  const [early, setEarly] = useState(false);
  const [turn, setTurn] = useState(220);
  const aim = 0.2 + turn / 200;
  const wheel = 0.7;
  const turret = early ? aim : DRIVE + aim;
  const go = Math.max(DRIVE + wheel, turret);
  return (
    <Frame>
      <Timeline
        aria-label="An auto as a timeline. The robot drives, then scores. If the turret waits until it scores to turn, the shot waits for it. If it already aims while stowed, it's ready before the robot arrives."
        seconds={4}
        start="Auto starts"
        marks={[{ at: go, text: `shoots at ${go.toFixed(1)} s`, color: early ? GREEN : ORANGE }]}
        rows={[
          { name: 'Shooter state', bars: [{ from: 0, to: DRIVE, text: 'STOW, driving', idle: true }, { from: DRIVE, to: 4, text: 'SCORE' }] },
          { name: 'Turret', bars: early ? [{ from: 0, to: aim, text: 'turning' }, { from: aim, to: 4, text: 'stays on the hub', color: GREEN }] : [{ from: 0, to: DRIVE, text: 'waiting', idle: true }, { from: DRIVE, to: turret, text: 'turning' }, { from: turret, to: 4, color: GREEN, text: 'on the hub' }] },
          { name: 'Flywheel', bars: [{ from: DRIVE, to: DRIVE + wheel, text: 'speeding up' }, { from: DRIVE + wheel, to: 4, color: GREEN, text: 'ready' }] },
        ]}
      />
      <Slide name="Turret must turn" min={20} max={280} step={10} value={turn} set={setTurn} says={`${turn}°`} />
      <div className={s.controls}>
        <Check label="Aim while stowed" on={early} set={setEarly} />
      </div>
      <Say>{early ? 'The turret got there while the robot was driving. Now only the flywheel decides.' : go > DRIVE + wheel ? 'The flywheel is ready, but the shot waits for the turret.' : 'A small turn is quick anyway. Try a bigger one.'}</Say>
    </Frame>
  );
}
