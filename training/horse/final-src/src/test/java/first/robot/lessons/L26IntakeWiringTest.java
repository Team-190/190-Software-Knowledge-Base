package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import edu.wpi.team190.gompeilib.subsystems.extension.ExtensionIOSim;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIOSim;
import first.robot.testing.Peek;
import first.robot.v3_Horse.subsystems.intake.V3_HorseIntake;
import java.util.function.DoubleSupplier;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.simulation.DriverStationSim;
import org.wpilib.simulation.NiDsXboxControllerSim;

@Tag("26-intake-wiring")
@DisplayName("26 Intake: wiring it in")
class L26IntakeWiringTest extends HorseLessonTest {
  private static final String[] ROLLERS = {"leftIntakeRoller", "rightIntakeRoller", "kickerRoller"};
  private static final String[] EXTENSIONS = {"leftExtension", "rightExtension"};

  @Test
  @DisplayName("On the real robot, every intake motor is a TalonFX")
  void real() {
    for (String r : ROLLERS) {
      assertEquals("GenericRollerIOTalonFX", realPart("intake." + r + ".io"), "On the real robot, " + r + " should drive a TalonFX.");
    }
    for (String e : EXTENSIONS) {
      assertEquals("ExtensionIOTalonFX", realPart("intake." + e + ".io"), "On the real robot, " + e + " should drive a TalonFX.");
    }
  }

  @Test
  @DisplayName("In simulation, every intake motor is simulated, and the driver's right trigger extends it")
  void sim() {
    V3_HorseIntake intake = simPart("intake");
    assertNotNull(intake, "In simulation, the robot container should build the intake.");
    for (String r : ROLLERS) {
      assertInstanceOf(GenericRollerIOSim.class, Peek.field(Peek.field(intake, r), "io"), r + " should be simulated.");
    }
    for (String e : EXTENSIONS) {
      assertInstanceOf(ExtensionIOSim.class, Peek.field(Peek.field(intake, e), "io"), e + " should be simulated.");
    }
    NiDsXboxControllerSim driver = new NiDsXboxControllerSim(0);
    DoubleSupplier trigger = Peek.field(intake, "triggerSupplier");
    try {
      driver.setRightTriggerAxis(0.7);
      DriverStationSim.notifyNewData();
      assertEquals(0.7, trigger.getAsDouble(), 1e-3, "The intake should follow how far the driver squeezes the right trigger.");
    } finally {
      driver.setRightTriggerAxis(0);
      DriverStationSim.notifyNewData();
    }
  }
}
