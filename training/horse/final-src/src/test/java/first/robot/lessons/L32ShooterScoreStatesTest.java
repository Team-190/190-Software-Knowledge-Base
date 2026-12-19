package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.wpilib.units.Units.Degrees;
import static org.wpilib.units.Units.RadiansPerSecond;

import first.robot.v3_Horse.V3_HorseRobotState.FixedShots;
import first.robot.v3_Horse.subsystems.shooter.V3_HorseShooterConstants.ShooterGoal;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("32-shooter-score-states")
@DisplayName("32 Shooter: scoring states")
class L32ShooterScoreStatesTest extends HorseLessonTest {
  private static void aimedAt(HorseShooter s, double degrees, double radPerSec, String goal) {
    assertNotNull(s.hood.goal, goal + " should aim the hood.");
    assertNotNull(s.flywheel.goal, goal + " should spin the flywheel.");
    assertEquals(degrees, s.hood.goal.getDegrees(), 0.1, goal + " aimed the hood at the wrong angle.");
    assertEquals(radPerSec, s.flywheel.goal.in(RadiansPerSecond), 0.5, goal + " spun the flywheel at the wrong speed.");
  }

  @Test
  @DisplayName("SCORE uses the score shot RobotState worked out")
  void score() {
    HorseShooter.aim(15, 170, 25, 120);
    HorseShooter s = new HorseShooter();
    runToEnd(s.shooter.setGoal(ShooterGoal.SCORE));
    s.loop();
    aimedAt(s, 15, 170, "SCORE");
  }

  @Test
  @DisplayName("FEED uses the feed shot RobotState worked out")
  void feed() {
    HorseShooter.aim(15, 170, 25, 120);
    HorseShooter s = new HorseShooter();
    runToEnd(s.shooter.setGoal(ShooterGoal.FEED));
    s.loop();
    aimedAt(s, 25, 120, "FEED");
  }

  @Test
  @DisplayName("A fixed shot uses that shot's hood angle and flywheel speed")
  void fixed() {
    HorseShooter s = new HorseShooter();
    runToEnd(s.shooter.runFixedShot(FixedShots.CORNER));
    s.loop();
    var p = FixedShots.CORNER.getParameters();
    aimedAt(s, p.hoodAngle().get().in(Degrees), p.flywheelSpeed().get().in(RadiansPerSecond), "FIXED_SHOTS");
  }
}
