package first.robot.lessons;

import first.robot.subsystems.v2_Turnover.V2_TurnoverRobotState;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.wpilib.math.geometry.Pose2d;

/** A test of Turnover's shooter on fake motors. Puts RobotState back as it found it. */
abstract class TurnoverShooterTest extends TurnoverLessonTest {
  protected ShooterBench bench;

  @BeforeEach
  void bench() {
    RobotStateBench.alliance("blue");
    bench = new ShooterBench();
  }

  @AfterEach
  void putBack() {
    ShooterBench.robotState("intakeAtStow", false);
    ShooterBench.robotState("shouldHoodTuck", false);
    ShooterBench.robotState("shootLookaheadPose", Pose2d.ZERO);
    RobotStateBench.alliance("blue");
    V2_TurnoverRobotState.resetPose(Pose2d.ZERO);
  }
}
