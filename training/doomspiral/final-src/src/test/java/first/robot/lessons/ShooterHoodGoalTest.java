package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooterConstants.HoodGoal;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("shooter-hood-goal")
@DisplayName("Shooter: hood goals")
class ShooterHoodGoalTest extends DoomSpiralLessonTest {
  @Test
  @DisplayName("SCORE and FEED send the hood to RobotState's angles; STOW sends it to 0°")
  void angles() {
    DoomShooterBench b = new DoomShooterBench();
    b.once(b.shooter.setHoodGoal(HoodGoal.SCORE));
    assertEquals(20, b.hoodDeg(), 1e-6, "SCORE: the hood goes to RobotState's score angle (20° here).");
    assertEquals(HoodGoal.SCORE, Peek.field(b.shooter, "hoodGoal"), "Remember the goal: the shooter's hoodGoal should be SCORE.");
    b.once(b.shooter.setHoodGoal(HoodGoal.FEED));
    assertEquals(30, b.hoodDeg(), 1e-6, "FEED: the hood goes to RobotState's feed angle (30° here).");
    b.once(b.shooter.setHoodGoal(HoodGoal.STOW));
    assertEquals(0, b.hoodDeg(), 1e-6, "STOW: the hood goes to 0°.");
    assertEquals(HoodGoal.STOW, Peek.field(b.shooter, "hoodGoal"), "And hoodGoal becomes STOW.");
  }
}
