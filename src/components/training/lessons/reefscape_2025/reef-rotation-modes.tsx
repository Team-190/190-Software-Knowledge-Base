import type { JSX } from 'react';
import { FirstOneWins } from '../horse/14-drive-overrides';

/** Four things that can turn the robot, checked in order. */
export function WhoTurnsIt(): JSX.Element {
  return (
    <FirstOneWins
      slowable={false}
      list={[
        { name: 'Face the barge', when: 'barge align', button: 'barge align button', speed: 1.8 },
        { name: 'Face the cage', when: 'climb', button: 'climb button', speed: -0.9 },
        { name: 'Face the reef', when: 'reef align', button: 'reef align button', speed: -2.2 },
      ]}
      says={['The barge is asked first, so it wins whatever else is held.', 'The barge said no, so the climb gets its turn. The reef isn’t even asked.', 'Nobody above it wanted to turn, so the reef does.', 'Everyone said no. Now the driver’s stick decides.']}
    />
  );
}
