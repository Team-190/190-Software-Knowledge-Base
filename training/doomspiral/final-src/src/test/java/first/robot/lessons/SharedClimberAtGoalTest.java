package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.wpilib.units.Units.Degrees;

import first.robot.subsystems.shared.climber.ClimberConstants;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.wpilib.math.geometry.Rotation2d;

@Tag("shared-climber-at-goal")
@DisplayName("Climber: at goal")
class SharedClimberAtGoalTest extends DoomSpiralLessonTest {
  @ParameterizedTest(name = "goal {0}°, {1}× the tolerance away")
  @CsvSource({"100, 0, true", "100, 0.5, true", "100, -0.5, true", "100, 2, false", "100, -2, false", "-30, 3, false"})
  @DisplayName("At goal when the arm is within the goal tolerance, either side")
  void atGoal(double goalDeg, double tolerances, boolean want) {
    ClimberBench b = new ClimberBench();
    double tol = ClimberConstants.CONSTRAINTS.goalTolerance().get().in(Degrees);
    Peek.set(b.climber, "goal", Rotation2d.fromDegrees(goalDeg));
    b.arm.position = Rotation2d.fromDegrees(goalDeg + tolerances * tol);
    b.loop();
    assertEquals(want, b.climber.atGoal(), "Goal " + goalDeg + "°, arm " + (goalDeg + tolerances * tol) + "° (tolerance " + tol + "°): atGoal should be " + want + ".");
  }
}
