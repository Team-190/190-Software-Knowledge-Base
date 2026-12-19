package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import edu.wpi.team190.gompeilib.subsystems.extension.ExtensionIOSim;
import edu.wpi.team190.gompeilib.subsystems.extension.ExtensionIOTalonFX;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIOSim;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIOTalonFX;
import first.robot.testing.Peek;
import first.robot.v3_Horse.V3_HorseRobotContainer;
import first.robot.v3_Horse.subsystems.intake.V3_HorseIntake;
import java.util.function.DoubleSupplier;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("26-intake-wiring")
@DisplayName("26 Intake: wiring it in")
class L26IntakeWiringTest extends HorseLessonTest {
  private static final String[] ROLLERS = {"leftIntakeRoller", "rightIntakeRoller", "kickerRoller"};
  private static final String[] EXTENSIONS = {"leftExtension", "rightExtension"};

  private static void check(V3_HorseIntake intake, Class<?> roller, Class<?> extension, String where) {
    assertNotNull(intake, "The intake should be built " + where + ".");
    for (String r : ROLLERS) {
      assertInstanceOf(roller, Peek.field(Peek.field(intake, r), "io"), r + " has the wrong kind of IO " + where + ".");
    }
    for (String e : EXTENSIONS) {
      assertInstanceOf(extension, Peek.field(Peek.field(intake, e), "io"), e + " has the wrong kind of IO " + where + ".");
    }
    DoubleSupplier trigger = Peek.field(intake, "triggerSupplier");
    assertEquals(0.7, trigger.getAsDouble(), 1e-9, "The intake should read the trigger it was handed " + where + ".");
  }

  @Test
  @DisplayName("On the real robot, every intake motor is a TalonFX")
  void real() {
    check(offScheduler(V3_HorseRobotContainer.realIntake(() -> 0.7)), GenericRollerIOTalonFX.class, ExtensionIOTalonFX.class, "on the real robot");
  }

  @Test
  @DisplayName("In simulation, every intake motor is simulated")
  void sim() {
    check(offScheduler(V3_HorseRobotContainer.simIntake(() -> 0.7)), GenericRollerIOSim.class, ExtensionIOSim.class, "in simulation");
  }
}
