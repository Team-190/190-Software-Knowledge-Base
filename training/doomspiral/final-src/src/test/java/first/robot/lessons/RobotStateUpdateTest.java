package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveDrive;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotState;
import first.robot.testing.Peek;
import first.robot.testing.SimRobot;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("robotstate-update")
@DisplayName("Keeping RobotState up to date")
class RobotStateUpdateTest extends DoomSpiralLessonTest {
  private static Object container() {
    return Peek.field(SimRobot.get(), "robotContainer");
  }

  @Test
  @DisplayName("Every loop, RobotState learns how fast the robot is turning")
  void yawRate() {
    SwerveDrive drive = Peek.field(container(), "drive");
    Peek.setStatic(V1_DoomSpiralRobotState.class, "robotYawVelocity", 123.0);
    loops(1);
    double rate = Peek.staticField(V1_DoomSpiralRobotState.class, "robotYawVelocity");
    assertEquals(
        drive.getYawVelocity(),
        rate,
        1e-9,
        "After a loop, RobotState still had an old turning rate. Is it handed the subsystems' values every loop?");
  }
}
