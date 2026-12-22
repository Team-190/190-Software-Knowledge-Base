package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.FieldConstants.Reef.ReefPose;
import first.robot.FieldConstants.Reef.ReefState;
import first.robot.RobotState;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("reef-toggle-post")
@DisplayName("Toggle the reef post")
class ToggleReefPostTest extends RedundancyLessonTest {
  @AfterEach
  void putBack() {
    RobotState.setReefPost(ReefPose.LEFT);
    RobotState.setReefHeight(ReefState.STOW);
  }

  @Test
  @DisplayName("Toggling switches LEFT to RIGHT and back")
  void flips() {
    RobotState.setReefPost(ReefPose.LEFT);
    RobotState.toggleReefPost();
    assertEquals(ReefPose.RIGHT, RobotState.getOIData().currentReefPost(), "From LEFT, a toggle picks RIGHT.");
    RobotState.toggleReefPost();
    assertEquals(ReefPose.LEFT, RobotState.getOIData().currentReefPost(), "From RIGHT, a toggle picks LEFT.");
  }

  @Test
  @DisplayName("Toggling keeps the height")
  void keepsHeight() {
    RobotState.setReefHeight(ReefState.L3);
    RobotState.setReefPost(ReefPose.RIGHT);
    RobotState.toggleReefPost();
    assertEquals(ReefState.L3, RobotState.getOIData().currentReefHeight(), "The driver picked L3. Switching posts shouldn't change that.");
  }
}
