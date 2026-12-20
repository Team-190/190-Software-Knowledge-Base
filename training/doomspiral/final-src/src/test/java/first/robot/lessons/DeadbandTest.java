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
import org.wpilib.simulation.DriverStationSim;

/**
 * Pushes the sticks into the robot's joystick drive and checks the speeds it asks the drivetrain for.
 * However you shape the sticks, what comes out is what counts. The deadband's results only reach
 * the drivetrain once the next lesson turns them into speeds, so they are checked with that lesson.
 */
@Tag("shared-field-velocities")
@DisplayName("From stick to speed: the deadband from the lesson before")
class DeadbandTest extends DoomSpiralLessonTest {
  private static final double DEADBAND = DriveSticks.deadband();
  private static RecordingDrive drive;

  @BeforeEach
  void setUp() {
    if (drive == null) drive = new RecordingDrive();
    DriverStationSim.setAllianceStationId(AllianceStationID.BLUE_1);
    enable(RobotMode.TELEOPERATED);
  }

  private static ChassisVelocities sticks(double x, double y, double turn) {
    return drive.drive(DriveSticks.sticks(drive, x, y, turn));
  }

  private static double max() {
    return drive.getMaxLinearSpeedMetersPerSec();
  }

  @Test
  @DisplayName("A stick that is barely pushed counts as not pushed")
  void smallPushIgnored() {
    ChassisVelocities v = sticks(DEADBAND * 0.5, 0, 0);
    assertEquals(0, Math.hypot(v.vx, v.vy), 1e-9, "A worn stick rests a little off center. That shouldn't drive the robot.");
    assertEquals(0, sticks(0, 0, -DEADBAND * 0.5).omega, 1e-9, "The turn stick needs a deadband too.");
  }

  @Test
  @DisplayName("A stick pushed all the way is full speed, in the direction it's pushed")
  void fullPush() {
    ChassisVelocities v = sticks(0, 1, 0);
    assertEquals(max(), v.vy, 0.01, "All the way left should be full speed to the left.");
    assertEquals(0, v.vx, 0.01, "Pushed straight left, there should be no forward part.");
    double maxTurn = drive.getMaxAngularSpeedRadPerSec();
    assertEquals(maxTurn, sticks(0, 0, 1).omega, 0.01, "The turn stick all the way should be full turning speed.");
    assertEquals(-maxTurn, sticks(0, 0, -1).omega, 0.01, "Turning the other way keeps its sign.");
  }

  @Test
  @DisplayName("Diagonal pushes keep their direction")
  void diagonal() {
    ChassisVelocities v = sticks(0.6, 0.6, 0);
    assertTrue(Math.hypot(v.vx, v.vy) > 0.3 * max(), "A firm diagonal push should come out as a real push.");
    assertEquals(v.vx, v.vy, 0.01, "A push up-and-left at 45° should come out at 45°.");
  }

  @Test
  @DisplayName("Half a push is much less than half speed, for fine control")
  void squared() {
    double half = sticks(0.5, 0, 0).vx / max();
    assertTrue(half > 0 && half < 0.4, "Half a push came out as " + half + " of full speed. Small pushes should be gentle, so speed grows faster than the stick.");
  }
}
