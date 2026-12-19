package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.v3_Horse.commands.V3_HorseCompositeCommands;
import first.robot.v3_Horse.subsystems.rollerfloor.V3_HorseRollerFloorConstants.RollerFloorState;
import first.robot.v3_Horse.subsystems.shooter.V3_HorseShooterConstants.ShooterGoal;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("40-stop-shooter")
@DisplayName("40 Stop shooting")
class L40StopShooterTest extends HorseLessonTest {
  @Test
  @DisplayName("Stopping the shooter stops the roller floor too")
  void stops() {
    HorseMechanisms m = new HorseMechanisms();
    runToEnd(m.floor.setState(RollerFloorState.RUN));
    runToEnd(m.shooter.shooter.setGoal(ShooterGoal.SCORE));
    runToEnd(V3_HorseCompositeCommands.stopShooter(m.floor, m.shooter.shooter));
    assertEquals(ShooterGoal.STOP, m.shooter.goal(), "The shooter should stop.");
    assertEquals(RollerFloorState.STOP, m.floor.getRollerFloorGoal(), "With the shooter stopped, fuel fed in would just jam.");
  }
}
