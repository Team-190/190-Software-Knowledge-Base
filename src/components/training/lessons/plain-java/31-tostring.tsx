import { useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

type Has = 'no' | 'yes';
const MONO = 'var(--ifm-font-family-monospace)';

/** println calls toString. Object's prints a class name and a number; yours prints what you choose. */
export function PrintObject(): JSX.Element {
  const [has, setHas] = useState<Has>('no');
  const own = has === 'yes';
  return (
    <Frame>
      <Choice<Has> label="Memory has its own toString" options={[['no', 'No toString'], ['yes', 'With toString']]} value={has} set={setHas} />
      <svg viewBox="0 0 330 180" className={s.art} role="img" aria-label="System.out.println of a Memory calls its toString. Without one of its own, the call goes up to Object's toString, which prints the class name, an at sign and a number. With Memory's own toString, that one runs instead and prints M = 12.">
        <text x={8} y={22} fill={INK} fontSize="12" fontFamily={MONO}>
          System.out.println(memory);
        </text>
        <rect x={6} y={44} width={150} height={46} rx="6" fill="#26282c" stroke={own ? DIM : ORANGE} strokeWidth="2" />
        <Text x={81} y={62} text="class Object" middle color={DIM} />
        <text x={81} y={80} textAnchor="middle" fill={INK} fontSize="11" fontFamily={MONO}>
          toString()
        </text>
        <rect x={6} y={110} width={150} height={46} rx="6" fill="#26282c" stroke={own ? GREEN : DIM} strokeWidth="2" />
        <Text x={81} y={128} text="class Memory" middle color={BLUE} />
        <text x={81} y={146} textAnchor="middle" fill={own ? INK : DIM} fontSize="11" fontFamily={MONO}>
          {own ? '@Override toString()' : '(no toString)'}
        </text>
        <Arrow from={[81, 108]} to={[81, 94]} color={DIM} width={1.5} />
        <Arrow from={[160, 22]} to={[200, own ? 128 : 62]} color={own ? GREEN : ORANGE} width={2} />
        <rect x={190} y={own ? 116 : 50} width={134} height={26} rx="4" fill="#111" stroke={DIM} />
        <text x={198} y={own ? 134 : 68} fill={own ? GREEN : ORANGE} fontSize="11" fontFamily={MONO}>
          {own ? 'M = 12' : 'calculator.Memory@1b6d3586'}
        </text>
      </svg>
      <Say>{own ? 'Memory’s own toString overrides Object’s, so println prints what you wrote.' : 'Every class inherits Object’s toString. It’s rarely what a person wants to read.'}</Say>
    </Frame>
  );
}
