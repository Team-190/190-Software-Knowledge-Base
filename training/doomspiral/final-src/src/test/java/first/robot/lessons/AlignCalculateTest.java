package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.commands.shared.AutoAlignCommand;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.controller.ProfiledPIDController;
import org.wpilib.math.trajectory.TrapezoidProfile;

@Tag("shared-align-calculate")
@DisplayName("One PID step")
class AlignCalculateTest extends DoomSpiralLessonTest {
  private static ProfiledPIDController controller(double start) {
    ProfiledPIDController c = new ProfiledPIDController(2, 0, 0, new TrapezoidProfile.Constraints(2, 4));
    c.setTolerance(0.01);
    c.reset(start);
    return c;
  }

  @Test
  @DisplayName("Away from the goal, it pushes toward the goal")
  void pushesTowardGoal() {
    double out = AutoAlignCommand.calculate(controller(0), 1, 0);
    assertTrue(out > 0, "The goal is ahead (1 > 0), so the output should be positive. It was " + out + ".");
    double back = AutoAlignCommand.calculate(controller(0), -1, 0);
    assertTrue(back < 0, "The goal is behind, so the output should be negative. It was " + back + ".");
  }

  @Test
  @DisplayName("At the goal, it asks for nothing")
  void stopsAtGoal() {
    ProfiledPIDController c = controller(1);
    AutoAlignCommand.calculate(c, 1, 1);
    assertEquals(0, AutoAlignCommand.calculate(c, 1, 1), 1e-9, "Once the controller says it's at the goal, return exactly 0 so the robot stops pushing.");
  }

  @Test
  @DisplayName("It keeps following the motion profile each loop")
  void followsProfile() {
    ProfiledPIDController c = controller(0);
    AutoAlignCommand.calculate(c, 1, 0);
    double first = c.getSetpoint().position;
    AutoAlignCommand.calculate(c, 1, 0);
    assertTrue(c.getSetpoint().position > first, "Each call should move the controller's setpoint along toward the goal.");
  }
}
