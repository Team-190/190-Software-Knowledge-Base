package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import edu.wpi.team190.gompeilib.subsystems.generic.flywheel.GenericFlywheelIOTalonFXSim;
import first.robot.subsystems.shared.hood.HoodIOTalonFXSim;
import first.robot.subsystems.shared.turret.TurretIOSim;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooter;
import first.robot.testing.Peek;
import first.robot.testing.SimRobot;
import java.util.function.BooleanSupplier;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("shooter-wiring")
@DisplayName("Shooter: wiring it in")
class ShooterWiringTest extends TurnoverLessonTest {
  @Test
  @DisplayName("On the real robot, the turret, hood and flywheel drive TalonFX motors")
  void realMotors() {
    assertEquals("TurretIOTalonFX", realPart("shooter.turret.io"), "On the real robot, the turret is a TalonFX.");
    assertEquals("HoodIOTalonFX", realPart("shooter.hood.io"), "On the real robot, the hood is a TalonFX.");
    assertEquals("GenericFlywheelIOTalonFX", realPart("shooter.flywheel.io"), "On the real robot, the flywheel is a TalonFX.");
  }

  @Test
  @DisplayName("In simulation, they're simulated")
  void simMotors() {
    V2_TurnoverShooter shooter = simPart("shooter");
    assertNotNull(shooter, "In simulation, the robot container should build the shooter.");
    assertInstanceOf(TurretIOSim.class, Peek.field(Peek.field(shooter, "turret"), "io"), "The simulated turret.");
    assertInstanceOf(HoodIOTalonFXSim.class, Peek.field(Peek.field(shooter, "hood"), "io"), "The simulated hood.");
    assertInstanceOf(GenericFlywheelIOTalonFXSim.class, Peek.field(Peek.field(shooter, "flywheel"), "io"), "The simulated flywheel.");
  }

  @Test
  @DisplayName("The shooter knows when the turret is locked")
  void locked() {
    V2_TurnoverShooter shooter = simPart("shooter");
    Object container = Peek.field(SimRobot.get(), "robotContainer");
    BooleanSupplier locked = Peek.field(shooter, "staticShooterSupplier");
    boolean was = Peek.field(container, "staticShooter");
    try {
      Peek.set(container, "staticShooter", true);
      assertEquals(true, locked.getAsBoolean(), "When the container's staticShooter is true, the shooter should see the turret as locked.");
      Peek.set(container, "staticShooter", false);
      assertEquals(false, locked.getAsBoolean(), "And when it's false, unlocked.");
    } finally {
      Peek.set(container, "staticShooter", was);
    }
  }
}
