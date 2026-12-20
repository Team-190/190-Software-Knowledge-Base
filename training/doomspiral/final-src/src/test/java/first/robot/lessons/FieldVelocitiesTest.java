package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.hardware.hal.AllianceStationID;
import org.wpilib.hardware.hal.RobotMode;
import org.wpilib.math.kinematics.ChassisVelocities;
import org.wpilib.math.util.MathUtil;
import org.wpilib.simulation.DriverStationSim;

@Tag("shared-field-velocities")
@DisplayName("Stick to speed")
class FieldVelocitiesTest extends DoomSpiralLessonTest {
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
    ChassisVelocities v = drive.drive(DriveSticks.sticks(drive, 1, 0, 0));
    assertEquals(drive.getMaxLinearSpeedMetersPerSec(), v.vx, 0.01, "Full stick should be the drive's max linear speed, in m/s.");
    assertEquals(0, v.vy, 0.01, "Straight forward shouldn't slide sideways.");
  }

  @Test
  @DisplayName("The stick all the way left asks for top speed to the left")
  void left() {
    ChassisVelocities v = drive.drive(DriveSticks.sticks(drive, 0, 1, 0));
    assertEquals(drive.getMaxLinearSpeedMetersPerSec(), v.vy, 0.01, "Left is +y.");
  }

  @Test
  @DisplayName("Half a push asks for less than top speed")
  void half() {
    ChassisVelocities v = drive.drive(DriveSticks.sticks(drive, 0.5, 0, 0));
    double fraction = v.vx / drive.getMaxLinearSpeedMetersPerSec();
    // The deadband lesson's stick shaping: the deadbanded push, squared.
    double shaped = Math.pow(MathUtil.applyDeadband(0.5, DriveSticks.deadband()), 2);
    assertEquals(shaped, fraction, 0.01, "The shaped stick from the deadband lesson already says what fraction of top speed to use.");
  }

  @Test
  @DisplayName("The turn stick all the way asks for the drive's top turning speed")
  void turn() {
    ChassisVelocities v = drive.drive(DriveSticks.sticks(drive, 0, 0, 1));
    assertEquals(drive.getMaxAngularSpeedRadPerSec(), v.omega, 0.01, "Full turn should be the drive's max angular speed, in rad/s.");
  }
}
