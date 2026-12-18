import { useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, useFrames } from '../Frame';
import s from '../lessons.module.css';

const TREE = [
  ['Main', 0, 'Main.java', 'starts the robot'],
  ['Robot', 1, 'Robot.java', 'logging, then hands off'],
  ['Container', 1, 'RobotContainer.java', 'builds and connects parts'],
  ['Constants', 1, 'Constants.java', 'numbers for the whole robot'],
  ['Mechanism', 1, 'subsystems/arm/', 'one folder per mechanism'],
  ['Commands', 1, 'commands/', 'jobs that use several'],
  ['Vendor', 0, 'vendordeps/', 'other companies’ libraries'],
] as const;
type Place = (typeof TREE)[number][0];
const JOBS: { want: string; go: Place[]; say: string }[] = [
  { want: 'Use a different button', go: ['Container'], say: 'RobotContainer is where buttons meet commands. The mechanism itself doesn’t know which button it is.' },
  { want: 'Change how the arm moves', go: ['Mechanism'], say: 'Everything about the arm is in the arm’s folder, even its constants.' },
  { want: 'Add a new mechanism', go: ['Mechanism', 'Container'], say: 'Two places: a new folder for the mechanism, and a line in RobotContainer that builds it. Forget the second one and nothing happens.' },
  { want: 'Use two mechanisms at once', go: ['Commands'], say: 'It doesn’t belong to either mechanism, so it gets its own place.' },
  { want: 'Replay a log', go: ['Constants'], say: 'The mode is picked in Constants. Everything else asks it.' },
  { want: 'Save logs somewhere else', go: ['Robot'], say: 'Logging is set up before anything else, so nothing gets missed.' },
  { want: 'Use a new brand of motor', go: ['Vendor'], say: 'The company’s file goes in here, and its code becomes yours to call.' },
];

/** A map from what you want to change to the file you'd open. */
export function WhichFile(): JSX.Element {
  const [at, setAt] = useState(0);
  const job = JOBS[at];
  return (
    <Frame>
      <div className={s.controls} role="group" aria-label="What do you want to change?">
        {JOBS.map((j, i) => (
          <button key={j.want} type="button" aria-pressed={i === at} onClick={() => setAt(i)} style={i === at ? { background: '#1c5cab', borderColor: '#86b6ef' } : undefined}>
            {j.want}
          </button>
        ))}
      </div>
      <svg viewBox="0 0 330 222" className={s.art} role="img" aria-label={`The project’s files. To ${job.want.toLowerCase()}, open ${job.go.map((g) => TREE.find(([k]) => k === g)![2]).join(' and ')}.`}>
        <path d="M14 34V184M14 64H26M14 94H26M14 124H26M14 154H26M14 184H26" stroke={DIM} strokeWidth="1.5" fill="none" />
        {TREE.map(([key, deep, name, what], i) => {
          const on = job.go.includes(key);
          const y = 4 + i * 30 + (key === 'Vendor' ? 6 : 0);
          return (
            <g key={key}>
              <rect x={deep * 24 + 2} y={y} width={326 - deep * 24} height="26" rx="5" fill={on ? '#1c5cab' : '#26282c'} stroke={on ? '#fff' : '#ffffff2e'} strokeWidth={on ? 2 : 1} />
              <text x={deep * 24 + 10} y={y + 17.5} fontSize="12" fontWeight="600" fontFamily="var(--ifm-font-family-monospace)" fill={on ? '#fff' : INK}>
                {name}
              </text>
              <text x={320} y={y + 17.5} fontSize="11" textAnchor="end" fill={on ? '#fff' : '#a9abb0'}>
                {what}
              </text>
            </g>
          );
        })}
      </svg>
      <p className={s.say} aria-live="polite">
        {job.say}
      </p>
    </Frame>
  );
}

type Mode = 'REAL' | 'SIM' | 'REPLAY';
const MODES: Record<Mode, { color: string; from: string; note: string; file?: string; live: boolean; say: string }> = {
  REAL: { color: GREEN, from: 'Sensors', note: 'on the robot', file: 'log file', live: true, say: 'Everything gets saved to a USB stick on the robot. You can also watch live.' },
  SIM: { color: BLUE, from: 'Physics', note: 'math, no robot', live: true, say: 'You can watch live, but no file is saved. Run it again if you want to see it again.' },
  REPLAY: { color: ORANGE, from: 'Old log file', note: 'from a match', file: 'new log file', live: false, say: 'The old log goes in, and a second log comes out, so you can compare them. It runs as fast as your laptop can, not in real time.' },
};

/** What goes into the code and what comes out, in each mode. The middle never changes. */
export function InAndOut(): JSX.Element {
  const [mode, setMode] = useState<Mode>('REAL');
  const [t, setT] = useState(0.5);
  const m = MODES[mode];
  const box = useFrames((dt) => setT((v) => v + dt * (mode === 'REPLAY' ? 2.6 : 0.7)));
  const dots = (from: [number, number], to: [number, number], off = 0) =>
    [0].map((o) => {
      const at = (t + o + off) % 1;
      return <circle key={o} cx={from[0] + (to[0] - from[0]) * at} cy={from[1] + (to[1] - from[1]) * at} r="4.5" fill="#fff" stroke={m.color} strokeWidth="2" />;
    });
  const out = (y: number, name: string, note: string, on: boolean) => (
    <g opacity={on ? 1 : 0.3}>
      <rect x="240" y={y} width="88" height="46" rx="7" fill="#26282c" stroke={on ? m.color : DIM} strokeWidth="2" strokeDasharray={on ? undefined : '5 5'} />
      <Text x={284} y={y + 20} text={on ? name : 'nothing'} middle bold color="#fff" />
      {on && <Text x={284} y={y + 36} text={note} middle />}
    </g>
  );
  return (
    <Frame box={box}>
      <Choice<Mode> label="Mode" code options={[['REAL', 'REAL'], ['SIM', 'SIM'], ['REPLAY', 'REPLAY']]} value={mode} set={setMode} />
      <svg viewBox="0 0 330 148" className={s.art} role="img" aria-label="What goes in and what comes out in each mode. REAL: sensors in, a log file and a live view out. SIM: physics in, a live view out. REPLAY: an old log file in, a new log file out.">
        <Text x={47} y={14} text="in" middle />
        <Text x={284} y={14} text="out" middle />
        <rect x="2" y="54" width="90" height="46" rx="7" fill="#26282c" stroke={m.color} strokeWidth="2" />
        <Text x={47} y={74} text={m.from} middle bold color="#fff" />
        <Text x={47} y={90} text={m.note} middle />
        <Arrow from={[94, 77]} to={[128, 77]} color={m.color} />
        <rect x="132" y="50" width="64" height="54" rx="7" fill="#34373d" stroke={INK} strokeWidth="2" />
        <Text x={164} y={74} text="the same" middle />
        <Text x={164} y={90} text="code" middle />
        {m.file && <Arrow from={[198, 66]} to={[236, 46]} color={m.color} />}
        {m.live && <Arrow from={[198, 88]} to={[236, 110]} color={m.color} />}
        {out(22, m.file ?? '', mode === 'REAL' ? 'USB stick' : 'on your laptop', !!m.file)}
        {out(88, 'live view', 'on your laptop', m.live)}
        {dots([94, 77], [128, 77])}
        {m.file && dots([198, 66], [236, 46], 0.25)}
        {m.live && dots([198, 88], [236, 110], 0.25)}
      </svg>
      <p className={s.say} aria-live="polite">
        {m.say}
      </p>
    </Frame>
  );
}
