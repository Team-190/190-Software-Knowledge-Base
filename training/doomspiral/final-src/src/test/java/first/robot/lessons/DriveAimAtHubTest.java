package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.commands.shared.DriveCommands;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralConstants;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotState;
import first.robot.testing.Peek;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.kinematics.ChassisVelocities;

@Tag("drive-aim-at-hub")
@DisplayName("Drive: aim at the hub")
class DriveAimAtHubTest extends DoomSpiralRobotStateTest {
  @AfterEach
  void putBack() {
    bench.at(DoomRobotStateBench.pose(0, 0, 0));
  }

  @ParameterizedTest(name = "facing {0}°, hub at {1}°")
  @CsvSource({"0, 60", "0, -60", "90, 170", "-120, 150"})
  @DisplayName("It turns in place, the short way toward the hub angle")
  void turns(double heading, double target) {
    bench.at(DoomRobotStateBench.pose(3, 4, heading));
    Peek.setStatic(V1_DoomSpiralRobotState.class, "robotToHubAngle", Rotation2d.fromDegrees(target));
    RecordingDrive drive = new RecordingDrive();
    // Hold the hub angle still (RobotState isn't running) while the command runs.
    ChassisVelocities v = drive.drive(DriveCommands.aimAtHub(drive, V1_DoomSpiralConstants.DRIVE_CONSTANTS), 3);
    assertEquals(0, Math.hypot(v.vx, v.vy), 1e-6, "Aiming turns in place: no x or y speed.");
    double shortWay = Rotation2d.fromDegrees(target).minus(Rotation2d.fromDegrees(heading)).getDegrees();
    assertTrue(Math.signum(v.omega) == Math.signum(shortWay) && Math.abs(v.omega) > 0.05,
        "Facing " + heading + "° with the hub at " + target + "°, the robot should turn " + (shortWay > 0 ? "left (positive)" : "right (negative)") + "; omega was " + v.omega + ".");
  }

  @ParameterizedTest(name = "facing {0}°")
  @CsvSource({"30", "-100"})
  @DisplayName("Already facing the hub angle, it holds still")
  void holds(double heading) {
    bench.at(DoomRobotStateBench.pose(3, 4, heading));
    Peek.setStatic(V1_DoomSpiralRobotState.class, "robotToHubAngle", Rotation2d.fromDegrees(heading));
    RecordingDrive drive = new RecordingDrive();
    ChassisVelocities v = drive.drive(DriveCommands.aimAtHub(drive, V1_DoomSpiralConstants.DRIVE_CONSTANTS), 3);
    assertEquals(0, v.omega, 0.05, "Already aimed: no turning.");
  }
}
