import { useMemo, useState, type JSX } from 'react';
import { BLUE, DIM, FUEL, INK, ORANGE, RobotTop, Text } from '../../figure/art';
import { simulate } from '../../model/plant';
import Bench, { Check, sampleAt } from '../../simulator/Bench';
import sim from '../../simulator/simulator.module.css';
import { Frame } from '../Frame';
import s from '../lessons.module.css';

const SECONDS = 5.2;
/** When the driver holds the bumper. In between they turn and drive away. */
const FIRST: [number, number] = [0.4, 1.9];
const AGAIN = 3.2;
const held = (t: number) => (t >= FIRST[0] && t < FIRST[1]) || t >= AGAIN;
const ROBOT = { kS: 5, kV: 1, kA: 0.12, lag: 0.02 };
const HUB: [number, number] = [165, 66];
/** Where the robot is: it drives around to the other side of the hub while the bumper is up. */
const spot = (t: number): [number, number] => {
  const k = Math.max(0, Math.min(1, (t - FIRST[1]) / (AGAIN - FIRST[1])));
  const e = k * k * (3 - 2 * k);
  const bend = (a: number, b: number, c: number) => (1 - e) ** 2 * a + 2 * e * (1 - e) * b + e * e * c;
  return [bend(60, 250, 268), bend(112, 150, 26)];
};
/** Which way the shooter has to point. It's on the robot's back, so the nose points the other way. */
const toHub = (t: number) => (Math.atan2(spot(t)[1] - HUB[1], HUB[0] - spot(t)[0]) * 180) / Math.PI;

/** Aim, let go, drive away, aim again. Without a reset, the second press picks up the old plan where it stopped. */
export function PressAgain(): JSX.Element {
  const [resets, setResets] = useState(false);
  const run = useMemo(
    () => simulate({ plant: ROBOT, limit: 360, gains: { kS: 5, kV: 1, kA: 0.1, kP: 7, kD: 0.2 }, seconds: SECONDS, of: 'position', goal: toHub, profile: { velocity: 200, acceleration: 600 }, on: held, resets, hand: (t) => (t < FIRST[0] ? 0 : t > FIRST[1] + 0.1 && t < AGAIN - 0.2 ? -130 : 0) }),
    [resets],
  );
  const plots = useMemo(() => {
    const hold = [FIRST, [AGAIN, SECONDS]] as [number, number][];
    return [
      {
        label: 'Which way the plan and the shooter point',
        min: -190,
        max: 80,
        height: 170,
        bands: [{ name: 'Bumper', points: [[0, false], [FIRST[0], true], [FIRST[1], false], [AGAIN, true]] as [number, boolean][] }],
        series: [
          ...hold.map(([from, to], i) => ({ name: i ? 'Plan, second press' : 'Plan', unit: '°', goal: true, unlisted: i > 0, points: run.filter((x) => x.t >= from && x.t < to).map((x) => [x.t, x.goal] as [number, number]) })),
          { name: 'Shooter', unit: '°', points: run.map((x) => [x.t, x.value] as [number, number]) },
        ],
      },
    ];
  }, [run]);
  return (
    <Frame caption={resets ? 'Each press starts a new plan from where the robot is now, so it turns straight to the hub.' : 'The second press picks up the old plan, which is still at the old angle. The robot swings the wrong way to get back to it.'}>
      <div className={s.full}>
        <Bench
          wide
          seconds={SECONDS}
          run={resets}
          plots={plots}
          say={(t) => (held(t) ? 'bumper held' : t < FIRST[0] ? 'not aiming' : 'driver turns away')}
          draw={(t) => {
            const now = sampleAt(run, t, SECONDS);
            const [x, y] = spot(t);
            const on = held(t);
            return (
              <svg viewBox="0 0 330 140" className={sim.scene} role="img" aria-label="The robot and the hub from above. The robot aims its shooter, which is on its back, at the hub while the bumper is held, drives off and turns away, then aims again from its new place.">
                <rect x={HUB[0] - 16} y={HUB[1] - 16} width="32" height="32" fill="#34373d" stroke={BLUE} strokeWidth="2.5" />
                <Text x={HUB[0]} y={HUB[1] + 4} text="hub" middle />
                {on && <path d={`M${x} ${y}L${HUB.join(' ')}`} stroke={DIM} strokeWidth="1.5" strokeDasharray="3 5" />}
                {on && <path d={`M${x} ${y}l${62 * Math.cos((now.goal * Math.PI) / 180)} ${-62 * Math.sin((now.goal * Math.PI) / 180)}`} stroke={ORANGE} strokeWidth="2.5" strokeDasharray="5 5" />}
                <RobotTop x={x} y={y} heading={now.value + 180} size={15} />
                <path d={`M${x + 17 * Math.cos((now.value * Math.PI) / 180)} ${y - 17 * Math.sin((now.value * Math.PI) / 180)}l${9 * Math.cos((now.value * Math.PI) / 180)} ${-9 * Math.sin((now.value * Math.PI) / 180)}`} stroke={FUEL} strokeWidth="6" />
                <Text x={322} y={132} text="yellow: the shooter, on the back" end />
                <rect x="4" y="6" width="110" height="24" rx="12" fill={on ? '#1c5cab' : '#2b2d31'} stroke={on ? '#86b6ef' : DIM} />
                <Text x={59} y={22} text={on ? 'bumper held' : 'bumper up'} middle bold color={on ? '#fff' : INK} />
              </svg>
            );
          }}
        >
          <Check label="Start over on each press" on={resets} set={setResets} />
        </Bench>
      </div>
    </Frame>
  );
}
