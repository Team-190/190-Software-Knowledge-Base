import type { JSX } from 'react';
import { Messenger } from '../rebuilt_2026/messenger';

export function HandItOver(): JSX.Element {
  return (
    <Messenger
      items={[
        { what: 'Which way the gyro says it faces', who: 'Drive', without: 'It thinks the robot never turns, so its position goes wrong at the first corner.' },
        { what: 'How fast it’s turning', who: 'Drive', without: 'It can’t tell when the robot spins too fast to trust a camera picture.' },
        { what: 'How far each wheel rolled', who: 'Drive', without: 'It thinks the robot never moved. Everything that aims uses the wrong spot.' },
      ]}
    />
  );
}
