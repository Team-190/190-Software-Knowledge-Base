import type { JSX } from 'react';
import { Messenger } from '../rebuilt_2026/messenger';

export function HandItOver(): JSX.Element {
  return (
    <Messenger
      items={[
        { what: 'Which way the gyro says it faces', who: 'Drive', without: 'It thinks the robot never turns, so its position goes wrong at the first corner.' },
        { what: 'How fast it’s turning', who: 'Drive', without: 'It can’t tell when the robot spins too fast to trust a camera picture.' },
        { what: 'How far each wheel rolled', who: 'Drive', without: 'It thinks the robot never moved. Everything that aims uses the wrong spot.' },
        { what: 'Where the turret points', who: 'Shooter', without: 'It plans shots for a turret that points somewhere else.' },
        { what: 'Is the turret unwinding?', who: 'Shooter', without: 'It can allow a shot while the turret is swinging all the way around.' },
        { what: 'How fast the robot moves', who: 'Drive', without: 'It plans every shot as if the robot stood still, so shots on the move miss.' },
        { what: 'Is the intake folded in?', who: 'Intake', without: 'Nobody tells the shooter to stop when the intake folds in.' },
        { what: 'Is the shoot button held?', who: 'Controller', without: 'The lights on the robot can’t react to the button.' },
      ]}
    />
  );
}
