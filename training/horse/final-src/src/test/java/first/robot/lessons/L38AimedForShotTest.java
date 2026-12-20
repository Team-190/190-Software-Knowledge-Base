package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.testing.Peek;
import first.robot.v3_Horse.commands.V3_HorseCompositeCommands;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;

@Tag("38-aimed-for-shot")
@DisplayName("38 Are we pointed at the target?")
class L38AimedForShotTest extends HorseLessonTest {
  /** What your isAimedForShot() answers. (Nothing calls it until the next lesson, so the test asks it.) */
  private static boolean isAimed() {
    return Peek.<Boolean>callStatic(V3_HorseCompositeCommands.class, "isAimedForShot");
  }

  @BeforeEach
  void facing() {
    HorsePose.at(new Pose2d(3, 4, Rotation2d.fromDegrees(30)));
  }

  @Test
  @DisplayName("Facing the aim angle, the robot is aimed")
  void aimed() {
    HorseMechanisms.aimOff(0);
    assertTrue(isAimed(), "The heading matches the aim angle.");
  }

  @Test
  @DisplayName("A degree off still counts as aimed")
  void close() {
    HorseMechanisms.aimOff(1);
    assertTrue(isAimed(), "Nobody turns to the exact degree. The helper has a tolerance.");
  }

  @Test
  @DisplayName("Ten degrees off isn't aimed")
  void off() {
    HorseMechanisms.aimOff(10);
    assertFalse(isAimed(), "Ten degrees off would miss.");
    HorseMechanisms.aimOff(-10);
    assertFalse(isAimed(), "Off the other way misses too.");
  }
}
