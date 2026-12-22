package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.commands.v2_Turnover.autonomous.V2_TurnoverAutoLeftHalf;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("autos-half")
@DisplayName("Autos: Left Half")
class AutosHalfTest extends TurnoverAutoTest {
  @Test
  @DisplayName("It starts at the path, deploys the intake with rollers at 11 V, drives the path, then scores or feeds")
  void leftHalf() throws Exception {
    List<Loop> loops = run(V2_TurnoverAutoLeftHalf.class, 20);
    startsAtPathStart(loops, "LEFT_HALF_SWEEP");
    deploysWithRollers(loops, 11);
    drives(loops, 1.0);
    ShooterGoal end = loops.get(loops.size() - 1).goal();
    assertTrue(end == ShooterGoal.SCORE || end == ShooterGoal.FEED, "After the path, score or feed. Goals: " + timeline(loops));
  }
}
