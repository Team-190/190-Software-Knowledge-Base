package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.hardware.hal.AllianceStationID;
import org.wpilib.hardware.hal.RobotMode;
import org.wpilib.math.kinematics.ChassisVelocities;
import org.wpilib.math.util.MathUtil;
import org.wpilib.simulation.DriverStationSim;

/** Lessons 7-9 together: the deadband, squaring, and top speed only show once speeds come out (lesson 9). */
@Tag("reef-max-speed")
@DisplayName("From stick to speed")
class StickToSpeedTest extends RedundancyLessonTest {
  private static RecordingDrive drive;

  @BeforeEach
  void setUp() {
    if (drive == null) drive = new RecordingDrive();
    DriverStationSim.setAllianceStationId(AllianceStationID.BLUE_1);
    DriverStationSim.notifyNewData();
    enable(RobotMode.TELEOPERATED);
  }

  private static ChassisVelocities sticks(double x, double y) {
    return drive.drive(DriveSticks.sticks(drive, x, y, 0));
  }

  @Test
  @DisplayName("The stick all the way forward (or left) is the drive's top speed, in m/s")
  void topSpeed() {
    ChassisVelocities v = sticks(1, 0);
    assertEquals(DriveSticks.maxSpeed(), v.vx, 0.01, "Full stick forward should be the drive's max linear speed (DRIVE_CONFIG), in m/s.");
    assertEquals(0, v.vy, 0.01, "Straight forward shouldn't slide sideways.");
    assertEquals(DriveSticks.maxSpeed(), sticks(0, 1).vy, 0.01, "Full stick left should be top speed to the left (+y).");
  }

  @Test
  @DisplayName("A stick that is barely pushed counts as not pushed (the deadband)")
  void deadband() {
    assertTrue(Math.abs(sticks(0.5, 0).vx) > 0.01, "Half a push should drive (check top speed first).");
    ChassisVelocities v = sticks(DriveSticks.deadband() * 0.5, 0);
    assertEquals(0, Math.hypot(v.vx, v.vy), 1e-9, "A worn stick rests a little off center. That shouldn't drive the robot.");
  }

  @Test
  @DisplayName("Half a push is much less than half speed (squared), and diagonals keep their direction")
  void squared() {
    double half = sticks(0.5, 0).vx / DriveSticks.maxSpeed();
    double shaped = Math.pow(MathUtil.applyDeadband(0.5, DriveSticks.deadband()), 2);
    assertEquals(shaped, half, 0.01, "Half a push came out as " + half + " of top speed. Deadband the push, then square it.");
    ChassisVelocities d = sticks(0.6, 0.6);
    assertEquals(d.vx, d.vy, 0.01, "A push up-and-left at 45° should come out at 45°: square the magnitude, not x and y separately.");
  }
}
