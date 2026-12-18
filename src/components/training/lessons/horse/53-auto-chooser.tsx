import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, INK, ORANGE, RobotTop, Text } from '../../figure/art';
import { Choice, Frame } from '../Frame';
import s from '../lessons.module.css';
import { deg, HalfField, line, mirrored, mx, my, PATHS, type Route } from './map';

const { BACK_UP_SHOOT: BACK, DOUBLE_DIP_1: ONE, DOUBLE_DIP_2_CHEESY: CHEESY, DOUBLE_DIP_2_OUTLIERS: OUTLIERS } = PATHS;
/** What's on the dashboard's menu, and the paths each choice drives. */
export type Menu = Record<string, Route[]>;
const MENU: Menu = {
  'Do Nothing': [],
  'Back up and shoot': [BACK],
  'Left Cheesy': [ONE, CHEESY],
  'Right Cheesy': [ONE, CHEESY].map(mirrored),
  'Left Outliers': [ONE, OUTLIERS],
  'Right Outliers': [ONE, OUTLIERS].map(mirrored),
};

/** The menu the drive team sees, and what a path does with a name nobody registered in time. */
export function PickAnAuto({ menu = MENU, start: first = 'Left Cheesy', names = 'INTAKE' }: { menu?: Menu; start?: string; /** The named command to color. */ names?: string }): JSX.Element {
  const [auto, setAuto] = useState(first);
  const [order, setOrder] = useState<'after' | 'before'>('after');
  const routes = menu[auto];
  const start = routes[0]?.points[0];
  const known = order === 'before';
  const marks = routes.flatMap((r, k) => r.events.map((e) => ({ key: `${k}${e.name}`, name: e.name, at: r.points.find((p) => p.far >= e.from)! })));
  const say = !start
    ? 'The robot sits still. That’s the safe choice if nobody picks anything.'
    : !marks.length
      ? 'This path has no named commands, so the order doesn’t matter here.'
      : known
        ? 'Each circle is a named command. The path asks for one by name, finds it, and runs it.'
        : 'The autos load first and ask for their commands, but nobody has registered them yet. The robot drives the whole path and does nothing else.';
  return (
    <Frame>
      <label className={s.controls}>
        <span>Autonomous Modes</span>
        <select value={auto} onChange={(e) => setAuto(e.target.value)} style={{ font: 'inherit', padding: '0.3rem 0.5rem', borderRadius: 6, background: '#1a1a1a', color: '#fff', border: '1px solid #ffffff55' }}>
          {Object.keys(menu).map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      <HalfField aria-label={`The path that ${auto} drives on the blue half of the field, with a circle wherever it asks for a named command.`}>
        {routes.map((r, k) => (
          <path key={k} d={line(r.points)} fill="none" stroke={BLUE} strokeWidth="3" opacity={k ? 0.5 : 1} strokeDasharray={k ? '7 5' : undefined} />
        ))}
        {marks.map((m) => (
          <circle key={m.key} cx={mx(m.at.x)} cy={my(m.at.y)} r="8" fill={known ? (m.name === names ? GREEN : '#34373d') : '#26282c'} stroke={known ? '#fff' : ORANGE} strokeWidth="2.5" strokeDasharray={known ? undefined : '3 3'} />
        ))}
        {start && <RobotTop x={mx(start.x)} y={my(start.y)} heading={deg(start.heading)} size={14} />}
        {start && <Text x={mx(start.x)} y={my(start.y) + (start.y > 6 ? 34 : start.y < 2 ? -24 : 36)} text="start" middle bold />}
        {marks.length > 0 && <Text x={14} y={start!.y > 4 ? 300 : 18} text={known ? `green: ${names} · gray: the others` : 'empty circles: name not found'} color={known ? INK : ORANGE} />}
        {!start && <Text x={165} y={250} text="Do Nothing" middle color={DIM} />}
      </HalfField>
      <div className={s.controls}>
        <span>Register the names:</span>
        <Choice<'after' | 'before'> label="When the names are registered" options={[['after', 'After the autos'], ['before', 'Before the autos']]} value={order} set={setOrder} />
      </div>
      <p className={s.say} aria-live="polite">
        {say}
      </p>
    </Frame>
  );
}
