package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.commands.DriveCommands;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.hardware.hal.AllianceStationID;
import org.wpilib.hardware.hal.RobotMode;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.simulation.DriverStationSim;

@Tag("reef-rotation-modes")
@DisplayName("Which way to turn")
class RotationModesTest extends RedundancyLessonTest {
  private static RecordingDrive drive;

  @BeforeEach
  void setUp() {
    if (drive == null) drive = new RecordingDrive();
    DriverStationSim.setAllianceStationId(AllianceStationID.BLUE_1);
    DriverStationSim.notifyNewData();
    enable(RobotMode.TELEOPERATED);
  }

  @Test
  @DisplayName("Normally the right stick turns the robot, up to its top turning speed")
  void stick() {
    assertEquals(DriveSticks.maxTurn(), drive.drive(DriveSticks.sticks(drive, 0, 0, 1)).omega, 0.01, "The turn stick all the way: the drive's max angular speed.");
    assertEquals(-DriveSticks.maxTurn(), drive.drive(DriveSticks.sticks(drive, 0, 0, -1)).omega, 0.01, "And the other way.");
  }

  @Test
  @DisplayName("Barge align turns the robot to face the barge, whatever the stick says")
  void barge() {
    // On blue's half, facing 60°: the barge is straight ahead at 0°, so turn right.
    StateBench.place(new Pose2d(3, 3, Rotation2d.fromDegrees(60)));
    double omega = drive.drive(DriveCommands.joystickDrive(drive, () -> 0, () -> 0, () -> 1, () -> false, () -> true, () -> false), 3).omega;
    assertTrue(omega < -0.05, "Barge align (facing 60°, the barge at 0°) should turn right, ignoring the stick; omega was " + omega + ".");
  }

  @Test
  @DisplayName("Climb align turns the robot to face its cage")
  void climb() {
    StateBench.place(new Pose2d(3, 3, Rotation2d.fromDegrees(-50)));
    double omega = drive.drive(DriveCommands.joystickDrive(drive, () -> 0, () -> 0, () -> -1, () -> false, () -> false, () -> true), 3).omega;
    assertTrue(omega > 0.05, "Climb align on blue (facing -50°, the goal at 0°) should turn left, ignoring the stick; omega was " + omega + ".");
  }
}
