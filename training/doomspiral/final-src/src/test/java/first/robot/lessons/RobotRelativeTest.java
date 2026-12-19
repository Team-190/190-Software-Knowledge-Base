package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.hardware.hal.AllianceStationID;
import org.wpilib.hardware.hal.RobotMode;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.kinematics.ChassisVelocities;
import org.wpilib.simulation.DriverStationSim;

@Tag("shared-robot-relative")
@DisplayName("Field-relative to robot-relative")
class RobotRelativeTest extends DoomSpiralLessonTest {
  private static RecordingDrive drive;

  @BeforeEach
  void setUp() {
    if (drive == null) drive = new RecordingDrive();
    DriverStationSim.setAllianceStationId(AllianceStationID.BLUE_1);
    DriverStationSim.notifyNewData();
    enable(RobotMode.TELEOPERATED);
  }

  @AfterEach
  void blue() {
    DriverStationSim.setAllianceStationId(AllianceStationID.BLUE_1);
    DriverStationSim.notifyNewData();
  }

  private static double max() {
    return drive.getMaxLinearSpeedMetersPerSec();
  }

  @Test
  @DisplayName("Facing down the field, forward on the stick is forward for the robot")
  void facingForward() {
    ChassisVelocities v = drive.drive(DriveSticks.sticks(drive, 1, 0, 0, Rotation2d.ZERO));
    assertEquals(max(), v.vx, 0.01, "Facing away from the driver, field forward and robot forward are the same.");
  }

  @Test
  @DisplayName("Turned to face left, forward on the stick still drives down the field")
  void facingLeft() {
    ChassisVelocities v = drive.drive(DriveSticks.sticks(drive, 1, 0, 0, Rotation2d.fromDegrees(90)));
    assertEquals(0, v.vx, 0.01, "The robot faces left, so down the field isn't its front.");
    assertEquals(-max(), v.vy, 0.01, "Down the field is to the robot's right when it faces left.");
  }

  @Test
  @DisplayName("Turning speed is the same whichever way the robot faces")
  void omegaUnchanged() {
    ChassisVelocities v = drive.drive(DriveSticks.sticks(drive, 0, 0, 1, Rotation2d.fromDegrees(135)));
    assertEquals(drive.getMaxAngularSpeedRadPerSec(), v.omega, 0.01, "Turning doesn't depend on heading.");
  }

  @Test
  @DisplayName("On the red alliance, forward on the stick drives away from the red driver station")
  void red() {
    DriverStationSim.setAllianceStationId(AllianceStationID.RED_1);
    DriverStationSim.notifyNewData();
    ChassisVelocities v = drive.drive(DriveSticks.sticks(drive, 1, 0, 0, Rotation2d.fromDegrees(90)));
    assertEquals(0, v.vx, 0.01, "The robot faces across the field, so neither driver's forward is its front.");
    assertEquals(max(), v.vy, 0.01, "Red drivers stand at the other end. For them, forward is toward the blue wall, which is to the robot's left here.");
  }
}
