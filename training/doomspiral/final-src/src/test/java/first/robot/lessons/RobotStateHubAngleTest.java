package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotState;
import first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooterConstants;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Translation2d;

@Tag("robotstate-hub-angle")
@DisplayName("RobotState: which way to face")
class RobotStateHubAngleTest extends DoomSpiralRobotStateTest {
  @ParameterizedTest(name = "{0} at ({1}, {2})")
  @CsvSource({"blue, 2, 4, 0", "blue, 5.5, 1.5, 120", "blue, 2.5, 7, -60", "red, 14, 4, 0", "red, 12, 6.5, 200"})
  @DisplayName("Facing robotToHubAngle, the shooter points at the hub")
  void pointsAtHub(String alliance, double x, double y, double heading) {
    DoomRobotStateBench.alliance(alliance);
    bench.at(DoomRobotStateBench.pose(x, y, heading));
    // Turn to the angle it says a few times (where the shooter is depends on which way the robot faces).
    for (int i = 0; i < 4; i++) bench.at(new Pose2d(x, y, V1_DoomSpiralRobotState.getRobotToHubAngle()));
    Pose2d shooter = V1_DoomSpiralRobotState.getHubZonePose().transformBy(V1_DoomSpiralShooterConstants.SHOOTER_POSE);
    Translation2d toHub = DoomRobotStateBench.hub().minus(shooter.getTranslation());
    double miss = Math.abs(toHub.rotateBy(shooter.getRotation().unaryMinus()).getY());
    double ahead = toHub.rotateBy(shooter.getRotation().unaryMinus()).getX();
    assertTrue(ahead > 0, "Facing robotToHubAngle, the hub should be in front of the shooter, not behind it. (The shooter faces its own way on the robot: SHOOTER_POSE's rotation.)");
    assertTrue(miss < 0.05, "Facing robotToHubAngle, the shooter's aim misses the hub by " + String.format("%.2f", miss) + " m. Aim from where the shooter is, and take its rotation into account.");
  }
}
