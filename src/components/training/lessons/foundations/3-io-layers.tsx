import { useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Choice, Frame } from '../Frame';
import s from '../lessons.module.css';

type Mode = 'REAL' | 'SIM' | 'REPLAY';
const PLUGS: Record<Mode, { title: string; note: string; color: string }> = {
  REAL: { title: 'Real motor', note: 'spins for real', color: GREEN },
  SIM: { title: 'Physics sim', note: 'works out the speed', color: BLUE },
  REPLAY: { title: 'Nothing', note: 'every method is empty', color: ORANGE },
};
const FROM_LOG = 105; // what the roller did in the recorded match

/** The roller always reads its inputs. In a replay the log fills them in, and the motor end is empty. */
export function WhichWay(): JSX.Element {
  const [mode, setMode] = useState<Mode>('SIM');
  const [volts, setVolts] = useState(8);
  const [cheat, setCheat] = useState(false);
  const p = PLUGS[mode];
  const replay = mode === 'REPLAY';
  const inputs = replay ? FROM_LOG : Math.round(volts * 17.5);
  const reads = cheat ? (mode === 'REAL' ? inputs : 0) : inputs;
  const wrong = reads !== inputs;
  return (
    <Frame>
      <Choice<Mode> label="Mode" code options={[['REAL', 'REAL'], ['SIM', 'SIM'], ['REPLAY', 'REPLAY']]} value={mode} set={setMode} />
      <svg viewBox="0 0 330 262" className={s.art} role="img" aria-label="The roller sends volts down to whatever is plugged in, and reads its speed from its inputs. For real and in simulation, the plug fills in the inputs, and they get saved to the log. In a replay, nothing is plugged in, and the log fills in the inputs.">
        <rect x="4" y="4" width="200" height="58" rx="8" fill="#34373d" stroke={INK} strokeWidth="2" />
        <Text x={104} y={24} text="Roller" middle bold color="#fff" />
        <Text x={104} y={46} text={`thinks it’s going ${reads} rad/s`} middle bold color={wrong ? ORANGE : INK} />

        {/* Volts, down */}
        {replay ? (
          <g>
            <path d="M40 66V150" stroke={DIM} strokeWidth="3" strokeDasharray="5 5" />
            <path d="M33 156l14 14m0-14-14 14" stroke={ORANGE} strokeWidth="3.5" strokeLinecap="round" />
          </g>
        ) : (
          <Arrow from={[40, 66]} to={[40, 178]} color={INK} width={3} />
        )}
        <Text x={50} y={102} text={`${volts} V`} bold />

        {/* Inputs, in the middle */}
        <rect x="100" y="98" width="104" height="44" rx="7" fill="#26282c" stroke={p.color} strokeWidth="2.5" />
        <Text x={152} y={116} text="inputs" middle />
        <Text x={152} y={133} text={`${inputs} rad/s`} middle bold color="#fff" />
        {!cheat && <Arrow from={[152, 96]} to={[152, 67]} color={p.color} width={3} />}
        {!replay && <Arrow from={[152, 178]} to={[152, 147]} color={p.color} width={3} />}

        {/* The log */}
        <path d="M252 88H312L324 100V152H252Z" fill="#3c3a2a" stroke="#d9a514" strokeWidth="2" strokeLinejoin="round" />
        <Text x={288} y={112} text="Log" middle bold color="#fff" />
        <Text x={288} y={130} text={replay ? 'a match' : mode === 'REAL' ? 'saved' : 'live only'} middle />
        <Arrow from={replay ? [248, 120] : [208, 120]} to={replay ? [209, 120] : [247, 120]} color="#d9a514" width={3.5} />
        <Text x={324} y={81} text={replay ? 'fills in inputs' : 'copies inputs'} end color="#e8c860" />

        {/* What's plugged in */}
        <path d={`M4 184H80V174H124V184H204V232H4Z`} fill="#26282c" stroke={p.color} strokeWidth="2.5" strokeLinejoin="round" strokeDasharray={replay ? '6 5' : undefined} />
        <Text x={104} y={204} text={p.title} middle bold color="#fff" />
        <Text x={104} y={221} text={p.note} middle />
        <Text x={4} y={255} text="plugged into RollerIO" />
        {cheat && (
          <g>
            <path d="M204 208H226V33" stroke={wrong ? ORANGE : INK} strokeWidth="3" strokeDasharray="5 5" fill="none" />
            <Arrow from={[226, 33]} to={[208, 33]} color={wrong ? ORANGE : INK} width={3} />
            <Text x={236} y={212} text="the shortcut" color={wrong ? ORANGE : INK} />
          </g>
        )}
      </svg>
      <label className={s.slide}>
        <span>Volts</span>
        <input type="range" min={0} max={12} step={1} value={volts} onChange={(e) => setVolts(Number(e.target.value))} aria-valuetext={`${volts} volts`} />
        <span className={s.reading}>{volts} V</span>
      </label>
      <Check label="Read the real motor directly, not the inputs" on={cheat} set={setCheat} />
      <p className={s.say} aria-live="polite">
        {wrong
          ? `There’s no real motor here, so the shortcut always reads 0. ${replay ? 'The log knew the answer, but nobody asked it.' : 'It would only work on the robot.'}`
          : cheat
            ? 'It works on the robot. Now try the other two modes.'
            : replay
              ? 'Change the volts: the speed stays what it was in the match. The past already happened.'
              : 'More volts, more speed. Every number also goes to the log.'}
      </p>
    </Frame>
  );
}
