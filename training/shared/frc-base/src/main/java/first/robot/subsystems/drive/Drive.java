package first.robot.subsystems.drive;

import static first.robot.subsystems.drive.DriveConstants.*;

import first.robot.Constants;
import org.littletonrobotics.junction.AutoLogOutput;
import org.littletonrobotics.junction.Logger;
import org.wpilib.command2.SubsystemBase;
import org.wpilib.driverstation.RobotState;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.kinematics.ChassisVelocities;
import org.wpilib.math.kinematics.SwerveDriveKinematics;
import org.wpilib.math.kinematics.SwerveDriveOdometry;
import org.wpilib.math.kinematics.SwerveModulePosition;
import org.wpilib.math.kinematics.SwerveModuleVelocity;

/**
 * Swerve drive. Every season track starts with this, so you can drive around the field while you
 * build the season's mechanisms. 190's real drive (in GompeiLib) adds a Pigeon 2 gyro, vision,
 * a high-frequency odometry thread, and torque-current control; the ideas are the same.
 */
public class Drive extends SubsystemBase {
  private final Module[] modules = new Module[4];
  private final SwerveDriveKinematics kinematics = new SwerveDriveKinematics(MODULE_TRANSLATIONS);
  private final SwerveModulePosition[] lastPositions = new SwerveModulePosition[4];
  private final SwerveDriveOdometry odometry;
  /** Heading from wheel motion. A real robot reads a gyro instead; the sim has none. */
  private Rotation2d heading = Rotation2d.ZERO;

  public Drive(ModuleIO frontLeft, ModuleIO frontRight, ModuleIO backLeft, ModuleIO backRight) {
    ModuleIO[] ios = {frontLeft, frontRight, backLeft, backRight};
    for (int i = 0; i < 4; i++) {
      modules[i] = new Module(ios[i], MODULE_NAMES[i]);
      lastPositions[i] = new SwerveModulePosition();
    }
    odometry = new SwerveDriveOdometry(kinematics, heading, lastPositions);
  }

  @Override
  public void periodic() {
    for (Module m : modules) m.periodic();

    SwerveModulePosition[] positions = getModulePositions();
    // Integrate how far each wheel moved since last loop into a change in heading.
    heading = heading.plus(Rotation2d.fromRadians(kinematics.toTwist2d(lastPositions, positions).dtheta));
    for (int i = 0; i < 4; i++) lastPositions[i] = positions[i];
    odometry.update(heading, positions);

    // A real motor controller goes limp when the robot is disabled; the sim needs to be told.
    if (RobotState.isDisabled()) for (Module m : modules) m.stop();
    Logger.recordOutput("SwerveStates/Measured", getModuleVelocities());
  }

  /** Drives at robot-relative speeds: vx forward, vy left (m/s), omega counter-clockwise (rad/s). */
  public void runVelocity(ChassisVelocities speeds) {
    // discretize() corrects for the robot rotating *during* the 20 ms loop, so it drives straight
    // while spinning.
    ChassisVelocities discrete = speeds.discretize(Constants.LOOP_PERIOD_SECONDS);
    SwerveModuleVelocity[] targets = kinematics.toSwerveModuleVelocities(discrete);
    targets = SwerveDriveKinematics.desaturateWheelVelocities(targets, MAX_LINEAR_SPEED);
    SwerveModuleVelocity[] applied = new SwerveModuleVelocity[4];
    for (int i = 0; i < 4; i++) applied[i] = modules[i].run(targets[i]);
    Logger.recordOutput("SwerveStates/Setpoints", targets);
    Logger.recordOutput("SwerveStates/SetpointsOptimized", applied);
  }

  public void stop() {
    runVelocity(new ChassisVelocities());
  }

  public SwerveModulePosition[] getModulePositions() {
    SwerveModulePosition[] out = new SwerveModulePosition[4];
    for (int i = 0; i < 4; i++) out[i] = modules[i].getPosition();
    return out;
  }

  public SwerveModuleVelocity[] getModuleVelocities() {
    SwerveModuleVelocity[] out = new SwerveModuleVelocity[4];
    for (int i = 0; i < 4; i++) out[i] = modules[i].getVelocity();
    return out;
  }

  /** Measured robot-relative speeds. */
  public ChassisVelocities getRobotVelocity() {
    return kinematics.toChassisVelocities(getModuleVelocities());
  }

  /** Where the robot thinks it is on the field. AdvantageScope draws this on the 2D/3D field. */
  @AutoLogOutput(key = "Odometry/Robot")
  public Pose2d getPose() {
    return odometry.getPose();
  }

  public Rotation2d getRotation() {
    return getPose().getRotation();
  }

  public void setPose(Pose2d pose) {
    odometry.resetPosition(heading, getModulePositions(), pose);
  }
}
