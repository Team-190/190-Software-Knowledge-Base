package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.team190.gompeilib.subsystems.vision.data.VisionPoseObservation;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotState;
import first.robot.testing.Peek;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.linalg.VecBuilder;
import org.wpilib.system.Timer;

@Tag("robotstate-vision")
@DisplayName("RobotState: trusting vision")
class RobotStateVisionTest extends DoomSpiralRobotStateTest {
  /** The robot at x = 3 m; a camera says it's at x = 3.5 m. Returns where RobotState thinks it is after. */
  private double seenWhileTurning(double degreesPerSecond) {
    bench.at(new Pose2d(3, 4, Rotation2d.ZERO));
    Peek.setStatic(V1_DoomSpiralRobotState.class, "robotYawVelocity", Math.toRadians(degreesPerSecond));
    VisionPoseObservation seen =
        new VisionPoseObservation(new Pose2d(3.5, 4, Rotation2d.ZERO), Set.of(26), Timer.getTimestamp(), VecBuilder.fill(0.01, 0.01, 0.01));
    V1_DoomSpiralRobotState.addLocalizerVisionMeasurement(List.of(seen));
    return V1_DoomSpiralRobotState.getGlobalPose().getX();
  }

  @Test
  @DisplayName("Turning slowly, a camera's view moves the pose")
  void slow() {
    assertTrue(seenWhileTurning(15) > 3.2, "Turning at 15°/s, trust the camera: the pose should move toward what it saw.");
  }

  @Test
  @DisplayName("Turning fast (over 20°/s), it's ignored")
  void fast() {
    assertEquals(3, seenWhileTurning(40), 1e-6, "Turning at 40°/s, the picture is blurry: ignore it.");
    assertEquals(3, seenWhileTurning(-40), 1e-6, "Turning the other way counts too.");
  }
}
