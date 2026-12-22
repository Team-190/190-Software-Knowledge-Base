package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.RobotState;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Transform2d;

@Tag("reef-closest-tag")
@DisplayName("The closest reef face")
class ClosestTagTest extends RedundancyLessonTest {
  @AfterEach
  void blue() {
    StateBench.alliance("blue");
  }

  /** 1.2 m in front of AprilTag {@code id}, facing it. */
  static Pose2d inFrontOf(int id) {
    Pose2d tag = RobotState.FIELD.get().getTagPose(id).orElseThrow().toPose2d();
    return tag.transformBy(new Transform2d(1.2, 0, Rotation2d.PI));
  }

  private static void check(String alliance, int... tags) {
    StateBench.alliance(alliance);
    for (int id : tags) {
      StateBench.place(inFrontOf(id));
      assertEquals(id, RobotState.getReefAlignData().closestReefTag(), "On " + alliance + ", the robot is right in front of reef tag " + id + ".");
    }
  }

  @Test
  @DisplayName("On blue, in front of each face of the blue reef")
  void blueReef() {
    check("blue", 17, 18, 19, 20, 21, 22);
  }

  @Test
  @DisplayName("On red, in front of each face of the red reef")
  void redReef() {
    check("red", 6, 7, 8, 9, 10, 11);
  }
}
