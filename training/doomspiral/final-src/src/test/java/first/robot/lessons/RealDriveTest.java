package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import edu.wpi.team190.gompeilib.core.io.components.inertial.GyroIOPigeon2;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveDrive;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveModuleIOTalonFX;
import first.robot.testing.Peek;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotContainer;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.command2.CommandScheduler;

@Tag("real-drive")
@DisplayName("A drivetrain on the real robot")
class RealDriveTest extends DoomSpiralLessonTest {
  private static SwerveDrive drive;

  /**
   * Built once: the real drive starts a thread that reads the motors, and there's no hardware here
   * for it to read, so it's taken off the scheduler right away.
   */
  @BeforeAll
  static void build() {
    drive = V1_DoomSpiralRobotContainer.realDrive(V1_DoomSpiralRobotContainer.realGyro());
    if (drive != null) CommandScheduler.getInstance().unregisterSubsystem(drive);
  }

  private static final String[] CORNERS = {"front-left", "front-right", "back-left", "back-right"};

  @Test
  @DisplayName("On the real robot, the drivetrain reads the real gyro")
  void realGyro() {
    assertNotNull(drive, "realGyro() and realDrive(gyro) should build the real robot's drivetrain.");
    assertInstanceOf(GyroIOPigeon2.class, Peek.field(drive, "gyroIO"), "DoomSpiral's gyro is a Pigeon 2.");
  }

  @Test
  @DisplayName("On the real robot, every corner drives real motors")
  void realModules() {
    assertNotNull(drive, "realGyro() and realDrive(gyro) should build the real robot's drivetrain.");
    Object[] modules = Peek.field(drive, "modules");
    for (int i = 0; i < 4; i++) {
      assertInstanceOf(
          SwerveModuleIOTalonFX.class,
          Peek.field(modules[i], "io"),
          "The " + CORNERS[i] + " module should talk to its TalonFX motors.");
    }
  }
}
