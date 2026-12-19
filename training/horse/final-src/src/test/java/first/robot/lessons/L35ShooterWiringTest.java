package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.team190.gompeilib.subsystems.generic.flywheel.GenericFlywheelIOTalonFX;
import edu.wpi.team190.gompeilib.subsystems.generic.flywheel.GenericFlywheelIOTalonFXSim;
import edu.wpi.team190.gompeilib.subsystems.generic.hood.GenericHoodIOSim;
import edu.wpi.team190.gompeilib.subsystems.generic.hood.GenericHoodIOTalonFX;
import first.robot.testing.Peek;
import first.robot.v3_Horse.V3_HorseRobotContainer;
import first.robot.v3_Horse.V3_HorseRobotState;
import first.robot.v3_Horse.subsystems.shooter.V3_HorseShooter;
import java.util.function.BooleanSupplier;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("35-shooter-wiring")
@DisplayName("35 Shooter: wiring it in")
class L35ShooterWiringTest extends HorseLessonTest {
  private static void check(V3_HorseShooter shooter, Class<?> flywheel, Class<?> hood, String where) {
    assertNotNull(shooter, "The shooter should be built " + where + ".");
    assertInstanceOf(flywheel, Peek.field(Peek.field(shooter, "flywheel"), "io"), "The flywheel has the wrong kind of IO " + where + ".");
    assertInstanceOf(hood, Peek.field(Peek.field(shooter, "hood"), "io"), "The hood has the wrong kind of IO " + where + ".");
    BooleanSupplier hopper = Peek.field(shooter, "isHopperRunning");
    V3_HorseRobotState.setHopperRunning(true);
    assertTrue(hopper.getAsBoolean(), "The shooter should ask RobotState whether the hopper is running.");
    V3_HorseRobotState.setHopperRunning(false);
    assertFalse(hopper.getAsBoolean(), "It should ask every time, not remember the first answer.");
  }

  @Test
  @DisplayName("On the real robot, the flywheel and hood are TalonFX motors")
  void real() {
    check(offScheduler(V3_HorseRobotContainer.realShooter()), GenericFlywheelIOTalonFX.class, GenericHoodIOTalonFX.class, "on the real robot");
  }

  @Test
  @DisplayName("In simulation, the flywheel and hood are simulated")
  void sim() {
    check(offScheduler(V3_HorseRobotContainer.simShooter()), GenericFlywheelIOTalonFXSim.class, GenericHoodIOSim.class, "in simulation");
  }
}
