package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveDrive;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.command2.Command;
import org.wpilib.command2.CommandScheduler;
import org.wpilib.hardware.hal.RobotMode;
import org.wpilib.math.kinematics.ChassisVelocities;

@Tag("08-sim-drive")
@DisplayName("08 A drivetrain in simulation")
class L08SimDriveTest extends HorseLessonTest {
  @Test
  @DisplayName("In simulation, the robot has a drivetrain whose wheels turn when it drives")
  void simDriveMoves() {
    SwerveDrive drive = simPart("drive");
    assertNotNull(drive, "In simulation, the robot container should build a drivetrain.");
    // Only this test drives: the joystick's default command (a later lesson) would ask for zero.
    CommandScheduler scheduler = CommandScheduler.getInstance();
    Command joystick = scheduler.getDefaultCommand(drive);
    scheduler.removeDefaultCommand(drive);
    enable(RobotMode.TELEOPERATED);
    double start = drive.getModulePositions()[0].distance;
    try {
      for (int i = 0; i < 50; i++) {
        drive.runVelocity(new ChassisVelocities(1.0, 0.0, 0.0));
        loops(1);
      }
    } finally {
      drive.runVelocity(new ChassisVelocities());
      if (joystick != null) scheduler.setDefaultCommand(drive, joystick);
    }
    // A wheel turned the other way rolls backward to drive forward, so only how far it rolled counts.
    double rolled = Math.abs(drive.getModulePositions()[0].distance - start);
    assertTrue(
        rolled > 0.3,
        "Asked to drive forward at 1 m/s for a second, the front-left wheel rolled "
            + rolled
            + " m. Does each corner have a simulated module?");
  }
}
