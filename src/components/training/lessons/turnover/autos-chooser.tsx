import type { JSX } from 'react';
import { PickAnAuto, type Menu } from '../horse/53-auto-chooser';
import { mirrored } from '../horse/map';
import { TURNOVER } from '../rebuilt_2026/routes';

const { DEPOT, FOLLOW_DEPOT_2, FOLLOW_DEPOT_2_BC, FOLLOW_FEED_1, FOLLOW_FEED_FULL_2, FOLLOW_FEED_MIDDLE_2, LEFT_HALF_SWEEP, OP_1, OP_1_CROSS, OP_2, RIGHT_HALF_SWEEP_1_FLIP, RIGHT_HALF_SWEEP_2 } = TURNOVER;
const MENU: Menu = {
  'Left OP': [OP_1, OP_2],
  'Right OP': [OP_1, OP_2].map(mirrored),
  'Right OP Bucks': [OP_1_CROSS, OP_2].map(mirrored),
  'Left OP Bucks': [OP_1_CROSS, OP_2],
  'Left Half': [LEFT_HALF_SWEEP],
  'Right Half': [mirrored(RIGHT_HALF_SWEEP_1_FLIP), RIGHT_HALF_SWEEP_2],
  Depot: [DEPOT],
  'Feed Full Right': [FOLLOW_FEED_1, FOLLOW_FEED_FULL_2].map(mirrored),
  'Feed Full Left': [FOLLOW_FEED_1, FOLLOW_FEED_FULL_2],
  'Feed Middle Right': [FOLLOW_FEED_1, FOLLOW_FEED_MIDDLE_2].map(mirrored),
  'Feed Middle Left': [FOLLOW_FEED_1, FOLLOW_FEED_MIDDLE_2],
  'Follow Depot': [FOLLOW_FEED_1, FOLLOW_DEPOT_2],
  'Follow Depot BC': [FOLLOW_FEED_1, FOLLOW_DEPOT_2_BC],
};
/** Turnover's thirteen autos, with the paths each one drives. */
export function ThirteenAutos(): JSX.Element {
  return <PickAnAuto menu={MENU} start="Left OP" names="HOLD" />;
}
