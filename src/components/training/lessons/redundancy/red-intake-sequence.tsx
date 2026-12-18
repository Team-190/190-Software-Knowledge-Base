import { useState, type JSX } from 'react';
import { BLUE, GREEN } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, Slide } from '../Frame';
import { Timeline } from '../timeline';

/** Hold at the station until coral arrives, then stow by itself. */
export function UntilCoralThenStow(): JSX.Element {
  const [arrives, setArrives] = useState(1.8);
  const [comes, setComes] = useState(true);
  const end = comes ? arrives : 4;
  return (
    <Frame>
      <Timeline
        aria-label="The station intake command: forget algae, hold INTAKE_STATION until the intake has coral, then go to STOW_DOWN."
        seconds={4}
        marks={comes ? [{ at: arrives, text: 'coral in' }] : []}
        rows={[
          { name: 'Forget algae', bars: [{ from: 0, to: 0.05, color: GREEN }] },
          { name: 'INTAKE_STATION, until coral', bars: [{ from: 0.05, to: end, text: 'waiting', color: BLUE }] },
          { name: 'STOW_DOWN', bars: comes ? [{ from: arrives, to: arrives + 0.1, color: GREEN }] : [] },
        ]}
      />
      <Slide name="Coral arrives at" min={0.5} max={3.5} step={0.25} value={arrives} set={setArrives} says={`${arrives} s`} off={!comes} />
      <Check label="The human player drops a coral" on={comes} set={setComes} />
      <Say>{comes ? 'The moment the intake sees coral, the wait ends and the robot stows itself. The driver can keep holding the button.' : 'No coral, so it keeps waiting at the station until the driver lets go.'}</Say>
    </Frame>
  );
}
