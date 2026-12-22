package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.subsystems.v3_Poot.superstructure.intake.V3_PootIntakeConstants.IntakePivotState;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Rotation2d;

@Tag("poot-intake-at-goal")
@DisplayName("Is the intake pivot there?")
class IntakeAtGoalTest extends PootLessonTest {
  private static boolean at(IntakePivotState goal, double offDeg) {
    IntakeBench b = new IntakeBench();
    b.pivot.position = goal.getAngle().plus(Rotation2d.fromDegrees(offDeg));
    b.loop();
    return b.intake.pivotAtGoal(goal);
  }

  @Test
  @DisplayName("Within the tolerance (1.5°) counts, either side")
  void within() {
    assertTrue(at(IntakePivotState.HANDOFF, 0.5), "Half a degree past the goal is close enough.");
    assertTrue(at(IntakePivotState.HANDOFF, -0.5), "Half a degree short is close enough too.");
  }

  @Test
  @DisplayName("Further away doesn't count, either side")
  void outside() {
    assertFalse(at(IntakePivotState.HANDOFF, 10), "10° past the goal isn't there.");
    assertFalse(at(IntakePivotState.HANDOFF, -10), "10° short isn't there either: compare the size of the error.");
  }
}
