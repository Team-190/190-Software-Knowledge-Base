package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveDrive;
import first.robot.subsystems.shared.intake.Intake;
import first.robot.subsystems.v2_Turnover.V2_TurnoverRobotState;
import first.robot.testing.Peek;
import first.robot.testing.SimRobot;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("robotstate-update")
@DisplayName("Keeping RobotState up to date")
class RobotStateUpdateTest extends TurnoverLessonTest {
  private static Object container() {
    return Peek.field(SimRobot.get(), "robotContainer");
  }

  @Test
  @DisplayName("Every loop, RobotState learns how fast the robot is turning")
  void yawRate() {
    SwerveDrive drive = Peek.field(container(), "drive");
    Peek.setStatic(V2_TurnoverRobotState.class, "robotYawVelocity", 123.0);
    loops(1);
    double rate = Peek.staticField(V2_TurnoverRobotState.class, "robotYawVelocity");
    assertEquals(
        drive.getYawVelocity(),
        rate,
        1e-9,
        "After a loop, RobotState still had an old turning rate. Is it handed the subsystems' values every loop?");
  }

  @Test
  @DisplayName("Every loop, RobotState learns whether the intake is stowed")
  void intakeStowed() {
    Intake intake = Peek.field(container(), "intake");
    Peek.setStatic(V2_TurnoverRobotState.class, "intakeAtStow", !intake.isIntakeAtStow());
    loops(1);
    assertEquals(
        intake.isIntakeAtStow(),
        V2_TurnoverRobotState.isIntakeAtStow(),
        "RobotState should hear from the intake every loop.");
  }
}
