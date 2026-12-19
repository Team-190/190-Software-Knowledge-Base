package first.robot.subsystems.shared.drive;

import static org.wpilib.units.Units.*;

import edu.wpi.team190.gompeilib.core.utility.control.Gains;
import edu.wpi.team190.gompeilib.core.utility.control.constraints.AngularPositionConstraints;
import edu.wpi.team190.gompeilib.core.utility.control.constraints.LinearConstraints;
import edu.wpi.team190.gompeilib.core.utility.tunable.GompeiTunables;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveDriveConstants;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveDriveConstants.AutoAlignConstants;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveDriveConstants.DriveConfig;
import org.wpilib.math.system.DCMotor;
import org.wpilib.math.util.Units;

/**
 * Redundancy's drivetrain, described for GompeiLib's {@code SwerveDrive}. The module layout, gear ratios
 * and gains come from the CTRE Tuner X file ({@link TunerConstantsV2_Redundancy}); mass, MOI and wheel
 * friction are in deploy/pathplanner/settings.json (first measured for Redundancy's Choreo project).
 */
public class DriveConstants {
  public static final DriveConfig DRIVE_CONFIG =
      DriveConfig.builder()
          .withCanBus(TunerConstantsV2_Redundancy.kCANBus)
          .withPigeon2Id(TunerConstantsV2_Redundancy.kPigeonId)
          .withMaxLinearVelocityMetersPerSecond(
              TunerConstantsV2_Redundancy.kSpeedAt12Volts.in(MetersPerSecond))
          .withWheelRadiusMeters(TunerConstantsV2_Redundancy.kWheelRadius.in(Meters))
          .withDriveModel(DCMotor.getKrakenX60Foc(1))
          .withTurnModel(DCMotor.getKrakenX60Foc(1))
          .withFrontLeft(TunerConstantsV2_Redundancy.FrontLeft)
          .withFrontRight(TunerConstantsV2_Redundancy.FrontRight)
          .withBackLeft(TunerConstantsV2_Redundancy.BackLeft)
          .withBackRight(TunerConstantsV2_Redundancy.BackRight)
          .withDriveClosedLoopOutputType(TunerConstantsV2_Redundancy.kDriveClosedLoopOutput)
          .withSteerClosedLoopOutputType(TunerConstantsV2_Redundancy.kSteerClosedLoopOutput)
          // #student reef-bumpers Bumper width and length, and the track width (left wheels to right wheels), in meters.
          .withBumperWidth(Units.inchesToMeters(34.5))
          .withBumperLength(Units.inchesToMeters(34.5))
          .withTrackWidth(Units.inchesToMeters(22.75))
          // #else
          // .withBumperWidth(0.0)
          // .withBumperLength(0.0)
          // .withTrackWidth(0.0)
          // #endstudent
          .withRobotMassKilograms(68.04)
          .withRobotMOI(6.0)
          .withModuleCurrentLimit(TunerConstantsV2_Redundancy.kSlipCurrent.in(Amps))
          .withWheelCOF(1.0)
          .build();

  // #student reef-drive-gains Build the drive-motor Gains from the Tuner X driveGains (prefix "Drive/Teleoperated/Drive").
  public static final Gains DRIVE_GAINS =
      Gains.builder()
          .withPrefix("Drive/Teleoperated/Drive")
          .withKP(TunerConstantsV2_Redundancy.driveGains.kP)
          .withKD(TunerConstantsV2_Redundancy.driveGains.kD)
          .withKS(TunerConstantsV2_Redundancy.driveGains.kS)
          .withKV(TunerConstantsV2_Redundancy.driveGains.kV)
          .build();
  // #else
  // public static final Gains DRIVE_GAINS =
  //     Gains.builder().withPrefix("Drive/Teleoperated/Drive").build();
  // #endstudent

  // #student reef-drive-gains Same for the steering motors, from steerGains (prefix "Drive/Teleoperated/Turn").
  public static final Gains TURN_GAINS =
      Gains.builder()
          .withPrefix("Drive/Teleoperated/Turn")
          .withKP(TunerConstantsV2_Redundancy.steerGains.kP)
          .withKD(TunerConstantsV2_Redundancy.steerGains.kD)
          .build();
  // #else
  // public static final Gains TURN_GAINS =
  //     Gains.builder().withPrefix("Drive/Teleoperated/Turn").build();
  // #endstudent

  /** Path following in auto (see {@link Drive#followPath}). */
  public static final Gains AUTO_TRANSLATION_GAINS =
      Gains.builder().withPrefix("Drive/Auto/Translation").withKP(10.0).withKD(0.0).build();

  public static final Gains AUTO_ROTATION_GAINS =
      Gains.builder().withPrefix("Drive/Auto/Rotation").withKP(5.0).withKD(0.0).build();

  /** Driving to a reef post or algae spot (DriveCommands.autoAlignReefCoral/Algae). */
  public static final AutoAlignConstants AUTO_ALIGN_CONSTANTS =
      AutoAlignConstants.builder()
          .withXGains(Gains.builder().withPrefix("Drive/Auto Align/X").withKP(3.0).withKD(0.15).build())
          .withXConstraints(
              LinearConstraints.builder()
                  .withPrefix("Drive/Auto Align/X")
                  .withMaxVelocity(MetersPerSecond.of(2.5))
                  .withGoalTolerance(Meters.of(0.03))
                  .build())
          .withYGains(Gains.builder().withPrefix("Drive/Auto Align/Y").withKP(3.0).withKD(0.15).build())
          .withYConstraints(
              LinearConstraints.builder()
                  .withPrefix("Drive/Auto Align/Y")
                  .withMaxVelocity(MetersPerSecond.of(2.5))
                  .withGoalTolerance(Meters.of(0.03))
                  .build())
          .withRotationGains(
              Gains.builder()
                  .withPrefix("Drive/Auto Align/Omega")
                  .withKP(2 * Math.PI)
                  .withKD(0.05)
                  .build())
          .withRotationConstraints(
              AngularPositionConstraints.builder()
                  .withPrefix("Drive/Auto Align/Omega")
                  .withMaxVelocity(RadiansPerSecond.of(Math.PI))
                  .withGoalTolerance(Degrees.of(1.0))
                  .build())
          .withLinearThreshold(
              GompeiTunables.value("Drive/Auto Align/Position Threshold", Meters.of(0.02)))
          .withAngularThreshold(
              GompeiTunables.value("Drive/Auto Align/Angular Threshold", Degrees.of(1.0)))
          .build();

  public static final double ODOMETRY_FREQUENCY = 250.0;
  public static final double DRIVER_DEADBAND = 0.025;
  public static final double OPERATOR_DEADBAND = 0.25;

  public static final SwerveDriveConstants DRIVE_CONSTANTS =
      SwerveDriveConstants.builder()
          .withDriveConfig(DRIVE_CONFIG)
          .withDriveGains(DRIVE_GAINS)
          .withTurnGains(TURN_GAINS)
          .withAutoTranslationGains(AUTO_TRANSLATION_GAINS)
          .withAutoRotationGains(AUTO_ROTATION_GAINS)
          .withAutoAlignConstants(AUTO_ALIGN_CONSTANTS)
          .withOdometryFrequency(ODOMETRY_FREQUENCY)
          .withDriverDeadband(DRIVER_DEADBAND)
          .withOperatorDeadband(OPERATOR_DEADBAND)
          .build();
}
