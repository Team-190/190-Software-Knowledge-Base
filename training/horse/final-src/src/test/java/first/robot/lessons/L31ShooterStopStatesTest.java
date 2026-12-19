package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.v3_Horse.subsystems.shooter.V3_HorseShooterConstants;
import first.robot.v3_Horse.subsystems.shooter.V3_HorseShooterConstants.ShooterGoal;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("31-shooter-stop-states")
@DisplayName("31 Shooter: stopping states")
class L31ShooterStopStatesTest extends HorseLessonTest {
  private static HorseShooter in(ShooterGoal goal) {
    HorseShooter s = new HorseShooter();
    runToEnd(s.shooter.setGoal(ShooterGoal.IDLE));
    runToEnd(s.shooter.setFlywheelVelocity(org.wpilib.units.Units.RadiansPerSecond.of(100)));
    s.loop();
    runToEnd(s.shooter.setGoal(goal));
    s.loop();
    return s;
  }

  private static void hoodAt(HorseShooter s, double degrees, String why) {
    assertNotNull(s.hood.goal, "The hood was never told where to go.");
    assertEquals(degrees, s.hood.goal.getDegrees(), 0.1, why);
  }

  @Test
  @DisplayName("STOW lowers the hood all the way and stops the flywheel")
  void stow() {
    HorseShooter s = in(ShooterGoal.STOW);
    hoodAt(s, V3_HorseShooterConstants.HOOD_CONSTANTS.minAngle.getDegrees(), "STOW puts the hood at its lowest angle.");
    assertTrue(s.flywheel.stopped, "STOW stops the flywheel.");
  }

  @Test
  @DisplayName("ZERO puts the hood at 0 and stops the flywheel")
  void zero() {
    HorseShooter s = in(ShooterGoal.ZERO);
    hoodAt(s, 0, "ZERO puts the hood at 0.");
    assertTrue(s.flywheel.stopped, "ZERO stops the flywheel.");
  }

  @Test
  @DisplayName("STOP puts the hood at 0 and stops the flywheel")
  void stop() {
    HorseShooter s = in(ShooterGoal.STOP);
    hoodAt(s, 0, "STOP puts the hood at 0.");
    assertTrue(s.flywheel.stopped, "STOP stops the flywheel.");
  }
}
