import { useState, type JSX } from 'react';
import { Choice } from '../Frame';
import { DOOMSPIRAL } from '../rebuilt_2026/routes';
import { Trip, type Step } from '../rebuilt_2026/trip';

/** The drive team's choice decides when scoring ends, and whether the last path runs at all. */
export function StayOrGoBack(): JSX.Element {
  const [go, setGo] = useState<'stay' | 'go'>('go');
  const back = DOOMSPIRAL.V1_RETURN;
  const path = DOOMSPIRAL.V1_SIMPLE;
  const left = 20 - 0.6 - path.seconds;
  const steps: Step[] = [
    { name: 'Set up', long: 0.6, say: 'Tell the code where it starts, and put the intake out.' },
    { name: 'Collect', route: path, say: 'Out through the trench, collect in the middle, and back.' },
    ...(go === 'go'
      ? [
          { name: 'Score', long: left - back.seconds, shoots: true, say: 'It scores until the “go back” flag turns true.' },
          { name: 'Go back', route: back, say: 'Now it’s waiting in the middle when teleop starts.' },
        ]
      : [{ name: 'Score', long: left, shoots: true, say: 'The flag never turns true, so it scores until auto is over.' }]),
  ];
  return (
    <Trip
      key={go}
      top={<Choice<'stay' | 'go'> label="Return to the middle" options={[['go', 'Return to mid'], ['stay', 'Stay']]} value={go} set={setGo} />}
      label="DoomSpiral's simple trench auto on the blue half of the field. It collects in the middle, comes back to score, and may drive back to the middle before auto ends."
      steps={steps}
    />
  );
}
