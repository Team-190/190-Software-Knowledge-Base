package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.commands.v2_Turnover.autonomous.V2_TurnoverAutoRightHalf;
import first.robot.subsystems.shared.intake.IntakeConstants;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("autos-path-correction")
@DisplayName("Autos: Right Half, with path correction")
class AutosPathCorrectionTest extends TurnoverAutoTest {
  @Test
  @DisplayName("While it drives: hold, score, hold, score, on a timer")
  void rightHalf() throws Exception {
    List<Loop> loops = run(V2_TurnoverAutoRightHalf.class, 16);
    startsAtPathStart(loops, "RIGHT_HALF_SWEEP_1_FLIP");
    deploysWithRollers(loops, IntakeConstants.INTAKE_VOLTAGE);
    drives(loops, 1.0);
    double score1 = firstGoal(loops, 0, ShooterGoal.SCORE, ShooterGoal.FEED);
    assertTrue(score1 > 2 && score1 < 4, "Hold for about 3 s, then score or feed (got " + score1 + " s).");
    double hold2 = firstGoal(loops, score1, ShooterGoal.STOW);
    assertTrue(hold2 > score1 + 4 && hold2 < score1 + 6, "Score for about 5 s, then hold again (got " + hold2 + " s).");
    double score2 = firstGoal(loops, hold2, ShooterGoal.SCORE, ShooterGoal.FEED);
    assertTrue(score2 > hold2 + 2 && score2 < hold2 + 4, "Hold about 3 s, then score again (got " + score2 + " s).");
  }
}
