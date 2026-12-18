import { useState, type JSX } from 'react';
import { BLUE, RobotTop } from '../../figure/art';
import { Choice, Frame, Say, useFrames } from '../Frame';
import { deg, HalfField, line, mirrored, mx, my } from '../horse/map';
import s from '../lessons.module.css';
import { Parts } from '../parts';
import { DOOMSPIRAL, when, type Timed } from '../rebuilt_2026/routes';

const { ANTI_BUCKS, ANTI_BUCKS_CROSSES, CLIMB, DEPOT_1, DEPOT_2, SIMPLE_CROSSES, V1_SIMPLE } = DOOMSPIRAL;
const other = (r: Timed): Timed => ({ ...r, ...mirrored(r) });
const MENU: Record<string, Timed[]> = {
  'Left Trench Simple': [V1_SIMPLE],
  'Left Trench Anti Bucks': [ANTI_BUCKS],
  'Right Trench Simple': [other(V1_SIMPLE)],
  'Right Trench Anti Bucks': [other(ANTI_BUCKS)],
  'Depot And Back Hub': [DEPOT_1, DEPOT_2],
  Climb: [CLIMB],
  'Left Trench Simple Crosses': [SIMPLE_CROSSES],
  'Right Trench Simple Crosses': [other(SIMPLE_CROSSES)],
  'Left Trench Anti Bucks Crosses': [ANTI_BUCKS_CROSSES],
  'Right Trench Anti Bucks Crosses': [other(ANTI_BUCKS_CROSSES)],
};
/** Picking an auto only gets it ready. It waits until autonomous makes its routine active. */
export function PickThenWait(): JSX.Element {
  const [auto, setAuto] = useState('Left Trench Simple');
  const [on, setOn] = useState<'off' | 'auto'>('off');
  const [t, setT] = useState(0);
  const routes = MENU[auto];
  const total = routes.reduce((sum, r) => sum + r.seconds, 0);
  const box = useFrames((dt) => on === 'auto' && t < total && setT(Math.min(total, t + dt)));
  const second = t > routes[0].seconds && routes[1];
  const robot = second ? when(second, t - routes[0].seconds) : when(routes[0], t);
  return (
    <Frame box={box}>
      <label className={s.controls}>
        <span>Autonomous Modes</span>
        <select
          value={auto}
          onChange={(e) => {
            setAuto(e.target.value);
            setOn('off');
            setT(0);
          }}
          style={{ font: 'inherit', padding: '0.3rem 0.5rem', borderRadius: 6, background: '#1a1a1a', color: '#fff', border: '1px solid #ffffff55' }}
        >
          {Object.keys(MENU).map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      <HalfField aria-label={`The route that ${auto} drives on the blue half of the field.`}>
        {routes.map((r, i) => (
          <path key={i} d={line(r.points)} fill="none" stroke={BLUE} strokeWidth="3" strokeDasharray={i ? '7 5' : undefined} />
        ))}
        <RobotTop x={mx(robot.x)} y={my(robot.y)} heading={deg(robot.heading)} size={14} />
      </HalfField>
      <div className={s.controls}>
        <span>Driver Station:</span>
        <Choice<'off' | 'auto'>
          label="Driver Station"
          options={[['off', 'Disabled'], ['auto', 'Autonomous']]}
          value={on}
          set={(v) => {
            setOn(v);
            setT(0);
          }}
        />
      </div>
      <svg viewBox="0 0 330 110" className={s.art} role="img" aria-label="What happened when the auto was picked, and what waits for autonomous.">
        <Parts
          rows={[
            { name: 'Gains and preview', does: 'set when you picked it', is: 'good' },
            { name: 'routine.active()', does: on === 'auto' ? 'true' : 'false', is: on === 'auto' ? 'good' : 'off' },
            { name: 'Your sequence', does: on === 'auto' ? 'running' : 'waiting', is: on === 'auto' ? 'on' : 'off' },
          ]}
        />
      </svg>
      <Say>{on === 'auto' ? 'The routine became active, so its trigger started your sequence.' : 'It’s picked, and nothing moves. Switch to Autonomous.'}</Say>
    </Frame>
  );
}
