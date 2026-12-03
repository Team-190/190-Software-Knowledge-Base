package first.robot.util;

import choreo.auto.AutoFactory;
import choreo.trajectory.SwerveSample;
import edu.wpi.team190.gompeilib.core.GompeiLib;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveDrive;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveDriveConstants;
import java.util.function.Consumer;
import java.util.function.Supplier;
import org.littletonrobotics.junction.Logger;
import org.wpilib.math.controller.PIDController;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.kinematics.ChassisVelocities;
import org.wpilib.math.util.Units;

/**
 * Choreo trajectory following for a GompeiLib SwerveDrive.
 *
 * <p>2k26's GompeiLib SwerveDrive had this built in ({@code getAutoFactory()} and {@code
 * choreoDrive(SwerveSample)}). The current GompeiLib doesn't, so DoomSpiral keeps the same logic
 * here: follow each sample's velocity (feedforward) and correct position and heading with PID.
 */
public final class ChoreoAutos {
  private static AutoFactory factory;

  private ChoreoAutos() {}

  /** Call once from the RobotContainer, after the drive is built. */
  public static void configure(
      SwerveDrive drive,
      SwerveDriveConstants driveConstants,
      Supplier<Pose2d> robotPose,
      Consumer<Pose2d> resetPose) {
    double period = GompeiLib.getLoopPeriod();
    PIDController x =
        new PIDController(
            driveConstants.autoTranslationGains.kP().get(), 0.0, driveConstants.autoTranslationGains.kD().get(), period);
    PIDController y =
        new PIDController(
            driveConstants.autoTranslationGains.kP().get(), 0.0, driveConstants.autoTranslationGains.kD().get(), period);
    PIDController heading =
        new PIDController(
            driveConstants.autoRotationGains.kP().get(), 0.0, driveConstants.autoRotationGains.kD().get(), period);
    heading.enableContinuousInput(-Math.PI, Math.PI);
    heading.setTolerance(Units.degreesToRadians(1.0));

    Consumer<SwerveSample> follow =
        sample -> {
          Pose2d pose = robotPose.get();
          ChassisVelocities fieldRelative =
              new ChassisVelocities(
                  sample.vx + x.calculate(pose.getX(), sample.x),
                  sample.vy + y.calculate(pose.getY(), sample.y),
                  sample.omega + heading.calculate(pose.getRotation().getRadians(), sample.heading));
          drive.runVelocity(fieldRelative.toRobotRelative(Rotation2d.fromRadians(sample.heading)));
          Logger.recordOutput("Auto/Setpoint", sample.getPose());
        };
    factory = new AutoFactory(robotPose, resetPose, follow, true, drive);
  }

  /** The factory autos build their routines from ({@code drive.getAutoFactory()} in 2k26). */
  public static AutoFactory factory() {
    if (factory == null) throw new IllegalStateException("ChoreoAutos.configure(...) wasn't called");
    return factory;
  }
}
