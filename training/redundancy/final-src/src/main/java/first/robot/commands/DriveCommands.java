// Copyright 2021-2024 FRC 6328
// http://github.com/Mechanical-Advantage
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the GNU General Public License
// version 3 as published by the Free Software Foundation or
// available in the root directory of this project.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
// GNU General Public License for more details.

package first.robot.commands;

import static org.wpilib.units.Units.*;

import first.robot.Constants;
import first.robot.FieldConstants;
import first.robot.RobotState;
import first.robot.subsystems.shared.drive.Drive;
import first.robot.subsystems.shared.drive.DriveConstants;
import edu.wpi.team190.gompeilib.subsystems.vision.camera.Camera;
import first.robot.util.AllianceFlipUtil;
import java.text.DecimalFormat;
import java.text.NumberFormat;
import java.util.function.BooleanSupplier;
import java.util.function.DoubleSupplier;
import lombok.Getter;
import org.littletonrobotics.junction.Logger;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.driverstation.Alliance;
import org.wpilib.driverstation.MatchState;
import org.wpilib.math.controller.PIDController;
import org.wpilib.math.controller.ProfiledPIDController;
import org.wpilib.math.filter.SlewRateLimiter;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Transform2d;
import org.wpilib.math.geometry.Translation2d;
import org.wpilib.math.kinematics.ChassisVelocities;
import org.wpilib.math.trajectory.TrapezoidProfile;
import org.wpilib.math.util.MathUtil;
import org.wpilib.math.util.Units;

public final class DriveCommands {
  @Getter private static final ProfiledPIDController alignXController;
  @Getter private static final ProfiledPIDController alignYController;
  private static final ProfiledPIDController alignHeadingController;

  @Getter private static final PIDController autoXController;
  @Getter private static final PIDController autoYController;
  @Getter private static final PIDController autoHeadingController;

  static {
    alignXController =
        new ProfiledPIDController(
            DriveConstants.AUTO_ALIGN_CONSTANTS.xGains().kP().get(),
            0.0,
            DriveConstants.AUTO_ALIGN_CONSTANTS.xGains().kD().get(),
            new TrapezoidProfile.Constraints(
                DriveConstants.AUTO_ALIGN_CONSTANTS.xConstraints().maxVelocity().get().in(MetersPerSecond),
                Double.POSITIVE_INFINITY));
    alignYController =
        new ProfiledPIDController(
            DriveConstants.AUTO_ALIGN_CONSTANTS.yGains().kP().get(),
            0.0,
            DriveConstants.AUTO_ALIGN_CONSTANTS.yGains().kD().get(),
            new TrapezoidProfile.Constraints(
                DriveConstants.AUTO_ALIGN_CONSTANTS.yConstraints().maxVelocity().get().in(MetersPerSecond),
                Double.POSITIVE_INFINITY));
    alignHeadingController =
        new ProfiledPIDController(
            DriveConstants.AUTO_ALIGN_CONSTANTS.rotationGains().kP().get(),
            0.0,
            DriveConstants.AUTO_ALIGN_CONSTANTS.rotationGains().kD().get(),
            new TrapezoidProfile.Constraints(
                DriveConstants.AUTO_ALIGN_CONSTANTS.rotationConstraints().maxVelocity().get().in(RadiansPerSecond),
                Double.POSITIVE_INFINITY));

    autoHeadingController =
        new PIDController(
            DriveConstants.AUTO_ROTATION_GAINS.kP().get(),
            0.0,
            DriveConstants.AUTO_ROTATION_GAINS.kD().get(),
            Constants.LOOP_PERIOD_SECONDS);
    autoXController = new PIDController(DriveConstants.AUTO_TRANSLATION_GAINS.kP().get(), 0.0, 0.0);
    autoYController =
        new PIDController(
            DriveConstants.AUTO_TRANSLATION_GAINS.kP().get(),
            0.0,
            DriveConstants.AUTO_TRANSLATION_GAINS.kD().get());

    alignXController.setTolerance(
        DriveConstants.AUTO_ALIGN_CONSTANTS.xConstraints().goalTolerance().get().in(Meters));
    alignYController.setTolerance(
        DriveConstants.AUTO_ALIGN_CONSTANTS.yConstraints().goalTolerance().get().in(Meters));

    alignXController.setTolerance(
        DriveConstants.AUTO_ALIGN_CONSTANTS.xConstraints().goalTolerance().get().in(Meters));
    alignYController.setTolerance(
        DriveConstants.AUTO_ALIGN_CONSTANTS.yConstraints().goalTolerance().get().in(Meters));

    alignHeadingController.enableContinuousInput(-Math.PI, Math.PI);
    alignHeadingController.setTolerance(
        DriveConstants.AUTO_ALIGN_CONSTANTS.rotationConstraints().goalTolerance().get().in(Radians));
    alignHeadingController.setTolerance(
        DriveConstants.AUTO_ALIGN_CONSTANTS.rotationConstraints().goalTolerance().get().in(Radians));

    autoHeadingController.enableContinuousInput(-Math.PI, Math.PI);
    autoHeadingController.setTolerance(Units.degreesToRadians(1.0));
  }

  /**
   * Field relative drive command using two joysticks (controlling linear and angular velocities).
   */
  public static final Command joystickDrive(
      Drive drive,
      DoubleSupplier xSupplier,
      DoubleSupplier ySupplier,
      DoubleSupplier omegaSupplier,
      BooleanSupplier rotateToReef,
      BooleanSupplier bargeAlign,
      BooleanSupplier climbSpeed) {
    return Commands.run(
        () -> {
          // Apply deadband
          // #student reef-deadband Ignore tiny stick movements: deadband the left stick (as one vector) and the right stick X.
          double linearMagnitude =
              MathUtil.applyDeadband(
                  Math.hypot(xSupplier.getAsDouble(), ySupplier.getAsDouble()),
                  DriveConstants.DRIVER_DEADBAND);

          Rotation2d linearDirection =
              new Rotation2d(xSupplier.getAsDouble(), ySupplier.getAsDouble());

          double omega =
              MathUtil.applyDeadband(omegaSupplier.getAsDouble(), DriveConstants.DRIVER_DEADBAND);
          // #else
          // double linearMagnitude = 0.0;
          // Rotation2d linearDirection = Rotation2d.ZERO;
          // double omega = 0.0;
          // #endstudent

          // Square values
          // #student reef-square-inputs Square the stick magnitude for finer control at low speed.
          linearMagnitude = linearMagnitude * linearMagnitude;
          // #else
          // #endstudent

          // Calcaulate new linear velocity
          Translation2d linearVelocity =
              new Pose2d(new Translation2d(), linearDirection)
                  .transformBy(new Transform2d(linearMagnitude, 0.0, new Rotation2d()))
                  .getTranslation();

          // Get robot relative vel
          // #student reef-field-relative Is the driver on the red side of the field?
          boolean isFlipped =
              MatchState.getAlliance().isPresent()
                  && MatchState.getAlliance().get() == Alliance.RED;
          // #else
          // boolean isFlipped = false;
          // #endstudent

          // #student reef-max-speed Turn the -1..1 stick vector into meters per second.
          double fieldRelativeXVel =
              linearVelocity.getX()
                  * DriveConstants.DRIVE_CONFIG.maxLinearVelocityMetersPerSecond();
          double fieldRelativeYVel =
              linearVelocity.getY()
                  * DriveConstants.DRIVE_CONFIG.maxLinearVelocityMetersPerSecond();
          // #else
          // double fieldRelativeXVel = 0.0;
          // double fieldRelativeYVel = 0.0;
          // #endstudent

          double angular = 0.0;

          // #student reef-rotation-modes Pick the rotation speed: barge align, climb align, reef align, or the driver's right stick.
          angular =
              (bargeAlign.getAsBoolean())
                  ? bargeAlignTheta()
                  : climbSpeed.getAsBoolean()
                      ? climberAlignTheta()
                      : rotateToReef.getAsBoolean()
                          ? reefThetaSpeedCalculate()
                          : omega * DriveConstants.DRIVE_CONFIG.maxAngularVelocity();
          // #else
          // angular = 0.0;
          // #endstudent

          // #student reef-field-relative Make the velocity field-relative: "up on the stick" is always away from the driver.
          ChassisVelocities chassisSpeeds =
              new ChassisVelocities(
                      climbSpeed.getAsBoolean() ? fieldRelativeXVel * 0.25 : fieldRelativeXVel,
                      climbSpeed.getAsBoolean() ? fieldRelativeYVel * 0.25 : fieldRelativeYVel,
                      angular)
                  .toRobotRelative(
                      isFlipped
                          ? RobotState.getRobotPoseField()
                              .getRotation()
                              .plus(new Rotation2d(Math.PI))
                          : RobotState.getRobotPoseField().getRotation());
          // #else
          // ChassisVelocities chassisSpeeds =
          //     new ChassisVelocities(fieldRelativeXVel, fieldRelativeYVel, angular);
          // #endstudent

          Logger.recordOutput("Drive/JoystickDrive/xSpeed", chassisSpeeds.vx);
          Logger.recordOutput("Drive/JoystickDrive/ySpeed", chassisSpeeds.vy);
          Logger.recordOutput("Drive/JoystickDrive/thetaSpeed", chassisSpeeds.omega);
          // Convert to field relative speeds & send command

          drive.runVelocity(chassisSpeeds);
        },
        drive);
  }

  public static final Command joystickDrive(
      Drive drive,
      DoubleSupplier xSupplier,
      DoubleSupplier ySupplier,
      DoubleSupplier omegaSupplier,
      BooleanSupplier rotateToReef) {
    return joystickDrive(
        drive, xSupplier, ySupplier, omegaSupplier, rotateToReef, () -> false, () -> false);
  }

  private static double bargeAlignTheta() {
    double thetaSpeed = 0.0;

    if (!alignHeadingController.atSetpoint())
      thetaSpeed =
          alignHeadingController.calculate(
              RobotState.getRobotPoseReef().getRotation().getRadians(),
              RobotState.getRobotPoseField().getX() < FieldConstants.fieldLength / 2 ? 0 : Math.PI);
    else alignHeadingController.reset(RobotState.getRobotPoseReef().getRotation().getRadians());

    Logger.recordOutput("Drive/thetaSpeed", thetaSpeed);

    return thetaSpeed;
  }

  private static double climberAlignTheta() {
    double thetaSpeed = 0.0;

    if (!alignHeadingController.atSetpoint())
      thetaSpeed =
          alignHeadingController.calculate(
              RobotState.getRobotPoseReef().getRotation().getRadians(),
              !AllianceFlipUtil.shouldFlip() ? 0 : Math.PI);
    else alignHeadingController.reset(RobotState.getRobotPoseReef().getRotation().getRadians());

    Logger.recordOutput("Drive/thetaSpeed", thetaSpeed);

    return thetaSpeed;
  }

  public static final Command inchMovement(Drive drive, double velocity, double time) {
    return Commands.run(() -> drive.runVelocity(new ChassisVelocities(0.0, velocity, 0.0)))
        .withTimeout(time);
  }

  public static final Command stop(Drive drive) {
    return Commands.run(() -> drive.stopWithX());
  }

  public static final void setRotationPID(double kp, double kd) {
    alignHeadingController.setPID(kp, 0.0, kd);
  }

  public static final void setTranslationPID(double kp, double kd) {
    alignXController.setPID(kp, 0.0, kd);
    alignYController.setPID(kp, 0.0, kd);
  }

  public static Command feedforwardCharacterization(Drive drive) {
    return new KSCharacterization(
        drive, drive::runCharacterization, drive::getFFCharacterizationVelocity);
  }

  public static Command wheelRadiusCharacterization(Drive drive) {
    double WHEEL_RADIUS_MAX_VELOCITY = 0.25; // Rad/Sec
    double WHEEL_RADIUS_RAMP_RATE = 0.05; // Rad/Sec^2
    SlewRateLimiter limiter = new SlewRateLimiter(WHEEL_RADIUS_RAMP_RATE);
    WheelRadiusCharacterizationState state = new WheelRadiusCharacterizationState();

    return Commands.parallel(
        // Drive control sequence
        Commands.sequence(
            // Reset acceleration limiter
            Commands.runOnce(
                () -> {
                  limiter.reset(0.0);
                }),

            // Turn in place, accelerating up to full speed
            Commands.run(
                () -> {
                  double speed = limiter.calculate(WHEEL_RADIUS_MAX_VELOCITY);
                  drive.runVelocity(new ChassisVelocities(0.0, 0.0, speed));
                },
                drive)),

        // Measurement sequence
        Commands.sequence(
            // Wait for modules to fully orient before starting measurement
            Commands.waitSeconds(1.0),

            // Record starting measurement
            Commands.runOnce(
                () -> {
                  state.positions = drive.getWheelRadiusCharacterizationPositions();
                  state.lastAngle = drive.getRawGyroRotation();
                  state.gyroDelta = 0.0;
                }),

            // Update gyro delta
            Commands.run(
                    () -> {
                      var rotation = drive.getRawGyroRotation();
                      state.gyroDelta += Math.abs(rotation.minus(state.lastAngle).getRadians());
                      state.lastAngle = rotation;
                    })

                // When cancelled, calculate and print results
                .finallyDo(
                    () -> {
                      double[] positions = drive.getWheelRadiusCharacterizationPositions();
                      double wheelDelta = 0.0;
                      for (int i = 0; i < 4; i++) {
                        wheelDelta += Math.abs(positions[i] - state.positions[i]) / 4.0;
                      }
                      double wheelRadius =
                          (state.gyroDelta * DriveConstants.DRIVE_CONFIG.driveBaseRadius())
                              / wheelDelta;

                      NumberFormat formatter = new DecimalFormat("#0.000");
                      System.out.println(
                          "********** Wheel Radius Characterization Results **********");
                      System.out.println(
                          "\tWheel Delta: " + formatter.format(wheelDelta) + " radians");
                      System.out.println(
                          "\tGyro Delta: " + formatter.format(state.gyroDelta) + " radians");
                      System.out.println(
                          "\tWheel Radius: "
                              + formatter.format(wheelRadius)
                              + " meters, "
                              + formatter.format(Units.metersToInches(wheelRadius))
                              + " inches");
                    })));
  }

  public static Command autoAlignReefCoral(Drive drive, Camera... cameras) {
    return Commands.runOnce(
            () -> {
              RobotState.setAutoAligning(true);
            })
        .andThen(
            Commands.run(
                    () -> {
                      ChassisVelocities speeds;

                      if (RobotState.getReefAlignData().closestReefTag() != -1) {
                        double xSpeed = 0.0;
                        double ySpeed = 0.0;

                        // #student reef-align-error How far is the robot from the post, measured along and across the post's own direction?
                        double ex =
                            RobotState.getReefAlignData().coralSetpoint().getX()
                                - RobotState.getRobotPoseReef().getX();
                        double ey =
                            RobotState.getReefAlignData().coralSetpoint().getY()
                                - RobotState.getRobotPoseReef().getY();

                        // Rotate errors into the reef post's coordinate frame
                        double ex_prime =
                            ex
                                    * Math.cos(
                                        RobotState.getReefAlignData()
                                            .coralSetpoint()
                                            .getRotation()
                                            .getRadians())
                                + ey
                                    * Math.sin(
                                        RobotState.getReefAlignData()
                                            .coralSetpoint()
                                            .getRotation()
                                            .getRadians());
                        double ey_prime =
                            -ex
                                    * Math.sin(
                                        RobotState.getReefAlignData()
                                            .coralSetpoint()
                                            .getRotation()
                                            .getRadians())
                                + ey
                                    * Math.cos(
                                        RobotState.getReefAlignData()
                                            .coralSetpoint()
                                            .getRotation()
                                            .getRadians());
                        // #else
                        // double ex_prime = 0.0;
                        // double ey_prime = 0.0;
                        // #endstudent

                        // #student reef-align-bug The robot's measured speed in the same post-aligned frame (read the lesson: something here is off).
                        ChassisVelocities measuredSpeeds = drive.getMeasuredChassisVelocities();
                        double vx_prime =
                            measuredSpeeds.vx
                                    * Math.cos(
                                        RobotState.getReefAlignData()
                                            .algaeSetpoint()
                                            .getRotation()
                                            .getRadians())
                                + measuredSpeeds.vy
                                    * Math.sin(
                                        RobotState.getReefAlignData()
                                            .algaeSetpoint()
                                            .getRotation()
                                            .getRadians());

                        double vy_prime =
                            -measuredSpeeds.vx
                                    * Math.sin(
                                        RobotState.getReefAlignData()
                                            .algaeSetpoint()
                                            .getRotation()
                                            .getRadians())
                                + measuredSpeeds.vy
                                    * Math.cos(
                                        RobotState.getReefAlignData()
                                            .algaeSetpoint()
                                            .getRotation()
                                            .getRadians());
                        // #else
                        // ChassisVelocities measuredSpeeds = drive.getMeasuredChassisVelocities();
                        // double vx_prime = 0.0;
                        // double vy_prime = 0.0;
                        // #endstudent

                        // #student reef-align-pid Drive each error to zero with its PID controller; once at the setpoint, hold the controller there.
                        if (!alignXController.atSetpoint()) {
                          xSpeed = alignXController.calculate(0, ex_prime);
                        } else {
                          alignXController.reset(ex_prime, vx_prime);
                        }
                        if (!alignYController.atSetpoint()) {
                          ySpeed = alignYController.calculate(0, ey_prime);

                        } else {
                          alignYController.reset(ey_prime, vy_prime);
                        }
                        // #else
                        // #endstudent

                        // Re-rotate the speeds into field relative coordinate frame
                        // #student reef-align-rotate-back Turn the post-frame speeds back into field X and Y.
                        double adjustedXSpeed =
                            xSpeed
                                    * Math.cos(
                                        RobotState.getReefAlignData()
                                            .coralSetpoint()
                                            .getRotation()
                                            .getRadians())
                                - ySpeed
                                    * Math.sin(
                                        RobotState.getReefAlignData()
                                            .coralSetpoint()
                                            .getRotation()
                                            .getRadians());
                        double adjustedYSpeed =
                            xSpeed
                                    * Math.sin(
                                        RobotState.getReefAlignData()
                                            .coralSetpoint()
                                            .getRotation()
                                            .getRadians())
                                + ySpeed
                                    * Math.cos(
                                        RobotState.getReefAlignData()
                                            .coralSetpoint()
                                            .getRotation()
                                            .getRadians());
                        // #else
                        // double adjustedXSpeed = 0.0;
                        // double adjustedYSpeed = 0.0;
                        // #endstudent

                        speeds =
                            new ChassisVelocities(
                                    -adjustedXSpeed, -adjustedYSpeed, reefThetaSpeedCalculate())
                                .toRobotRelative(
                                    RobotState.getRobotPoseReef()
                                        .getRotation()
                                        .plus(new Rotation2d(Math.PI)));

                      } else {
                        speeds = new ChassisVelocities();
                      }
                      Logger.recordOutput("Drive/Coral/xSpeed", -speeds.vx);
                      Logger.recordOutput("Drive/Coral/ySpeed", -speeds.vy);
                      Logger.recordOutput("Drive/Coral/thetaSpeed", speeds.omega);

                      drive.runVelocity(speeds);
                    },
                    drive)
                .until(() -> RobotState.getReefAlignData().atCoralSetpoint())
                .finallyDo(
                    () -> {
                      drive.runVelocity(new ChassisVelocities());
                      alignHeadingController.reset(
                          RobotState.getRobotPoseReef().getRotation().getRadians());
                      alignXController.reset(RobotState.getRobotPoseReef().getX());
                      alignYController.reset(RobotState.getRobotPoseReef().getY());
                      RobotState.setAutoAligning(false);
                    }));
  }

  public static Command autoAlignReefAlgae(Drive drive, Camera... cameras) {
    return Commands.runOnce(
            () -> {
              RobotState.setAutoAligning(true);
            })
        .andThen(
            Commands.run(
                    () -> {
                      ChassisVelocities speeds;

                      if (RobotState.getReefAlignData().closestReefTag() != -1) {
                        double xSpeed = 0.0;
                        double ySpeed = 0.0;

                        double ex =
                            RobotState.getReefAlignData().algaeSetpoint().getX()
                                - RobotState.getRobotPoseReef().getX();
                        double ey =
                            RobotState.getReefAlignData().algaeSetpoint().getY()
                                - RobotState.getRobotPoseReef().getY();

                        // Rotate errors into the reef post's coordinate frame
                        double ex_prime =
                            ex
                                    * Math.cos(
                                        RobotState.getReefAlignData()
                                            .algaeSetpoint()
                                            .getRotation()
                                            .getRadians())
                                + ey
                                    * Math.sin(
                                        RobotState.getReefAlignData()
                                            .algaeSetpoint()
                                            .getRotation()
                                            .getRadians());
                        double ey_prime =
                            -ex
                                    * Math.sin(
                                        RobotState.getReefAlignData()
                                            .algaeSetpoint()
                                            .getRotation()
                                            .getRadians())
                                + ey
                                    * Math.cos(
                                        RobotState.getReefAlignData()
                                            .algaeSetpoint()
                                            .getRotation()
                                            .getRadians());

                        ChassisVelocities measuredSpeeds = drive.getMeasuredChassisVelocities();
                        double vx_prime =
                            measuredSpeeds.vx
                                    * Math.cos(
                                        RobotState.getReefAlignData()
                                            .algaeSetpoint()
                                            .getRotation()
                                            .getRadians())
                                + measuredSpeeds.vy
                                    * Math.sin(
                                        RobotState.getReefAlignData()
                                            .algaeSetpoint()
                                            .getRotation()
                                            .getRadians());

                        double vy_prime =
                            -measuredSpeeds.vx
                                    * Math.sin(
                                        RobotState.getReefAlignData()
                                            .algaeSetpoint()
                                            .getRotation()
                                            .getRadians())
                                + measuredSpeeds.vy
                                    * Math.cos(
                                        RobotState.getReefAlignData()
                                            .algaeSetpoint()
                                            .getRotation()
                                            .getRadians());


                        if (!alignXController.atSetpoint()) {
                          xSpeed = alignXController.calculate(0, ex_prime);
                        } else {
                          alignXController.reset(ex_prime, vx_prime);
                        }
                        if (!alignYController.atSetpoint()) {
                          ySpeed = alignYController.calculate(0, ey_prime);

                        } else {
                          alignYController.reset(ey_prime, vy_prime);
                        }

                        // Re-rotate the speeds into field relative coordinate frame
                        double adjustedXSpeed =
                            xSpeed
                                    * Math.cos(
                                        RobotState.getReefAlignData()
                                            .algaeSetpoint()
                                            .getRotation()
                                            .getRadians())
                                - ySpeed
                                    * Math.sin(
                                        RobotState.getReefAlignData()
                                            .algaeSetpoint()
                                            .getRotation()
                                            .getRadians());
                        double adjustedYSpeed =
                            xSpeed
                                    * Math.sin(
                                        RobotState.getReefAlignData()
                                            .algaeSetpoint()
                                            .getRotation()
                                            .getRadians())
                                + ySpeed
                                    * Math.cos(
                                        RobotState.getReefAlignData()
                                            .algaeSetpoint()
                                            .getRotation()
                                            .getRadians());


                        speeds =
                            new ChassisVelocities(
                                    -adjustedXSpeed, -adjustedYSpeed, reefThetaSpeedCalculate())
                                .toRobotRelative(
                                    RobotState.getRobotPoseReef()
                                        .getRotation()
                                        .plus(new Rotation2d(Math.PI)));
                      } else {
                        speeds = new ChassisVelocities();
                      }

                      Logger.recordOutput("Drive/Algae/xSpeed", -speeds.vx);
                      Logger.recordOutput("Drive/Algae/ySpeed", -speeds.vy);
                      Logger.recordOutput("Drive/Algae/thetaSpeed", speeds.omega);

                      drive.runVelocity(speeds);
                    },
                    drive)
                .until(() -> RobotState.getReefAlignData().atAlgaeSetpoint())
                .finallyDo(
                    () -> {
                      drive.runVelocity(new ChassisVelocities());
                      alignHeadingController.reset(
                          RobotState.getRobotPoseReef().getRotation().getRadians());
                      alignXController.reset(RobotState.getRobotPoseReef().getX());
                      alignYController.reset(RobotState.getRobotPoseReef().getY());
                      RobotState.setAutoAligning(false);
                    }));
  }

  private static double reefThetaSpeedCalculate() {
    double thetaSpeed = 0.0;

    alignHeadingController.setTolerance(
        DriveConstants.AUTO_ALIGN_CONSTANTS.rotationConstraints().goalTolerance().get().in(Radians));

    alignHeadingController.enableContinuousInput(-Math.PI, Math.PI);

    if (!alignHeadingController.atSetpoint())
      thetaSpeed =
          alignHeadingController.calculate(
              RobotState.getRobotPoseReef().getRotation().getRadians(),
              RobotState.getReefAlignData().coralSetpoint().getRotation().getRadians());
    else alignHeadingController.reset(RobotState.getRobotPoseReef().getRotation().getRadians());

    Logger.recordOutput("Drive/thetaSpeed", thetaSpeed);

    return thetaSpeed;
  }

  private static class WheelRadiusCharacterizationState {
    double[] positions = new double[4];
    Rotation2d lastAngle = new Rotation2d();
    double gyroDelta = 0.0;
  }
}
