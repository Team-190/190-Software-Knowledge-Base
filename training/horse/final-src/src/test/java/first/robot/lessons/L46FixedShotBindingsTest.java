package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.wpilib.units.Units.RadiansPerSecond;

import edu.wpi.team190.gompeilib.subsystems.generic.flywheel.GenericFlywheel;
import first.robot.testing.Peek;
import first.robot.v3_Horse.V3_HorseRobotState.FixedShots;
import first.robot.v3_Horse.subsystems.shooter.V3_HorseShooterConstants.ShooterGoal;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("46-fixed-shot-bindings")
@DisplayName("46 Driver buttons: fixed shots")
class L46FixedShotBindingsTest extends HorseControlsTest {
  private void shot(Runnable press, Runnable release, FixedShots expected, String button) {
    hold(driver, press);
    assertEquals(ShooterGoal.FIXED_SHOTS, shooterGoal(), button + " should run a fixed shot.");
    assertEquals(expected.getParameters(), Peek.field(shooter(), "fixedShotParameters"), button + " runs the wrong fixed shot.");
    hold(driver, release);
    assertEquals(ShooterGoal.STOP, shooterGoal(), "Letting go of " + button + " stops the shooter.");
  }

  @Test
  @DisplayName("Y shoots from the corner")
  void y() {
    shot(() -> driver.setYButton(true), () -> driver.setYButton(false), FixedShots.CORNER, "Y");
  }

  @Test
  @DisplayName("A shoots from the front of the tower")
  void a() {
    shot(() -> driver.setAButton(true), () -> driver.setAButton(false), FixedShots.FRONT_TOWER, "A");
  }

  @Test
  @DisplayName("X shoots from the side of the tower")
  void x() {
    shot(() -> driver.setXButton(true), () -> driver.setXButton(false), FixedShots.SIDE_TOWER, "X");
  }

  @Test
  @DisplayName("Start spins the flywheel up to 165 rad/s")
  void start() {
    hold(driver, () -> driver.setStartButton(true));
    GenericFlywheel flywheel = Peek.field(shooter(), "flywheel");
    assertEquals(165, flywheel.getVelocityGoal().getSetpoint().in(RadiansPerSecond), 0.5, "Start pre-spins the flywheel.");
  }
}
