package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.FieldConstants.Reef;
import first.robot.FieldConstants.Reef.ReefPose;
import first.robot.FieldConstants.Reef.ReefState;
import first.robot.RobotState;
import first.robot.RobotState.ScoreSide;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;

@Tag("poot-score-side")
@DisplayName("Which side scores")
class ScoreSideTest extends PootLessonTest {
  private static final int TAG = 18;

  @BeforeEach
  void blue() {
    StateBench.alliance("blue");
    RobotState.setReefPost(ReefPose.LEFT);
  }

  @AfterEach
  void putBack() {
    RobotState.setReefHeight(ReefState.STOW);
  }

  /** Near reef tag 18, facing {@code turn} from the post's setpoint heading. */
  private static Pose2d facing(double turnDeg) {
    Pose2d spot = ClosestTagTest.inFrontOf(TAG);
    Rotation2d base = Reef.reefMap.get(TAG).getPostSetpoint(ReefPose.LEFT).getRotation();
    return new Pose2d(spot.getTranslation(), base.plus(Rotation2d.fromDegrees(turnDeg)));
  }

  private static double setpointTurn() {
    Rotation2d base = Reef.reefMap.get(TAG).getPostSetpoint(ReefPose.LEFT).getRotation();
    return RobotState.getReefAlignData().coralSetpoint().getRotation().minus(base).getDegrees();
  }

  @Test
  @DisplayName("L1 scores straight on")
  void l1() {
    RobotState.setReefHeight(ReefState.L1);
    StateBench.place(facing(-70));
    assertEquals(ScoreSide.CENTER, RobotState.getScoreSide(), "L1 scores out the front, whichever way the robot faces.");
    assertEquals(Reef.reefMap.get(TAG).getPostSetpoint(ReefPose.CENTER), RobotState.getReefAlignData().coralSetpoint(), "For L1, line up on the face's center setpoint.");
  }

  @Test
  @DisplayName("Facing a quarter turn right of the reef, the right side scores")
  void right() {
    RobotState.setReefHeight(ReefState.L3);
    StateBench.place(facing(-70));
    assertEquals(ScoreSide.RIGHT, RobotState.getScoreSide(), "The right side is the one closest to facing the reef: less turning.");
    assertEquals(-90, setpointTurn(), 0.5, "To score with the right side, the setpoint turns a quarter turn right of the post's heading.");
  }

  @Test
  @DisplayName("Facing a quarter turn left, the left side scores")
  void left() {
    RobotState.setReefHeight(ReefState.L3);
    StateBench.place(facing(100));
    assertEquals(ScoreSide.LEFT, RobotState.getScoreSide(), "Now the left side needs less turning.");
    assertEquals(90, setpointTurn(), 0.5, "To score with the left side, the setpoint turns a quarter turn left.");
  }
}
