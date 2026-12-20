package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIOSim;
import first.robot.subsystems.shared.fourbarlinkage.FourBarLinkageIOSim;
import first.robot.subsystems.shared.intake.Intake;
import first.robot.testing.Peek;
import java.util.function.BooleanSupplier;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.simulation.DriverStationSim;
import org.wpilib.simulation.GamepadSim;

@Tag("intake-wiring")
@DisplayName("Wiring the intake")
class IntakeWiringTest extends DoomSpiralLessonTest {
  @Test
  @DisplayName("On the real robot, the roller and the linkage drive TalonFX motors")
  void realMotors() {
    assertEquals("GenericRollerIOTalonFX", realPart("intake.roller.io"), "On the real robot, the roller is a TalonFX.");
    assertEquals("FourBarLinkageIOTalonFX", realPart("intake.linkage.io"), "On the real robot, the linkage is a TalonFX.");
  }

  @Test
  @DisplayName("In simulation, the roller and the linkage are simulated")
  void simMotors() {
    Intake intake = simPart("intake");
    assertNotNull(intake, "In simulation, the robot container should build the intake.");
    assertInstanceOf(GenericRollerIOSim.class, Peek.field(Peek.field(intake, "roller"), "io"), "The simulated roller.");
    assertInstanceOf(FourBarLinkageIOSim.class, Peek.field(Peek.field(intake, "linkage"), "io"), "The simulated linkage.");
  }

  @Test
  @DisplayName("The driver's left bumper is the fast-intake button")
  void fastButton() {
    Intake intake = simPart("intake");
    assertNotNull(intake, "In simulation, the robot container should build the intake.");
    BooleanSupplier fast = Peek.field(intake, "fastIntakeRollers");
    GamepadSim driver = new GamepadSim(0);
    try {
      driver.setLeftBumperButton(true);
      DriverStationSim.notifyNewData();
      assertTrue(fast.getAsBoolean(), "Holding the driver's left bumper should ask for fast intake.");
      driver.setLeftBumperButton(false);
      DriverStationSim.notifyNewData();
      assertFalse(fast.getAsBoolean(), "Letting go should stop asking for it.");
    } finally {
      driver.setLeftBumperButton(false);
      DriverStationSim.notifyNewData();
    }
  }
}
