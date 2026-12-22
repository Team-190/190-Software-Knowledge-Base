package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIOTalonFX;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIOTalonFXSim;
import first.robot.subsystems.v2_Turnover.clopper.V2_TurnoverClopper;
import first.robot.subsystems.v2_Turnover.clopper.V2_TurnoverClopperConstants;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("clopper-wiring")
@DisplayName("Clopper: wiring it in")
class ClopperWiringTest extends TurnoverLessonTest {
  private static final String[] ROLLERS = {"rollerFloor", "ballTunnelTop", "ballTunnelBottom", "ballsToWall"};
  private static final Object[] CONSTANTS = {
    V2_TurnoverClopperConstants.ROLLER_FLOOR_CONSTANTS,
    V2_TurnoverClopperConstants.BALL_TUNNEL_TOP_CONSTANTS,
    V2_TurnoverClopperConstants.BALL_TUNNEL_BOTTOM_CONSTANTS,
    V2_TurnoverClopperConstants.BALLS_TO_THE_WALL_CONSTANTS
  };

  @Test
  @DisplayName("On the real robot, all four rollers drive TalonFX motors")
  void realMotors() {
    for (String r : ROLLERS)
      assertEquals("GenericRollerIOTalonFX", realPart("clopper." + r + ".io"), "On the real robot, the clopper's " + r + " is a TalonFX.");
  }

  @Test
  @DisplayName("In simulation, the rollers are simulated, each with its own constants, in the constructor's order")
  void simMotors() {
    V2_TurnoverClopper clopper = simPart("clopper");
    assertNotNull(clopper, "In simulation, the robot container should build the clopper.");
    for (int i = 0; i < ROLLERS.length; i++) {
      Object io = Peek.field(Peek.field(clopper, ROLLERS[i]), "io");
      if (i != 2) assertInstanceOf(GenericRollerIOTalonFXSim.class, io, "In simulation, " + ROLLERS[i] + " should be simulated.");
      // Turnover's own code builds the bottom tunnel roller as a plain TalonFX in sim too; both work.
      else assertTrue(io instanceof GenericRollerIOTalonFX, "The bottom tunnel roller needs a TalonFX IO.");
      assertTrue(usesConstants(io, CONSTANTS[i]), ROLLERS[i] + " should be built with its own constants: check the order of the four.");
    }
  }

  /** Whether {@code io} was built from {@code constants} (some field of it holds them). */
  private static boolean usesConstants(Object io, Object constants) {
    for (Class<?> c = io.getClass(); c != null; c = c.getSuperclass())
      for (var f : c.getDeclaredFields()) {
        try {
          f.setAccessible(true);
          if (f.get(io) == constants) return true;
        } catch (ReflectiveOperationException | RuntimeException e) {
          // not readable; keep looking
        }
      }
    return false;
  }
}
