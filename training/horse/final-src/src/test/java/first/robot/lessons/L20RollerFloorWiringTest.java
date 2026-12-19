package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIOSim;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIOTalonFX;
import first.robot.testing.Peek;
import first.robot.v3_Horse.V3_HorseRobotContainer;
import first.robot.v3_Horse.subsystems.rollerfloor.V3_HorseRollerFloor;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("20-rollerfloor-wiring")
@DisplayName("20 Roller floor: wiring it in")
class L20RollerFloorWiringTest extends HorseLessonTest {
  private static Object io(V3_HorseRollerFloor floor) {
    return Peek.field(Peek.field(floor, "rollerFloor"), "io");
  }

  @Test
  @DisplayName("On the real robot, the roller floor drives its TalonFX motors")
  void real() {
    V3_HorseRollerFloor floor = offScheduler(V3_HorseRobotContainer.realRollerFloor());
    assertNotNull(floor, "realRollerFloor() should build the roller floor.");
    assertInstanceOf(GenericRollerIOTalonFX.class, io(floor), "On the real robot, the IO talks to the motors.");
  }

  @Test
  @DisplayName("In simulation, the roller floor uses simulated motors")
  void sim() {
    V3_HorseRollerFloor floor = offScheduler(V3_HorseRobotContainer.simRollerFloor());
    assertNotNull(floor, "simRollerFloor() should build the roller floor.");
    assertInstanceOf(GenericRollerIOSim.class, io(floor), "In simulation, the IO is a physics model.");
  }
}
