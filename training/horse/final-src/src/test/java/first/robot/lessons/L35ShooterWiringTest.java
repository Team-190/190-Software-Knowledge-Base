package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.team190.gompeilib.subsystems.generic.flywheel.GenericFlywheelIOTalonFXSim;
import edu.wpi.team190.gompeilib.subsystems.generic.hood.GenericHoodIOSim;
import first.robot.testing.Peek;
import first.robot.v3_Horse.V3_HorseRobotState;
import first.robot.v3_Horse.subsystems.shooter.V3_HorseShooter;
import java.util.function.BooleanSupplier;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("35-shooter-wiring")
@DisplayName("35 Shooter: wiring it in")
class L35ShooterWiringTest extends HorseLessonTest {
  @Test
  @DisplayName("On the real robot, the flywheel and hood are TalonFX motors")
  void real() {
    assertEquals("GenericFlywheelIOTalonFX", realPart("shooter.flywheel.io"), "On the real robot, the flywheel should drive its TalonFX motors.");
    assertEquals("GenericHoodIOTalonFX", realPart("shooter.hood.io"), "On the real robot, the hood should drive its TalonFX.");
  }

  @Test
  @DisplayName("In simulation, the flywheel and hood are simulated, and the shooter knows when the hopper runs")
  void sim() {
    V3_HorseShooter shooter = simPart("shooter");
    assertNotNull(shooter, "In simulation, the robot container should build the shooter.");
    assertInstanceOf(GenericFlywheelIOTalonFXSim.class, Peek.field(Peek.field(shooter, "flywheel"), "io"), "In simulation, the flywheel should be simulated.");
    assertInstanceOf(GenericHoodIOSim.class, Peek.field(Peek.field(shooter, "hood"), "io"), "In simulation, the hood should be simulated.");
    BooleanSupplier hopper = Peek.field(shooter, "isHopperRunning");
    try {
      V3_HorseRobotState.setHopperRunning(true);
      assertTrue(hopper.getAsBoolean(), "The shooter should ask RobotState whether the hopper is running.");
      V3_HorseRobotState.setHopperRunning(false);
      assertFalse(hopper.getAsBoolean(), "It should ask every time, not remember the first answer.");
    } finally {
      V3_HorseRobotState.setHopperRunning(false);
    }
  }
}
