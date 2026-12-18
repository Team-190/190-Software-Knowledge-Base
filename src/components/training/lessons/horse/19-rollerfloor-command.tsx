import { useState, type JSX } from 'react';
import { BLUE, DIM, FUEL, INK, Text } from '../../figure/art';
import { calm, Frame, useFrames } from '../Frame';
import s from '../lessons.module.css';

type State = 'RUN' | 'STOP';
// One command's life, in seconds: travel from the button to the state, set it, then it's finished.
const ARRIVE = 1.1;
const GONE = 1.9;
const LOOP = 1; // how often periodic() is shown looking (really every 0.02 s)
const LOOK = 0.45; // the part of a loop spent reading the state; the rest is telling the motors
const MID = 200;
const FROM: Record<State, number> = { RUN: 136, STOP: 264 }; // under each button

const color = (state: State) => (state === 'RUN' ? '#1f7a53' : '#9c3b2e');

/** Press a button: it sends a command, which sets the state and is finished. periodic() keeps reading the state, so the floor keeps going. */
export function ButtonToFloor(): JSX.Element {
  const [state, setState] = useState<State>('STOP');
  const [command, setCommand] = useState<{ sets: State; age: number }>();
  const [loop, setLoop] = useState(0);
  const [floor, setFloor] = useState<State>('STOP'); // what the motors were last told
  const [moved, setMoved] = useState(0);
  const [pressed, setPressed] = useState(false);

  const press = (sets: State) => {
    setPressed(true);
    if (!calm()) return setCommand({ sets, age: 0 });
    setState(sets);
    setFloor(sets);
  };
  const box = useFrames((dt) => {
    if (command) {
      const age = command.age + dt;
      if (age >= ARRIVE) setState(command.sets);
      setCommand(age < GONE ? { ...command, age } : undefined);
    }
    if (loop + dt >= LOOP) setFloor(state);
    setLoop((loop + dt) % LOOP);
    if (floor === 'RUN') setMoved(moved + dt * 45);
  });

  const there = command ? Math.min(1, command.age / ARRIVE) : 0;
  const reading = loop < LOOK;
  const k = reading ? loop / LOOK : (loop - LOOK) / (LOOP - LOOK);
  const say = !pressed
    ? 'Press a button. periodic() is already reading the state, over and over.'
    : command
      ? there < 1
        ? `The button sent a command. Its whole job is to set the state to ${command.sets}.`
        : 'The state is set, so the command is finished.'
      : `No command is running. periodic() still reads ${state}, so the floor ${state === 'RUN' ? 'keeps moving' : 'stays still'}.`;
  return (
    <Frame box={box}>
      <div className={s.art}>
        <div className={s.pads}>
          <span>Buttons</span>
          {(['RUN', 'STOP'] as const).map((b) => (
            <button key={b} type="button" aria-label={`Press the ${b} button`} onClick={() => press(b)}>
              {b}
            </button>
          ))}
        </div>
        <svg
          viewBox="0 0 330 252"
          className={s.art}
          role="img"
          aria-label="Five layers, from top to bottom: buttons, command, state, periodic(), and the floor. Pressing a button sends a command down to the state. The command sets the state to RUN or STOP, and then it is finished and gone. periodic() reads the state every loop and tells the floor's motors what to do, so the floor keeps moving after the command has ended."
        >
          <g fill="none" stroke={DIM} strokeWidth="2">
            <path d={`M${FROM.RUN} 0L${MID} 76M${FROM.STOP} 0L${MID} 76`} />
            <path d={`M${MID} 110V144M${MID} 176V208`} strokeDasharray="3 4" />
          </g>
          <Text x={4} y={38} text="Command" />
          <Text x={4} y={98} text="State" />
          <Text x={4} y={157} text="Every loop," />
          <Text x={4} y={171} text="forever" />
          <Text x={4} y={232} text="Floor" />

          <rect x={MID - 44} y="76" width="88" height="34" rx="5" fill={color(state)} stroke="#fff" strokeWidth={command && there === 1 ? 4 : 2} />
          <text x={MID} y="99" textAnchor="middle" fontSize="18" fontWeight="800" fill="#fff">
            {state}
          </text>

          {command && (
            <g transform={`translate(${FROM[command.sets] + (MID - FROM[command.sets]) * there * 0.75} ${14 + 34 * there})`} opacity={1 - Math.max(0, command.age - ARRIVE - 0.3) / (GONE - ARRIVE - 0.3)}>
              <rect x="-48" y="-12" width="96" height="24" rx="12" fill={color(command.sets)} stroke="#fff" strokeWidth="1.5" />
              <text y="4.5" textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff">
                {there < 1 ? `set to ${command.sets}` : 'finished ✓'}
              </text>
            </g>
          )}

          <rect x={MID - 56} y="144" width="112" height="32" rx="6" fill="#26282c" stroke={BLUE} strokeWidth="2.5" />
          <text x={MID} y="165" textAnchor="middle" fontSize="14" fontWeight="700" fill="#fff" fontFamily="var(--ifm-font-family-monospace)">
            periodic()
          </text>
          <circle cx={MID} cy={reading ? 112 + k * 32 : 176 + k * 32} r="5" fill={color(state)} stroke="#fff" strokeWidth="1.5" />

          <svg x="76" y="202" width="248" height="50" viewBox="0 0 248 50">
            {Array.from({ length: 5 }, (_, i) => (
              <circle key={i} cx={((i * 54 + moved) % 270) - 10} cy="17" r="9" fill={FUEL} />
            ))}
            <g stroke={floor === 'RUN' ? BLUE : INK} strokeWidth="2" fill="#26282c">
              {Array.from({ length: 15 }, (_, i) => (
                <g key={i} transform={`translate(${12 + i * 16} 34) rotate(${moved * 8})`}>
                  <circle r="7" />
                  <path d="M0 0V-6" />
                </g>
              ))}
            </g>
          </svg>
        </svg>
      </div>
      <p className={s.say} aria-live="polite">
        {say}
      </p>
    </Frame>
  );
}
