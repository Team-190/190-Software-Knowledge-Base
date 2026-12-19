package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.v3_Horse.V3_HorseConstants;
import first.robot.v3_Horse.commands.V3_HorseDriveCommands;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.command2.Command;
import org.wpilib.hardware.hal.AllianceStationID;
import org.wpilib.hardware.hal.RobotMode;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.simulation.DriverStationSim;

@Tag("16-point-at-hub")
@DisplayName("16 Point at the hub")
class L16PointAtHubTest extends HorseLessonTest {
  private static RecordingDrive drive;

  @BeforeEach
  void setUp() {
    if (drive == null) drive = new RecordingDrive();
    DriverStationSim.setAllianceStationId(AllianceStationID.BLUE_1);
    enable(RobotMode.TELEOPERATED);
  }

  private static Command turn(double fromDegrees, double toDegrees) {
    return V3_HorseDriveCommands.rotateToAngle(
        drive,
        V3_HorseConstants.DRIVE_CONSTANTS,
        () -> Rotation2d.fromDegrees(fromDegrees),
        () -> Rotation2d.fromDegrees(toDegrees));
  }

  @Test
  @DisplayName("Asked to face to the left, the robot turns left")
  void turnsLeft() {
    double omega = drive.drive(turn(0, 90), 10).omega;
    assertTrue(omega > 0, "Left is counterclockwise, a positive turn speed. It was " + omega + ".");
  }

  @Test
  @DisplayName("Asked to face to the right, the robot turns right")
  void turnsRight() {
    double omega = drive.drive(turn(0, -90), 10).omega;
    assertTrue(omega < 0, "Right is clockwise, a negative turn speed. It was " + omega + ".");
  }

  @Test
  @DisplayName("Already facing the goal, the robot holds still")
  void holds() {
    assertEquals(0, drive.drive(turn(45, 45), 10).omega, 0.05, "No turning when it's already pointed there.");
  }
}
