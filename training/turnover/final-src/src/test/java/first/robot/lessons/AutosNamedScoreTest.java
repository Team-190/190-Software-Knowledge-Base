package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("autos-named-score")
@DisplayName("Autos: named commands for scoring")
class AutosNamedScoreTest extends TurnoverNamedCommandTest {
  @Test
  @DisplayName("SCORE_OR_FEED scores in your zone")
  void scoreOrFeed() {
    start("SCORE_OR_FEED");
    assertEquals(ShooterGoal.SCORE, shooter().getShooterGoal(), "In your zone, SCORE_OR_FEED scores.");
  }

  @Test
  @DisplayName("SCORE_NO_ROLLER scores with the intake rollers at 0 V")
  void scoreNoRoller() {
    start("SCORE_NO_ROLLER");
    assertEquals(ShooterGoal.SCORE, shooter().getShooterGoal(), "SCORE_NO_ROLLER scores.");
    assertTrue(TurnoverIntakeLook.rollerOverridden(intake()), "It takes over the intake rollers...");
    assertEquals(0, TurnoverIntakeLook.overrideVolts(intake()), 1e-9, "...and stops them (0 V).");
  }

  @Test
  @DisplayName("STOP_OVERRIDE_ROLLER hands the intake rollers back")
  void stopOverride() {
    Peek.set(intake(), "overrideRoller", true);
    start("STOP_OVERRIDE_ROLLER");
    assertFalse(TurnoverIntakeLook.rollerOverridden(intake()), "STOP_OVERRIDE_ROLLER ends the roller override.");
  }
}
