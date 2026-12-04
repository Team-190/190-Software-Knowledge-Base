package first.robot.v3_Horse;

import static org.wpilib.units.Units.Degrees;
import static org.wpilib.units.Units.Inches;
import static org.wpilib.units.Units.Meters;
import static org.wpilib.units.Units.MetersPerSecond;
import static org.wpilib.units.Units.MetersPerSecondPerSecond;
import static org.wpilib.units.Units.Radians;
import static org.wpilib.units.Units.RadiansPerSecond;
import static org.wpilib.units.Units.RadiansPerSecondPerSecond;

import edu.wpi.team190.gompeilib.core.utility.control.Gains;
import edu.wpi.team190.gompeilib.core.utility.control.constraints.AngularPositionConstraints;
import edu.wpi.team190.gompeilib.core.utility.control.constraints.LinearConstraints;
import edu.wpi.team190.gompeilib.core.utility.tunable.GompeiTunables;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveDriveConstants;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveDriveConstants.DriveConfig;
import edu.wpi.team190.gompeilib.subsystems.vision.VisionConstants.StaticLimelightConfig;
import edu.wpi.team190.gompeilib.subsystems.vision.camera.CameraType;
import org.wpilib.math.geometry.Rotation3d;
import org.wpilib.math.geometry.Transform3d;
import org.wpilib.math.system.DCMotor;
import org.wpilib.math.util.Units;

public class V3_HorseConstants {

  // #region drive-config
  public static final DriveConfig DRIVE_CONFIG =
      new DriveConfig(
          V3_HorseTunerConstants.kCANBus,
          V3_HorseTunerConstants.DrivetrainConstants.Pigeon2Id,
          V3_HorseTunerConstants.kSpeedAt12Volts.in(MetersPerSecond),
          V3_HorseTunerConstants.kWheelRadius.in(Meters),
          DCMotor.getKrakenX60Foc(1),
          DCMotor.getKrakenX44Foc(1),
          V3_HorseTunerConstants.FrontLeft,
          V3_HorseTunerConstants.FrontRight,
          V3_HorseTunerConstants.BackLeft,
          V3_HorseTunerConstants.BackRight,
          V3_HorseTunerConstants.kDriveClosedLoopOutput,
          V3_HorseTunerConstants.kSteerClosedLoopOutput,
          // #student 06-bumpers Horse's bumper-to-bumper width and length (measure the robot, or the CAD): 34.25 in by 32.25 in, in meters.
          Units.inchesToMeters(34.25), // width
          Units.inchesToMeters(32.25), // length
          // #else
          // 0.0, // width
          // 0.0, // length
          // #endstudent
          0.0,
          0.0,
          0.0,
          0.0,
          2.0);

  // #student 05-drive-gains Build Gains for the drive motors from V3_HorseTunerConstants.driveGains (prefix "Drive/Teleoperated/Drive").
  public static final Gains DRIVE_GAINS =
      Gains.builder()
          .withPrefix("Drive/Teleoperated/Drive")
          .withKP(V3_HorseTunerConstants.driveGains.kP)
          .withKD(V3_HorseTunerConstants.driveGains.kD)
          .withKS(V3_HorseTunerConstants.driveGains.kS)
          .withKV(V3_HorseTunerConstants.driveGains.kV)
          .build();
  // #else
  // public static final Gains DRIVE_GAINS = Gains.builder().withPrefix("Drive/Teleoperated/Drive").build();
  // #endstudent

  // #student 05-drive-gains Same for the steering motors, from steerGains (prefix "Drive/Teleoperated/Turn").
  public static final Gains TURN_GAINS =
      Gains.builder()
          .withPrefix("Drive/Teleoperated/Turn")
          .withKP(V3_HorseTunerConstants.steerGains.kP)
          .withKD(V3_HorseTunerConstants.steerGains.kD)
          .withKS(V3_HorseTunerConstants.steerGains.kS)
          .withKV(V3_HorseTunerConstants.steerGains.kV)
          .build();
  // #else
  // public static final Gains TURN_GAINS = Gains.builder().withPrefix("Drive/Teleoperated/Turn").build();
  // #endstudent
  // #endregion

  public static final Gains TRANSLATION_AUTO_GAINS = // TODO: Use Real Value
      Gains.builder().withPrefix("Drive/Auto/Translation").withKP(5.0).withKD(0.0).build();

  public static final Gains ROTATION_AUTO_GAINS = // TODO: Use Real Value
      Gains.builder().withPrefix("Drive/Auto/Rotation").withKP(5.0).withKD(0.0).build();

  public static final Gains AUTO_ALIGN_X_GAINS = // TODO: Use Real Value
      Gains.builder().withPrefix("Drive/Auto Align/X").withKP(3.0).withKD(0.15).build();

  public static final LinearConstraints AUTO_ALIGN_X_CONSTRAINTS = // TODO: Use Real Value
      LinearConstraints.builder()
          .withPrefix("Drive/Auto Align/X")
          .withMaxVelocity(MetersPerSecond.of(2.5))
          .withMaxAcceleration(MetersPerSecondPerSecond.of(4.0))
          .withGoalTolerance(Meters.of(0.03))
          .build();

  public static final Gains AUTO_ALIGN_Y_GAINS = // TODO: Use Real Value
      Gains.builder().withPrefix("Drive/Auto Align/Y").withKP(3.0).withKD(0.15).build();

  public static final LinearConstraints AUTO_ALIGN_Y_CONSTRAINTS = // TODO: Use Real Value
      LinearConstraints.builder()
          .withPrefix("Drive/Auto Align/Y")
          .withMaxVelocity(MetersPerSecond.of(2.5))
          .withMaxAcceleration(MetersPerSecondPerSecond.of(4.0))
          .withGoalTolerance(Meters.of(0.05))
          .build();

  public static final Gains AUTO_ALIGN_THETA_GAINS = // TODO: Use Real Value
      Gains.builder().withPrefix("Drive/Auto Align/Theta").withKP(6.5).withKD(0.2).build();

  public static final AngularPositionConstraints
      AUTO_ALIGN_THETA_CONSTRAINTS = // TODO: Use Real Value
      AngularPositionConstraints.builder()
              .withPrefix("Drive/Auto Align/Theta")
              .withMaxVelocity(RadiansPerSecond.of(Math.PI))
              .withMaxAcceleration(RadiansPerSecondPerSecond.of(4 * Math.PI))
              .withGoalTolerance(Degrees.of(0.5))
              .build();

  public static final SwerveDriveConstants.AutoAlignConstants
      AUTO_ALIGN_CONSTANTS = // TODO: Use Real Value
      SwerveDriveConstants.AutoAlignConstants.builder()
              .withXGains(AUTO_ALIGN_X_GAINS)
              .withXConstraints(AUTO_ALIGN_X_CONSTRAINTS)
              .withYGains(AUTO_ALIGN_Y_GAINS)
              .withYConstraints(AUTO_ALIGN_Y_CONSTRAINTS)
              .withRotationGains(AUTO_ALIGN_THETA_GAINS)
              .withRotationConstraints(AUTO_ALIGN_THETA_CONSTRAINTS)
              .withLinearThreshold(
                  GompeiTunables.value("Drive/Auto Align/Position Threshold", Inches.of(0.25)))
              .withAngularThreshold(
                  GompeiTunables.value("Drive/Auto Align/Angular Threshold", Radians.of(0.25)))
              .build();

  public static final double ODOMETRY_FREQUENCY = 250.0;
  public static final double DRIVER_DEADBAND = 0.1;
  public static final double OPERATOR_DEADBAND = 0.1;

  public static final SwerveDriveConstants DRIVE_CONSTANTS = // TODO: Use Real Value
      SwerveDriveConstants.builder()
          .withDriveConfig(DRIVE_CONFIG)
          .withDriveGains(DRIVE_GAINS)
          .withTurnGains(TURN_GAINS)
          .withAutoTranslationGains(TRANSLATION_AUTO_GAINS)
          .withAutoRotationGains(ROTATION_AUTO_GAINS)
          .withAutoAlignConstants(AUTO_ALIGN_CONSTANTS)
          .withOdometryFrequency(ODOMETRY_FREQUENCY)
          .withDriverDeadband(DRIVER_DEADBAND)
          .withOperatorDeadband(OPERATOR_DEADBAND)
          .build();

  public static final StaticLimelightConfig LIMELIGHT_SHOOTER_CONFIG =
      StaticLimelightConfig.builder()
          .key("shooter")
          .cameraType(CameraType.LIMELIGHT_4)
          .horizontalFOV(CameraType.LIMELIGHT_4.horizontalFOV)
          .verticalFOV(CameraType.LIMELIGHT_4.verticalFOV)
          .megatagXYStdev(CameraType.LIMELIGHT_4.secondaryXYStandardDeviationCoefficient)
          .metatagThetaStdev(CameraType.LIMELIGHT_4.primaryThetaStandardDeviationCoefficient)
          .megatag2XYStdev(CameraType.LIMELIGHT_4.primaryXYStandardDeviationCoefficient)
          .robotToCameraTransform(
              new Transform3d(
                  -0.321,
                  0,
                  0.391,
                  new Rotation3d(
                      Units.degreesToRadians(0),
                      Units.degreesToRadians(20),
                      Units.degreesToRadians(180))))
          .enableRewind(true)
          .build();

  public static final StaticLimelightConfig LIMELIGHT_LEFT_CONFIG =
      StaticLimelightConfig.builder()
          .key("left")
          .cameraType(CameraType.LIMELIGHT_4)
          .horizontalFOV(CameraType.LIMELIGHT_4.horizontalFOV)
          .verticalFOV(CameraType.LIMELIGHT_4.verticalFOV)
          .megatagXYStdev(CameraType.LIMELIGHT_4.secondaryXYStandardDeviationCoefficient)
          .metatagThetaStdev(CameraType.LIMELIGHT_4.primaryThetaStandardDeviationCoefficient)
          .megatag2XYStdev(CameraType.LIMELIGHT_4.primaryXYStandardDeviationCoefficient)
          .robotToCameraTransform(
              new Transform3d(
                  -0.016925,
                  0.343076,
                  0.209285,
                  new Rotation3d(
                      Units.degreesToRadians(0),
                      Units.degreesToRadians(30),
                      Units.degreesToRadians(90))))
          .enableRewind(true)
          .build();

  public static final double AUTO_CORRECTION_THRESHOLD_METERS = 0.2;
}
