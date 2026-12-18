import { useState, type JSX } from 'react';
import { Check } from '../../simulator/Bench';
import { Frame, Say } from '../Frame';
import { AMPS, CurrentTrace, STEP } from './current';

/** A motor draws a lot of current getting started, which looks like coral. Don't believe the current for the first moment. */
export function NotAtTheStart(): JSX.Element {
  const [wait, setWait] = useState(false);
  const says = AMPS.map((a, i) => Math.abs(a) > 39 && (!wait || i * STEP >= 0.25));
  const stop = says.indexOf(true);
  return (
    <Frame>
      <CurrentTrace says={says.map((x, i) => x && i <= stop)} label="The roller's current while intaking. The start-up spike crosses the coral line before any coral arrives. Waiting a quarter second ignores it." note={wait ? { at: 0.25, text: '0.25 s' } : undefined} />
      <Check label="Ignore the first 0.25 s" on={wait} set={setWait} />
      <Say>{wait ? `The command runs until real coral arrives, at ${(stop * STEP).toFixed(2)} s.` : 'The start-up spike looks like coral, so the intake command stops right away, before anything is in.'}</Say>
    </Frame>
  );
}
