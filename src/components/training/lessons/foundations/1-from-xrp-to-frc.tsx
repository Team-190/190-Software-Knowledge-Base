import { useState, type JSX, type ReactNode } from 'react';
import { Arrow, BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { calm, Choice, Frame, useFrames } from '../Frame';
import s from '../lessons.module.css';

const Wheel = ({ x, y, turn, on }: { x: number; y: number; turn: number; on: boolean }): JSX.Element => (
  <g transform={`translate(${x} ${y}) rotate(${turn.toFixed(1)})`} stroke={on ? BLUE : INK} strokeWidth="2.5">
    <circle r="14" fill="#26282c" />
    <path d="M-14 0H14M0 -14V14" strokeWidth="1.5" />
  </g>
);

/** The same program on two robots. Cut the Wi-Fi, and you find out which computer it was running on. */
export function WhereItRuns(): JSX.Element {
  const [robot, setRobot] = useState<'xrp' | 'frc'>('xrp');
  const [cut, setCut] = useState(false);
  const [time, setTime] = useState(0);
  const [turn, setTurn] = useState(0);
  const box = useFrames((dt) => {
    setTime((t) => t + dt);
    if (!cut) setTurn((t) => t + dt * 160);
  });
  const xrp = robot === 'xrp';
  const program = (x: number) => (
    <g>
      <rect x={x} y="52" width="104" height="46" rx="6" fill="#1f7a53" stroke="#9be3c0" strokeWidth="2" />
      <Text x={x + 52} y={71} text="Your code" middle bold color="#fff" />
      {/* One dot per loop, far slower than the real 50 a second. */}
      {[0, 1, 2, 3, 4].map((i) => (
        <circle key={i} cx={x + 28 + i * 12} cy="85" r="4" fill={Math.floor(time * 5) % 5 === i ? '#fff' : '#12513a'} />
      ))}
    </g>
  );
  return (
    <Frame box={box}>
      <Choice<'xrp' | 'frc'> label="Robot" options={[['xrp', 'XRP'], ['frc', 'Competition robot']]} value={robot} set={setRobot} />
      <svg viewBox="0 0 330 206" className={s.art} role="img" aria-label="A laptop and a robot, joined by Wi-Fi. With an XRP, your code runs on the laptop, so cutting the Wi-Fi leaves the robot with nothing to do. On a competition robot, your code runs on the robot itself, and keeps running.">
        <Text x={64} y={16} text={xrp ? 'Laptop' : 'Driver station'} middle bold />
        <path d="M4 24H124V126H4Z" fill="#26282c" stroke={INK} strokeWidth="2.5" />
        <path d="M0 132H128" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        {xrp ? program(12) : <Text x={64} y={80} text="buttons, Enable" middle />}

        <Text x={266} y={16} text="Robot" middle bold />
        <rect x="206" y="24" width="120" height="102" rx="8" fill="#34373d" stroke={INK} strokeWidth="2.5" />
        {xrp ? <Text x={266} y={80} text="motors, sensors" middle /> : program(214)}
        <Wheel x={232} y={130} turn={turn} on={!cut} />
        <Wheel x={300} y={130} turn={turn} on={!cut} />

        {cut ? (
          <path d="M156 66l20 20m0-20-20 20" stroke={ORANGE} strokeWidth="4" strokeLinecap="round" />
        ) : (
          <g>
            <Arrow from={[136, 60]} to={[196, 60]} color={BLUE} />
            <Arrow from={[196, 92]} to={[136, 92]} color={GREEN} />
          </g>
        )}
        <Text x={165} y={46} text="Wi-Fi" middle />

        <Text x={4} y={170} text="To the robot:" color="#86b6ef" />
        <Text x={96} y={170} text={cut ? 'nothing' : xrp ? 'how fast to spin each motor' : 'buttons, and permission to move'} />
        <Text x={4} y={192} text="Back:" color="#9be3c0" />
        <Text x={96} y={192} text={cut ? 'nothing' : xrp ? 'what the sensors read' : 'numbers for you to look at'} />
      </svg>
      <Check label="Cut the Wi-Fi" on={cut} set={setCut} />
      <p className={s.say} aria-live="polite">
        {!cut
          ? xrp
            ? 'Your laptop does all the thinking. The robot just follows along.'
            : 'You copy your code onto the robot first. That’s called deploying. Then the robot does its own thinking.'
          : xrp
            ? 'Your code is still running, but on the laptop, where it can’t reach the robot.'
            : 'Your code is still running on the robot. It isn’t allowed to move, though: losing the driver station disables the motors, to keep people safe.'}
      </p>
    </Frame>
  );
}

/** Motors along the wire, in whatever order they were wired. */
const ALONG = [
  { x: 118, id: 7 },
  { x: 200, id: 3 },
  { x: 282, id: 12 },
];
const LONG = 1.3; // seconds for a message to pass everyone

/** Everything shares one wire, so a message reaches everyone. The number on it says who should act. */
export function OneWire(): JSX.Element {
  const [to, setTo] = useState<number>();
  const [t, setT] = useState(0);
  const [turn, setTurn] = useState(0);
  const [twins, setTwins] = useState(false);
  const box = useFrames((dt) => {
    if (to === undefined) return;
    setT((v) => v + dt);
    setTurn((v) => v + dt * 200);
  });
  const motors = ALONG.map((m) => ({ ...m, id: twins && m.id === 12 ? 7 : m.id }));
  const at = 40 + Math.min(1, t / LONG) * 276;
  const heard = (x: number) => to !== undefined && at >= x;
  const spinning = motors.filter((m) => m.id === to && heard(m.x));
  const done = to !== undefined && t >= LONG;
  const send = (id: number) => {
    setTo(id);
    setT(calm() ? LONG : 0);
  };
  let say: ReactNode = 'Pick a motor, and send it a message.';
  if (to !== undefined) say = !done ? 'Every motor sees the message go by.' : twins && to === 7 ? 'Two motors answered to the same number. Both move, and the robot can’t tell whose readings are whose.' : `Everyone heard it, but only motor ${to} acted. Where it sits on the wire doesn’t matter.`;
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 150" className={s.art} role="img" aria-label="A robot controller and three motors, all on one wire. The motors are numbered 7, 3 and 12. A message with a number on it passes every motor, and only the one with that number spins.">
        <path d="M40 112H318" stroke={DIM} strokeWidth="5" strokeLinecap="round" />
        <rect x="2" y="42" width="84" height="50" rx="6" fill="#1f7a53" stroke="#9be3c0" strokeWidth="2" />
        <Text x={44} y={71} text="SystemCore" middle bold color="#fff" />
        <path d="M40 92V112" stroke={DIM} strokeWidth="5" />
        {motors.map((m) => {
          const on = spinning.includes(m);
          return (
            <g key={m.x}>
              <path d={`M${m.x} 88V112`} stroke={DIM} strokeWidth="5" />
              <Wheel x={m.x} y={72} turn={on ? turn : 0} on={on} />
              <Text x={m.x} y={46} text={`ID ${m.id}`} middle bold color={on ? '#86b6ef' : INK} />
            </g>
          );
        })}
        {to !== undefined && !done && (
          <g>
            <rect x={at - 22} y="102" width="44" height="20" rx="10" fill={ORANGE} stroke="#fff" strokeWidth="1.5" />
            <Text x={at} y={116.5} text={`to ${to}`} middle bold color="#fff" />
          </g>
        )}
        <Text x={179} y={144} text="one shared wire: the CAN bus" middle />
      </svg>
      <div className={s.controls}>
        <span>Spin motor</span>
        {[...new Set(motors.map((m) => m.id))].sort((a, b) => a - b).map((id) => (
          <button key={id} type="button" onClick={() => send(id)}>
            {id}
          </button>
        ))}
        <Check
          label="Give two motors the same ID"
          on={twins}
          set={(v) => {
            setTwins(v);
            setTo(undefined);
          }}
        />
      </div>
      <p className={s.say} aria-live="polite">
        {say}
      </p>
    </Frame>
  );
}
