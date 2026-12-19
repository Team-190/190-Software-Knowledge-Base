package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.wpilib.units.Units.RadiansPerSecond;

import first.robot.v3_Horse.subsystems.shooter.V3_HorseShooterConstants.ShooterGoal;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Rotation2d;

@Tag("34-shooter-at-goal")
@DisplayName("34 Shooter: are we ready?")
class L34ShooterAtGoalTest extends HorseLessonTest {
  private static HorseShooter aimed(ShooterGoal goal, boolean inZone) {
    HorseShooter.aim(15, 170, 25, 120);
    HorseShooter.inAllianceZone(inZone);
    HorseShooter s = new HorseShooter();
    runToEnd(s.shooter.setGoal(goal));
    s.loop();
    s.arrive();
    s.loop();
    return s;
  }

  @AfterEach
  void zone() {
    HorseShooter.inAllianceZone(false);
  }

  @Test
  @DisplayName("Scoring, with the hood and flywheel where they should be, it's ready")
  void ready() {
    assertTrue(aimed(ShooterGoal.SCORE, true).shooter.atGoal(), "The hood and the flywheel are both at their goals.");
  }

  @Test
  @DisplayName("Scoring, with the flywheel still spinning up, it isn't ready")
  void slowFlywheel() {
    HorseShooter s = aimed(ShooterGoal.SCORE, true);
    s.flywheel.velocity = RadiansPerSecond.of(140);
    s.loop();
    assertFalse(s.shooter.atGoal(), "30 rad/s slow is too slow to score.");
  }

  @Test
  @DisplayName("Scoring, with the hood still moving, it isn't ready")
  void hoodMoving() {
    HorseShooter s = aimed(ShooterGoal.SCORE, true);
    s.hood.position = Rotation2d.fromDegrees(5);
    s.loop();
    assertFalse(s.shooter.atGoal(), "The hood is 10° off.");
  }

  @Test
  @DisplayName("Feeding is ready even when the flywheel is a little slow")
  void feedLooser() {
    HorseShooter s = aimed(ShooterGoal.FEED, false);
    s.flywheel.velocity = RadiansPerSecond.of(100);
    s.loop();
    assertTrue(s.shooter.atGoal(), "Feeding only has to land near a partner, so 20 rad/s slow is fine.");
  }

  @Test
  @DisplayName("Right after the goal changes, it isn't ready until the shooter has acted on it")
  void newGoal() {
    HorseShooter s = aimed(ShooterGoal.SCORE, true);
    runToEnd(s.shooter.setGoal(ShooterGoal.FEED));
    assertFalse(s.shooter.atGoal(), "The shooter hasn't run its new goal yet, so the old goal being reached doesn't count.");
  }
}
