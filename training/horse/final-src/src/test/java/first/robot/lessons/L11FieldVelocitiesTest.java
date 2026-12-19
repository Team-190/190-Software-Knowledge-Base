package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.v3_Horse.commands.V3_HorseDriveCommands;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.hardware.hal.AllianceStationID;
import org.wpilib.hardware.hal.RobotMode;
import org.wpilib.math.kinematics.ChassisVelocities;
import org.wpilib.simulation.DriverStationSim;

@Tag("11-field-velocities")
@DisplayName("11 From stick to speed")
class L11FieldVelocitiesTest extends HorseLessonTest {
  private static RecordingDrive drive;

  @BeforeEach
  void setUp() {
    if (drive == null) drive = new RecordingDrive();
    DriverStationSim.setAllianceStationId(AllianceStationID.BLUE_1);
    enable(RobotMode.TELEOPERATED);
  }

  @Test
  @DisplayName("The stick all the way forward asks for the drive's top speed")
  void topSpeed() {
    ChassisVelocities v = drive.drive(HorseDrive.sticks(drive, 1, 0, 0));
    assertEquals(drive.getMaxLinearSpeedMetersPerSec(), v.vx, 0.01, "Full stick should be the drive's max linear speed, in m/s.");
    assertEquals(0, v.vy, 0.01, "Straight forward shouldn't slide sideways.");
  }

  @Test
  @DisplayName("The stick all the way left asks for top speed to the left")
  void left() {
    ChassisVelocities v = drive.drive(HorseDrive.sticks(drive, 0, 1, 0));
    assertEquals(drive.getMaxLinearSpeedMetersPerSec(), v.vy, 0.01, "Left is +y.");
  }

  @Test
  @DisplayName("Half a push asks for less than top speed")
  void half() {
    ChassisVelocities v = drive.drive(HorseDrive.sticks(drive, 0.5, 0, 0));
    double fraction = v.vx / drive.getMaxLinearSpeedMetersPerSec();
    double magnitude = V3_HorseDriveCommands.shapeStick(0.5, 0, HorseDrive.deadband()).getNorm();
    assertEquals(magnitude, fraction, 0.01, "The magnitude from the deadband step already says what fraction of top speed to use.");
  }

  @Test
  @DisplayName("The turn stick all the way asks for the drive's top turning speed")
  void turn() {
    ChassisVelocities v = drive.drive(HorseDrive.sticks(drive, 0, 0, 1));
    assertEquals(drive.getMaxAngularSpeedRadPerSec(), v.omega, 0.01, "Full turn should be the drive's max angular speed, in rad/s.");
  }
}
