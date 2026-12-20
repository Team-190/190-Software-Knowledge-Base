package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

/** Builds the real robot with your code (no robot attached) and checks what its drivetrain is made of. */
@Tag("real-drive")
@DisplayName("A drivetrain on the real robot")
class RealDriveTest extends DoomSpiralLessonTest {
  private static final String[] CORNERS = {"front-left", "front-right", "back-left", "back-right"};

  @Test
  @DisplayName("On the real robot, the drivetrain reads the real gyro")
  void realGyro() {
    assertEquals("GyroIOPigeon2", realPart("drive.gyroIO"), "On the real robot, DoomSpiral's gyro is a Pigeon 2.");
  }

  @Test
  @DisplayName("On the real robot, every corner drives real motors")
  void realModules() {
    for (int i = 0; i < 4; i++) {
      assertEquals(
          "SwerveModuleIOTalonFX",
          realPart("drive.modules[" + i + "].io"),
          "On the real robot, the " + CORNERS[i] + " module should talk to its TalonFX motors.");
    }
  }
}
