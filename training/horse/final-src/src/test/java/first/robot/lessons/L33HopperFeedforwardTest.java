package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.wpilib.units.Units.Amps;
import static org.wpilib.units.Units.RadiansPerSecond;

import first.robot.v3_Horse.subsystems.shooter.V3_HorseShooterConstants;
import first.robot.v3_Horse.subsystems.shooter.V3_HorseShooterConstants.ShooterGoal;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("33-hopper-feedforward")
@DisplayName("33 Shooter: help the flywheel recover")
class L33HopperFeedforwardTest extends HorseLessonTest {
  /** Scoring at 170 rad/s with the flywheel at {@code spinning}; returns the extra current asked for. */
  private static double extraAmps(boolean hopper, double spinning) {
    HorseShooter.aim(15, 170, 25, 120);
    HorseShooter s = new HorseShooter();
    s.hopperRunning = hopper;
    s.flywheel.velocity = RadiansPerSecond.of(spinning);
    runToEnd(s.shooter.setGoal(ShooterGoal.SCORE));
    s.loop();
    assertNotNull(s.flywheel.current, "SCORE should send the flywheel a speed and a current.");
    return s.flywheel.current.in(Amps);
  }

  @Test
  @DisplayName("While fuel is feeding and the flywheel has slowed down, it gets extra current")
  void boost() {
    assertEquals(V3_HorseShooterConstants.SHOOTER_FEEDFORWARD.get().in(Amps), extraAmps(true, 150), 0.01, "Fuel is going through and the flywheel is 20 rad/s slow: push harder.");
  }

  @Test
  @DisplayName("With no fuel feeding, there's no extra current")
  void noFuel() {
    assertEquals(0, extraAmps(false, 150), 0.01, "Spinning up from slow is the normal controller's job.");
  }

  @Test
  @DisplayName("Once the flywheel is back up to speed, the extra current stops")
  void recovered() {
    assertEquals(0, extraAmps(true, 168), 0.01, "Only 2 rad/s slow is close enough. More current would overshoot.");
  }
}
