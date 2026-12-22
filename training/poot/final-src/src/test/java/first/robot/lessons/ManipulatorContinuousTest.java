package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.team190.gompeilib.subsystems.arm.ArmConstants.ArmParameters;
import first.robot.subsystems.v3_Poot.superstructure.manipulator.V3_PootManipulatorConstants;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("poot-manipulator-continuous")
@DisplayName("An arm that spins all the way around")
class ManipulatorContinuousTest extends PootLessonTest {
  @Test
  @DisplayName("The arm covers the whole circle, and wraps around")
  void wholeCircle() {
    ArmParameters p = V3_PootManipulatorConstants.ARM_CONSTANTS.armParameters;
    assertEquals(360.0, p.maxAngle().getDegrees() - p.minAngle().getDegrees(), 0.01, "The arm has no hard stops: its range is a full turn.");
    assertEquals(-180.0, p.minAngle().getDegrees(), 0.01, "Angles here run from -180° to 180°.");
    assertTrue(p.continuousOutput(), "Going from 170° to -170° should take the short way, through 180°: the output is continuous.");
  }
}
