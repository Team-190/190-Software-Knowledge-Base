import { useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, GREEN, INK, ORANGE, RobotTop, Text } from '../../figure/art';
import { Choice, Frame } from '../Frame';
import s from '../lessons.module.css';

type Day = 'match' | 'home' | 'after';
const DAYS: Record<Day, { mode: string; real: string; color: string; world: string; say: string }> = {
  match: { mode: 'REAL', real: 'Yes', color: GREEN, world: 'the real robot', say: 'Real sensors send readings, and real motors do what the code says.' },
  home: { mode: 'SIM', real: 'No, a laptop', color: BLUE, world: 'a pretend robot', say: 'Math stands in for the robot. The code moves it, and it sends back made-up readings.' },
  after: { mode: 'REPLAY', real: 'No, a laptop', color: ORANGE, world: 'a log from a match', say: 'The readings are the real robot’s, from a match that’s over. Nothing moves now, so commands go nowhere.' },
};

/** The same code in three places. What changes is where readings come from, and whether anything listens to its commands. */
export function SameCodeThreePlaces({ real = 'V3_Horse', sim = 'V3_Horse_SIM' }: { /** The two robot types in RobotConfig. */ real?: string; sim?: string }): JSX.Element {
  const [day, setDay] = useState<Day>('match');
  const d = DAYS[day];
  return (
    <Frame>
      <Choice<Day> label="What's happening" options={[['match', 'Playing a match'], ['home', 'No robot around'], ['after', 'After the match']]} value={day} set={setDay} />
      <svg
        viewBox="0 0 330 226"
        className={s.art}
        role="img"
        aria-label="The robot code is the same every time. In a match, readings come from the real robot and commands go to its motors. Without a robot, both go to and from a pretend robot. After a match, readings come from a recorded log, and commands go nowhere."
      >
        <rect x="75" y="4" width="180" height="56" rx="8" fill="#34373d" stroke={INK} strokeWidth="2" />
        <Text x={165} y={24} text="the same robot code" middle />
        <text x="165" y="48" textAnchor="middle" fontSize="19" fontWeight="800" fill={d.color}>
          {d.mode}
        </text>

        <Arrow from={[118, 138]} to={[118, 66]} color={d.color} width={3.5} />
        <Text x={106} y={107} text="readings" end />
        {day === 'after' ? (
          <g>
            <path d="M212 66V96" stroke={DIM} strokeWidth="3.5" strokeDasharray="5 5" />
            <path d="M205 102l14 14m0-14-14 14" stroke={ORANGE} strokeWidth="3.5" strokeLinecap="round" />
          </g>
        ) : (
          <Arrow from={[212, 66]} to={[212, 138]} color={d.color} width={3.5} />
        )}
        <Text x={226} y={107} text="commands" />

        <rect x="55" y="144" width="220" height="78" rx="8" fill="#26282c" stroke={d.color} strokeWidth="2" strokeDasharray={day === 'home' ? '6 5' : undefined} />
        <Text x={165} y={163} text={d.world} middle bold color="#fff" />
        {day === 'after' ? (
          <g fill="none" strokeWidth="2">
            <path d="M80 212V172M80 212H250" stroke={DIM} />
            <path d="M82 208C102 206 104 180 122 180S150 196 166 194 188 178 206 178 226 188 248 186" stroke={ORANGE} />
            <path d="M82 198C112 200 120 206 146 204S196 196 248 202" stroke={INK} />
          </g>
        ) : (
          <RobotTop x={162} y={193} heading={0} />
        )}
      </svg>
      <table className={s.table}>
        <tbody>
          <tr>
            <th scope="row">Built for</th>
            <td>
              <code>{day === 'home' ? sim : real}</code>
            </td>
          </tr>
          <tr>
            <th scope="row">On real hardware?</th>
            <td>{d.real}</td>
          </tr>
        </tbody>
      </table>
      <p className={s.say} aria-live="polite">
        {d.say}
      </p>
    </Frame>
  );
}
