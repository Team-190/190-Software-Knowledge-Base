package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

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
  @BeforeEach
  void facing() {
    HorsePose.at(new Pose2d(3, 4, Rotation2d.fromDegrees(30)));
  }

  @Test
  @DisplayName("Facing the aim angle, the robot is aimed")
  void aimed() {
    HorseMechanisms.aimOff(0);
    assertTrue(V3_HorseCompositeCommands.isAimedForShot(), "The heading matches the aim angle.");
  }

  @Test
  @DisplayName("A degree off still counts as aimed")
  void close() {
    HorseMechanisms.aimOff(1);
    assertTrue(V3_HorseCompositeCommands.isAimedForShot(), "Nobody turns to the exact degree. The helper has a tolerance.");
  }

  @Test
  @DisplayName("Ten degrees off isn't aimed")
  void off() {
    HorseMechanisms.aimOff(10);
    assertFalse(V3_HorseCompositeCommands.isAimedForShot(), "Ten degrees off would miss.");
    HorseMechanisms.aimOff(-10);
    assertFalse(V3_HorseCompositeCommands.isAimedForShot(), "Off the other way misses too.");
  }
}
