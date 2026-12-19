package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveDrive;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotContainer;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.hardware.hal.RobotMode;
import org.wpilib.math.kinematics.ChassisVelocities;

@Tag("sim-drive")
@DisplayName("A drivetrain in simulation")
class SimDriveTest extends DoomSpiralLessonTest {
  @Test
  @DisplayName("In simulation, the robot has a drivetrain whose wheels turn when it drives")
  void simDriveMoves() {
    SwerveDrive drive = V1_DoomSpiralRobotContainer.simDrive();
    assertNotNull(drive, "simDrive() should build the simulated drivetrain.");
    enable(RobotMode.TELEOPERATED);
    double start = drive.getModulePositions()[0].distance;
    for (int i = 0; i < 50; i++) {
      drive.runVelocity(new ChassisVelocities(1.0, 0.0, 0.0));
      loops(1);
    }
    double rolled = drive.getModulePositions()[0].distance - start;
    assertTrue(
        rolled > 0.3,
        "Asked to drive forward at 1 m/s for a second, the front-left wheel rolled "
            + rolled
            + " m. Does each corner have a simulated module?");
  }
}
