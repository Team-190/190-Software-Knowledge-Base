package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.v3_Horse.subsystems.rollerfloor.V3_HorseRollerFloor;
import first.robot.v3_Horse.subsystems.rollerfloor.V3_HorseRollerFloorConstants.RollerFloorState;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("19-rollerfloor-command")
@DisplayName("19 Roller floor: a command")
class L19RollerFloorCommandTest extends HorseLessonTest {
  private final V3_HorseRollerFloor floor = offScheduler(new V3_HorseRollerFloor(new Fakes.Roller()));

  @Test
  @DisplayName("setState changes the roller floor's goal")
  void changesGoal() {
    runToEnd(floor.setState(RollerFloorState.RUN));
    assertEquals(RollerFloorState.RUN, floor.getRollerFloorGoal(), "After the command runs, the goal should be the state it was given.");
    runToEnd(floor.setState(RollerFloorState.STOP));
    assertEquals(RollerFloorState.STOP, floor.getRollerFloorGoal(), "It should work for every state, not just RUN.");
  }

  @Test
  @DisplayName("setState finishes right away")
  void finishes() {
    assertTrue(runToEnd(floor.setState(RollerFloorState.OVERRIDE), 1), "Setting a state takes one loop. A command that never ends would block whatever comes after it.");
  }
}
