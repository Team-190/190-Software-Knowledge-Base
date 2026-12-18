import { useState, type JSX } from 'react';
import { Check } from '../../simulator/Bench';
import { Frame, Say, Slide, useFrames } from '../Frame';
import { Hold } from '../horse/pad';
import s from '../lessons.module.css';
import { Hopper, STOPPED, turn } from './clopper';

/** The operator's button sets the floor once. Every loop, periodic() sets it again, unless it checks the flag. */
export function WhoHasTheFloor(): JSX.Element {
  const [normal, setNormal] = useState(4);
  const [held, setHeld] = useState(false);
  const [looks, setLooks] = useState(false);
  const [turned, setTurned] = useState(STOPPED);
  const floor = held && looks ? -6 : normal;
  const volts = { ...STOPPED, floor };
  const box = useFrames((dt) => floor && setTurned((t) => turn(t, volts, dt)));
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 196" className={s.art} role="img" aria-label="Turnover's hopper from above: a roller floor rolling upward, a wall roller rolling right toward a gap, and a tunnel with a top and a bottom roller rolling left to the shooter. The floor runs forward at its normal voltage, and backward while the override works.">
        <Hopper id="wh" volts={volts} turned={turned} mark="floor" />
      </svg>
      <p className={s.big}>
        {String(floor).replace('-', '−')} V <span>on the floor</span>
      </p>
      <Slide name="Normal" min={0} max={9} value={normal} set={setNormal} says={`${normal} V`} />
      <div className={s.controls}>
        <Hold on={held} set={setHeld}>
          Operator: hold to reverse
        </Hold>
        <Check label="periodic() checks the flag" on={looks} set={setLooks} />
      </div>
      <Say>
        {held
          ? looks
            ? 'The flag says the floor is overridden, so periodic() leaves it alone.'
            : 'The button did set −6 V. But 20 ms later, periodic() put the normal voltage back.'
          : looks
            ? 'Nobody is overriding, so it gets its normal voltage. Hold the button now.'
            : 'periodic() gives the floor its normal voltage, 50 times a second. Hold the button.'}
      </Say>
    </Frame>
  );
}
