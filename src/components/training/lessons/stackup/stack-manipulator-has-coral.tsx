import { useState, type JSX } from 'react';
import { Check } from '../../simulator/Bench';
import { Frame, Say } from '../Frame';
import { AMPS, CurrentTrace } from './current';

/** A coral in the roller makes the motor work harder. It pushes with negative volts, so its current is negative. */
export function HarderWithCoral(): JSX.Element {
  const [abs, setAbs] = useState(false);
  const says = AMPS.map((a) => (abs ? Math.abs(a) : a) > 39);
  return (
    <Frame>
      <CurrentTrace says={says} label="The manipulator roller's current while intaking: a spike at the start, then a low current, then a much bigger one once coral is in. A strip shows when the code says it has coral." />
      <Check label="Use the absolute value" on={abs} set={setAbs} />
      <Say>{abs ? 'Now coral shows up. But look at the start: the motor works just as hard getting going. The next lesson deals with that.' : 'The roller intakes with negative volts, so its current is negative: never more than 39.'}</Say>
    </Frame>
  );
}
