package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.FieldConstants.Reef.ReefState;
import first.robot.RobotState;
import first.robot.commands.DriveCommands;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.hardware.hal.RobotMode;
import org.wpilib.math.geometry.Translation2d;

/**
 * Auto-align onto a reef post. The error, its PID, turning the speeds back to the field, and where
 * the controllers start only show together: until the last of the four lessons, the robot can't line
 * up at all. So they're all checked at that lesson.
 */
class AlignTest extends RedundancyLessonTest {
  private static RecordingDrive drive;

  @BeforeEach
  void on() {
    if (drive == null) drive = new RecordingDrive();
    enable(RobotMode.TELEOPERATED);
  }

  @AfterEach
  void putBack() {
    RobotState.setReefHeight(ReefState.STOW);
  }

  private static void reaches(Translation2d off, String where) {
    AlignBench b = new AlignBench(drive).from(off);
    b.run(DriveCommands.autoAlignReefCoral(drive), 300);
    assertTrue(b.distance() < 0.05, "Starting " + where + " of the post, the robot should end up on it; it's " + b.distance() + " m away. (Closest it got: " + b.distances.stream().mapToDouble(d -> d).min().orElse(0) + " m.)");
  }

  @Test
  @Tag("reef-align-bug")
  @DisplayName("From beside the post, the robot slides onto it")
  void beside() {
    reaches(new Translation2d(0.25, -0.3), "0.4 m to one side");
  }

  @Test
  @Tag("reef-align-bug")
  @DisplayName("From the other side too")
  void otherSide() {
    reaches(new Translation2d(-0.3, 0.25), "0.4 m to the other side");
  }

  @Test
  @Tag("reef-align-bug")
  @DisplayName("Twice in a row, each align heads straight for the post")
  void straightEveryTime() {
    for (Translation2d off : new Translation2d[] {new Translation2d(0.25, -0.3), new Translation2d(-0.4, 0.1)}) {
      AlignBench b = new AlignBench(drive).from(off);
      b.run(DriveCommands.autoAlignReefCoral(drive), 300);
      double start = b.distances.get(0);
      double worst = b.distances.stream().mapToDouble(d -> d).max().orElse(0);
      assertTrue(worst < start + 0.02, "Starting " + start + " m from the post, the robot first drove away, to " + worst + " m. Where do the X and Y controllers start planning from?");
      assertTrue(b.distance() < 0.05, "And it should end up on the post (it's " + b.distance() + " m away).");
    }
  }
}
