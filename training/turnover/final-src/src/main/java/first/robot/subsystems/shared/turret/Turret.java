package first.robot.subsystems.shared.turret;

import static org.wpilib.units.Units.*;

import org.wpilib.math.controller.SimpleMotorFeedforward;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Transform2d;
import org.wpilib.math.geometry.Translation2d;
import org.wpilib.math.kinematics.ChassisVelocities;
import org.wpilib.units.AngleUnit;
import org.wpilib.units.AngularVelocityUnit;
import org.wpilib.units.VoltageUnit;
import org.wpilib.units.measure.Angle;
import org.wpilib.units.measure.AngularVelocity;
import org.wpilib.units.measure.Voltage;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.command2.Subsystem;
import org.wpilib.command2.sysid.SysIdRoutine;
import org.wpilib.command2.sysid.SysIdRoutine.Direction;
import edu.wpi.team190.gompeilib.core.GompeiLib;
import edu.wpi.team190.gompeilib.core.logging.Trace;
import edu.wpi.team190.gompeilib.core.utility.Setpoint;
import edu.wpi.team190.gompeilib.core.utility.control.Gains;
import edu.wpi.team190.gompeilib.core.utility.control.constraints.AngularPositionConstraints;
import java.util.function.Supplier;
import lombok.Getter;
import org.littletonrobotics.junction.Logger;

public class Turret {
  private final TurretIO io;
  private final String aKitTopic;
  private final TurretIOInputsAutoLogged inputs;

  @Getter private final Setpoint<VoltageUnit> voltageGoal;
  @Getter private final Setpoint<AngleUnit> positionGoal;
  @Getter private final Setpoint<AngularVelocityUnit> angularVelocityGoal;

  private Translation2d translationGoal;

  private final SysIdRoutine characterizationRoutine;

  private TurretState state;
  private TurretState previousState;
  @Getter private boolean isWrapping;

  private final Supplier<Pose2d> robotPoseSupplier;
  Supplier<ChassisVelocities> robotVelocitySuppiler;

  private final TurretConstants constants;

  private final SimpleMotorFeedforward feedforwardController;

  public Turret(
      TurretIO io,
      Subsystem subsystem,
      String name,
      Supplier<Pose2d> robotPoseSupplier,
      Supplier<ChassisVelocities> fieldVelocitySupplier,
      TurretConstants constants) {
    this.io = io;
    inputs = new TurretIOInputsAutoLogged();
    aKitTopic = subsystem.getName() + "/Turret" + name;
    characterizationRoutine =
        new SysIdRoutine(
            new SysIdRoutine.Config(
                Volts.of(0.5).per(Seconds),
                Volts.of(4),
                Seconds.of(5),
                (state) -> Logger.recordOutput(aKitTopic + "/SysID State", state.toString())),
            new SysIdRoutine.Mechanism(io::setVoltageGoal, null, subsystem));

    this.robotPoseSupplier = robotPoseSupplier;
    this.robotVelocitySuppiler = fieldVelocitySupplier;

    translationGoal = new Translation2d();

    state = TurretState.IDLE;
    previousState = TurretState.IDLE;
    isWrapping = false;

    this.constants = constants;

    voltageGoal = new Setpoint<>(Volts.of(0), constants.voltageStep, Volts.of(-12), Volts.of(12));
    positionGoal =
        new Setpoint<>(
            calculateTurretAngle(
                    io.getEncoder1Position(),
                    io.getEncoder2Position(),
                    Turret.this.constants.turretAngleCalculation)
                .getMeasure(),
            constants.angleStep.getMeasure(),
            constants.minAngle,
            constants.maxAngle);
    angularVelocityGoal = new Setpoint<>(RadiansPerSecond.zero(), RadiansPerSecond.of(0.25));

    Rotation2d startingAngle =
        calculateTurretAngle(
            io.getEncoder1Position(), io.getEncoder2Position(), constants.turretAngleCalculation);
    if (startingAngle.getRadians() > constants.maxAngle.in(Radians)) {
      startingAngle =
          startingAngle.minus(
              Rotation2d.fromRotations(
                  (double) constants.turretAngleCalculation.gear1ToothCount()
                      * (double) constants.turretAngleCalculation.gear2ToothCount()
                      / (double) constants.turretAngleCalculation.gear0ToothCount()));
    }

    // io.setPosition(startingAngle);
    io.setPosition(Radians.of(0));

    feedforwardController =
        new SimpleMotorFeedforward(
            constants.aimingFeedforwardGains.getKS(),
            constants.aimingFeedforwardGains.getKV(),
            constants.aimingFeedforwardGains.getKA());
  }

  @Trace
  public void periodic() {

    io.updateInputs(inputs);
    Logger.processInputs(aKitTopic, inputs);
    Logger.recordOutput(
        aKitTopic + "/CRT Angle",
        calculateTurretAngle(
            io.getEncoder1Position(), io.getEncoder2Position(), constants.turretAngleCalculation));

    Logger.recordOutput(aKitTopic + "/At Goal", atPositionGoal());
    Logger.recordOutput(aKitTopic + "/State", state.name());
    Logger.recordOutput(aKitTopic + "/Out Of Range", outOfRange());

    // #student shared-turret-wrap-detect If the turret is out of range while it is trying to aim, remember the current state and switch to UNWRAPPING.
    if (outOfRange()
        && state != TurretState.UNWRAPPING
        && state != TurretState.IDLE
        && state != TurretState.OPEN_LOOP_VOLTAGE_CONTROL
        && state != TurretState.ZERO) {
      previousState = state;
      state = TurretState.UNWRAPPING;
    }
    // #else
    // #endstudent

    isWrapping = state == TurretState.UNWRAPPING;
    switch (state) {
      case ZERO -> io.setPositionGoal(Radians.of(0), 0.0);
      case UNWRAPPING -> {
        // #student shared-turret-unwrap Unwrapping: drive to the same direction one full turn closer to the middle of the range; once within 5°, go back to the previous state.
        double midPointAbsoluteRad =
            (constants.maxAngle.in(Radians) + constants.minAngle.in(Radians)) / 2.0;

        // An Angle, not a Rotation2d: this target is deliberately outside -180°..180° (WPILib 2027's
        // Rotation2d would wrap it back).
        Angle safeRelativeTarget =
            Radians.of(
                midPointAbsoluteRad
                    + Math.IEEEremainder(
                        positionGoal.getNewSetpoint().in(Radians) - midPointAbsoluteRad,
                        2.0 * Math.PI));

        io.setPositionGoal(safeRelativeTarget, 0.0);

        if (Math.abs(inputs.angle.in(Degrees) - safeRelativeTarget.in(Degrees)) < 5) {
          state = (previousState == TurretState.UNWRAPPING) ? TurretState.IDLE : previousState;
          previousState = TurretState.UNWRAPPING;
        }
        // #else
        // state = TurretState.IDLE;
        // #endstudent
      }
      case CLOSED_LOOP_POSITION_CONTROL ->
          io.setPositionGoal(
              (Angle) positionGoal.getNewSetpoint(),
              (AngularVelocity) angularVelocityGoal.getNewSetpoint(),
              0.0);
      case OPEN_LOOP_VOLTAGE_CONTROL -> io.setVoltageGoal((Voltage) voltageGoal.getNewSetpoint());
      case CLOSED_LOOP_AUTO_AIM_CONTROL -> {
        // #student shared-turret-auto-aim Auto-aim: the goal is the angle to the target; command the closest equivalent angle, plus the feedforward.
        positionGoal.setSetpoint(
            angleToGoal(translationGoal, robotPoseSupplier.get()).getMeasure());
        io.setPositionGoal(
            findClosest((Angle) positionGoal.getNewSetpoint(), inputs.angle),
            (AngularVelocity) angularVelocityGoal.getNewSetpoint(),
            calculateFeedforwardVoltage(translationGoal));
        // #else
        // #endstudent
      }
      default -> {}
    }
  }

  // #region angle-to-goal
  public Rotation2d angleToGoal(Translation2d translationGoal, Pose2d robotPose) {
    // #student shared-turret-angle-to-goal Where is the turret on the field (robot pose + robot-to-turret transform)? Point from there to the target, then make it relative to the turret's heading.

    Transform2d robotToTurretTransform =
        new Transform2d(
            constants.robotToTurretTransform.getX(),
            constants.robotToTurretTransform.getY(),
            constants.robotToTurretTransform.getRotation().toRotation2d());
    Pose2d turretPose = robotPose.transformBy(robotToTurretTransform);
    Translation2d turretToTarget = translationGoal.minus(turretPose.getTranslation());
    return turretToTarget.getAngle().orElse(Rotation2d.ZERO).minus(turretPose.getRotation());
    // #else
    // return Rotation2d.ZERO;
    // #endstudent
  }
  // #endregion

  private double calculateFeedforwardVoltage(Translation2d translationGoal) {
    // #student shared-turret-feedforward As the robot drives and spins, how fast must the turret turn to keep pointing at the target? Turn that into volts.

    ChassisVelocities fieldVelocity =
        (robotVelocitySuppiler.get()).toFieldRelative(robotPoseSupplier.get().getRotation());

    double rx = translationGoal.getX() - robotPoseSupplier.get().getX();
    double ry = translationGoal.getY() - robotPoseSupplier.get().getY();

    double distanceSq = (rx * rx) + (ry * ry);

    double targetOmega;
    if (distanceSq < 0.01) {
      targetOmega = 0.0;
    } else {
      targetOmega =
          (ry * fieldVelocity.vx - rx * fieldVelocity.vy)
              / distanceSq;
    }

    return feedforwardController.calculate(targetOmega - fieldVelocity.omega);
    // #else
    // return 0.0;
    // #endstudent
  }

  public boolean outOfRange() {
    // #student shared-turret-out-of-range True if the turret is at (or, at its current speed, about to pass) its min or max angle.
    return inputs
            .angle
            .lte(
                constants
                    .minAngle
                    .minus(inputs.velocity.times(TurretConstants.TURRET_RANGE_LOOKAHEAD)))
        || inputs
            .angle
            .gte(
                constants
                    .maxAngle
                    .minus(inputs.velocity.times(TurretConstants.TURRET_RANGE_LOOKAHEAD)));
    // #else
    // return false;
    // #endstudent
  }

  public void setVoltageGoal(Voltage volts) {
    if (state != TurretState.UNWRAPPING) {
      state = TurretState.OPEN_LOOP_VOLTAGE_CONTROL;
      voltageGoal.setSetpoint(volts);
    }
  }

  public void setPositionGoal(Rotation2d goal) {
    if (state != TurretState.UNWRAPPING) {
      state = TurretState.CLOSED_LOOP_POSITION_CONTROL;
      positionGoal.setSetpoint(goal.getMeasure());
    }
  }

  /** An unwrapped goal, e.g. the range limits (a Rotation2d can't hold 615°). */
  public void setPositionGoal(Angle goal) {
    if (state != TurretState.UNWRAPPING) {
      state = TurretState.CLOSED_LOOP_POSITION_CONTROL;
      positionGoal.setSetpoint(goal);
    }
  }

  public void setPositionGoal(Rotation2d goal, AngularVelocity velocity) {
    if (state != TurretState.UNWRAPPING) {
      state = TurretState.CLOSED_LOOP_POSITION_CONTROL;
      positionGoal.setSetpoint(goal.getMeasure());
      angularVelocityGoal.setSetpoint(velocity);
    }
  }

  public void zero() {
    state = TurretState.ZERO;
  }

  public void setPosition(Rotation2d position) {
    io.setPosition(position.getMeasure());
  }

  public Command stopTurret() {
    return Commands.runOnce(() -> setVoltageGoal(Volts.zero()));
  }

  public boolean atPositionGoal() {
    return io.atPositionGoal(inputs.positionGoal);
  }

  public boolean atPositionGoal(Rotation2d positionReference) {
    return io.atPositionGoal(positionReference.getMeasure());
  }

  public boolean atVoltageGoal() {
    return io.atVoltageGoal((Voltage) voltageGoal.getNewSetpoint());
  }

  public boolean atVoltageGoal(Voltage voltageReference) {
    return io.atVoltageGoal(voltageReference);
  }

  public Command waitUntilAtGoal() {
    return Commands.waitSeconds(GompeiLib.getLoopPeriod())
        .andThen(Commands.waitUntil(this::atPositionGoal));
  }

  public Command reset() {
    return Commands.runOnce(() -> setPositionGoal(new Rotation2d()))
        .andThen(stopTurret())
        .finallyDo(() -> io.setPosition(Radians.of(0)));
  }

  public void setFieldRelativeGoal(Translation2d goal) {
    if (state != TurretState.UNWRAPPING) state = TurretState.CLOSED_LOOP_AUTO_AIM_CONTROL;
    translationGoal = goal;
  }

  public void setFieldRelativeGoal(Translation2d goal, AngularVelocity velocity) {
    setFieldRelativeGoal(goal);
    angularVelocityGoal.setSetpoint(velocity);
  }

  public Command runSysIdRoutine() {
    return Commands.sequence(
        Commands.runOnce(() -> state = TurretState.IDLE),
        characterizationRoutine.quasistatic(Direction.FORWARD).until(() -> outOfRange()),
        Commands.waitSeconds(3),
        characterizationRoutine.quasistatic(Direction.REVERSE).until(() -> outOfRange()),
        Commands.waitSeconds(3),
        characterizationRoutine.dynamic(Direction.FORWARD),
        Commands.waitSeconds(3),
        characterizationRoutine.dynamic(Direction.REVERSE));
  }

  // #region find-closest
  private static Angle findClosest(Angle target, Angle current) {
    // #student shared-turret-closest Of all the angles that point the same way as target (target + n full turns), return the one nearest current.
    double currentRad = current.in(Radians);
    double diff = target.in(Radians) - currentRad;

    double closest = currentRad + Math.IEEEremainder(diff, 2 * Math.PI);

    // Angle, not Rotation2d: the answer is usually outside -180°..180° on purpose, and WPILib
    // 2027's Rotation2d would wrap it back. (2k26 returned a Rotation2d, which didn't wrap in 2026.)
    return Radians.of(closest);
    // #else
    // return target;
    // #endstudent
  }
  // #endregion

  /**
   * Method that calculates turret angle based on encoder values. Uses the Chinese Remainder
   * Theorem.
   */
  public static Rotation2d calculateTurretAngle(
      Angle e1, Angle e2, TurretConstants.TurretAngleCalculation gearRatios) {
    // #student shared-turret-crt Two encoders with different gear ratios: the difference between their positions (each 0..1 rotation) tells you the turret angle.

    // Get encoder positions in rotations (0 to 1), using full floating point
    // precision
    double e1Rotations = e1.in(Rotations) % 1.0;
    if (e1Rotations < 0) {
      e1Rotations += 1.0;
    }

    double e2Rotations = e2.in(Rotations) % 1.0;
    if (e2Rotations < 0) {
      e2Rotations += 1.0;
    }

    // Calculate difference (preserving full precision)
    double diff = (e1Rotations - e2Rotations);

    // Normalize difference to [0, 1)
    diff = diff % 1.0;
    if (diff < 0) {
      diff += 1.0;
    }

    // Direct calculation: θ = Δ * (g1*g2/g0)
    double turretRotations =
        diff
            * gearRatios.gear1ToothCount()
            * gearRatios.gear2ToothCount()
            / (double) gearRatios.gear0ToothCount();

    return Rotation2d.fromRotations(turretRotations);
    // #else
    // return Rotation2d.ZERO;
    // #endstudent
  }

  public void updateGains(Gains gains) {
    io.updateGains(gains);
  }

  public void updateConstraints(AngularPositionConstraints constraints) {
    io.updateConstraints(constraints);
  }

  public void updateAutoAimGains(Gains gains) {
    feedforwardController.setKs(gains.getKS());
    feedforwardController.setKv(gains.getKV());
    feedforwardController.setKa(gains.getKA());
  }

  /** Which way the turret points (wrapped to -180°..180°). For the unwrapped angle, use getAngle(). */
  public Rotation2d getPosition() {
    return new Rotation2d(inputs.angle);
  }

  /** The turret's unwrapped angle, which can pass 360°. */
  public Angle getAngle() {
    return inputs.angle;
  }

  public AngularVelocity getVelocity() {
    return inputs.velocity;
  }
}
