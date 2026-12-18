import { useState, type JSX } from 'react';
import { Choice, Frame } from '../Frame';
import s from '../lessons.module.css';

type Part = 'static' | 'back' | 'name' | 'in';
type Line = { label: string; on: string; docs: Partial<Record<Part, string>>; code: [string, Part?][]; say: Record<Part, string> };
const LINES: Record<string, Line> = {
  degrees: {
    label: 'fromDegrees',
    on: 'Rotation2d',
    docs: { static: 'static', back: 'Rotation2d', name: 'fromDegrees', in: 'double degrees' },
    code: [['Rotation2d', 'back'], [' turn = '], ['Rotation2d', 'static'], ['.'], ['fromDegrees', 'name'], ['('], ['90', 'in'], [');']],
    say: {
      static: 'static: you don’t need an object first. Write the class’s name, then a dot.',
      back: 'What you get back. Here it’s a Rotation2d, so that’s what you can store it in.',
      name: 'The method’s name. Copy it exactly, capitals too.',
      in: 'What you hand over: one number. Its name tells you the unit, so 90 and not π/2.',
    },
  },
  times: {
    label: 'times',
    on: 'Translation2d',
    docs: { back: 'Translation2d', name: 'times', in: 'double scalar' },
    code: [['Translation2d', 'back'], [' half = '], ['push', 'static'], ['.'], ['times', 'name'], ['('], ['0.5', 'in'], [');']],
    say: {
      static: 'There’s no static here, so you need a Translation2d to call it on. This one is named push.',
      back: 'You get a new Translation2d back. The old one doesn’t change, so if you don’t store the answer, it’s gone.',
      name: 'The method’s name, after the dot.',
      in: 'What you hand over: one number to multiply by.',
    },
  },
  alliance: {
    label: 'getAlliance',
    on: 'MatchState',
    docs: { static: 'static', back: 'Optional<Alliance>', name: 'getAlliance', in: '' },
    code: [['Alliance', 'back'], [' ours = '], ['MatchState', 'static'], ['.'], ['getAlliance', 'name'], ['('], ['', 'in'], [')'], ['.orElse(Alliance.BLUE)', 'back'], [';']],
    say: {
      static: 'static: call it on the class, MatchState.',
      back: 'Optional means maybe. Before a match, nobody has picked an alliance yet. orElse says what to use when there’s nothing inside.',
      name: 'The method’s name, after the dot.',
      in: 'Empty parentheses: it doesn’t need anything from you. You still have to write them.',
    },
  },
};
const PARTS: [Part, string, string][] = [
  ['static', 'Who you ask', '#c9a0f0'],
  ['back', 'What comes back', '#86b6ef'],
  ['name', 'Its name', '#9be3c0'],
  ['in', 'What goes in', '#f0b27a'],
];
const COLOR = Object.fromEntries(PARTS.map(([p, , c]) => [p, c])) as Record<Part, string>;

/** Every part of a line in the docs, matched by color to the part of your code it turns into. */
export function ReadTheLine(): JSX.Element {
  const [which, setWhich] = useState('degrees');
  const [part, setPart] = useState<Part>('back');
  const line = LINES[which];
  const look = (p?: Part) => ({ display: p ? ('inline-block' as const) : undefined, lineHeight: p ? 1.5 : undefined, color: p ? COLOR[p] : undefined, fontWeight: p ? 700 : undefined, borderRadius: 4, padding: p ? '0.1em 0.15em' : undefined, margin: p ? '0 0.1em' : undefined, outline: p && p === part ? `2px solid ${COLOR[p]}` : undefined, background: p && p === part ? '#ffffff1c' : undefined });
  const row = { width: '100%', margin: 0, padding: '0.7rem 0.8rem', borderRadius: 8, background: '#17181b', fontFamily: 'var(--ifm-font-family-monospace)', fontSize: '0.92rem', lineHeight: 1.9, overflowWrap: 'anywhere' } as const;
  return (
    <Frame>
      <Choice label="Method" code options={Object.entries(LINES).map(([k, l]) => [k, l.label])} value={which} set={setWhich} />
      <div className={s.full} role="img" aria-label={`The docs say: ${Object.values(line.docs).join(' ')}. You write: ${line.code.map(([t]) => t).join('')}`}>
        <p style={{ margin: '0 0 0.2rem' }}>The docs say, on the {line.on} page:</p>
        <p style={row}>
          {line.docs.static && <span style={look('static')}>static</span>} <span style={look('back')}>{line.docs.back}</span> <span style={look('name')}>{line.docs.name}</span>(<span style={look('in')}>{line.docs.in || ' '}</span>)
        </p>
        <p style={{ margin: '0.8rem 0 0.2rem' }}>You write:</p>
        <p style={row}>
          {line.code.map(([text, p], i) => (
            <span key={i} style={look(p)}>
              {text || ' '}
            </span>
          ))}
        </p>
      </div>
      <div className={s.controls} role="group" aria-label="Part of the line">
        {PARTS.map(([p, name]) => (
          <button key={p} type="button" aria-pressed={p === part} onClick={() => setPart(p)} style={{ color: COLOR[p], borderColor: p === part ? COLOR[p] : undefined }}>
            {name}
          </button>
        ))}
      </div>
      <p className={s.say} aria-live="polite">
        {line.say[part]}
      </p>
    </Frame>
  );
}
