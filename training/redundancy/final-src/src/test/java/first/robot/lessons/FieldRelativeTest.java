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

@Tag("reef-field-relative")
@DisplayName("Field-relative driving")
class FieldRelativeTest extends RedundancyLessonTest {
  private static RecordingDrive drive;

  @BeforeEach
  void setUp() {
    if (drive == null) drive = new RecordingDrive();
    enable(RobotMode.TELEOPERATED);
  }

  @AfterEach
  void blue() {
    DriverStationSim.setAllianceStationId(AllianceStationID.BLUE_1);
    DriverStationSim.notifyNewData();
  }

  private static void alliance(AllianceStationID id) {
    DriverStationSim.setAllianceStationId(id);
    DriverStationSim.notifyNewData();
  }

  @Test
  @DisplayName("Turned to face left, forward on the stick still drives down the field")
  void facingLeft() {
    alliance(AllianceStationID.BLUE_1);
    ChassisVelocities v = drive.drive(DriveSticks.sticks(drive, 1, 0, 0, Rotation2d.fromDegrees(90)));
    assertEquals(0, v.vx, 0.01, "The robot faces left, so down the field isn't its front.");
    assertEquals(-DriveSticks.maxSpeed(), v.vy, 0.01, "Down the field is to the robot's right when it faces left.");
  }

  @Test
  @DisplayName("On red, forward on the stick drives away from the red driver station")
  void red() {
    alliance(AllianceStationID.RED_1);
    ChassisVelocities v = drive.drive(DriveSticks.sticks(drive, 1, 0, 0, Rotation2d.fromDegrees(90)));
    assertEquals(0, v.vx, 0.01, "The robot faces across the field, so neither driver's forward is its front.");
    assertEquals(DriveSticks.maxSpeed(), v.vy, 0.01, "Red drivers stand at the other end: their forward is toward the blue wall, to the robot's left here.");
  }

  @Test
  @DisplayName("Turning speed is the same whichever way the robot faces")
  void omega() {
    alliance(AllianceStationID.BLUE_1);
    assertEquals(DriveSticks.maxTurn(), drive.drive(DriveSticks.sticks(drive, 0, 0, 1, Rotation2d.fromDegrees(135))).omega, 0.01, "Turning doesn't depend on heading.");
  }
}
