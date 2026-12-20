package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIOSim;
import first.robot.testing.Peek;
import first.robot.v3_Horse.subsystems.rollerfloor.V3_HorseRollerFloor;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("20-rollerfloor-wiring")
@DisplayName("20 Roller floor: wiring it in")
class L20RollerFloorWiringTest extends HorseLessonTest {
  @Test
  @DisplayName("On the real robot, the roller floor drives its TalonFX motors")
  void real() {
    assertEquals("GenericRollerIOTalonFX", realPart("rollerFloor.rollerFloor.io"), "On the real robot, the IO talks to the motors.");
  }

  @Test
  @DisplayName("In simulation, the roller floor uses simulated motors")
  void sim() {
    V3_HorseRollerFloor floor = simPart("rollerFloor");
    assertNotNull(floor, "In simulation, the robot container should build the roller floor.");
    assertInstanceOf(GenericRollerIOSim.class, Peek.field(Peek.field(floor, "rollerFloor"), "io"), "In simulation, the IO is a physics model.");
  }
}
