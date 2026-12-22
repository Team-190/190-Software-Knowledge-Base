package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooterConstants.HoodGoal;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@Tag("shooter-at-goal")
@DisplayName("Shooter: at goal")
class ShooterAtGoalTest extends DoomSpiralLessonTest {
  @ParameterizedTest(name = "hood {0}, flywheel {1}")
  @CsvSource({"true, true, true", "true, false, false", "false, true, false", "false, false, false"})
  @DisplayName("At goal only when the hood and the flywheel both are")
  void atGoal(boolean hood, boolean flywheel, boolean want) {
    DoomShooterBench b = new DoomShooterBench();
    b.once(b.shooter.setGoal(HoodGoal.SCORE, 300));
    b.hood.atGoal = hood;
    b.flywheel.atGoal = flywheel;
    assertEquals(want, b.shooter.atGoal(), "Hood at goal: " + hood + ", flywheel at goal: " + flywheel + ".");
  }
}
