package first.robot.subsystems.turret;

import static first.robot.subsystems.turret.TurretConstants.*;

import java.util.function.Supplier;
import org.littletonrobotics.junction.Logger;
import org.wpilib.command2.Command;
import org.wpilib.command2.SubsystemBase;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Transform2d;
import org.wpilib.math.geometry.Translation2d;
import org.wpilib.math.kinematics.ChassisVelocities;

/** A turret that keeps pointing at a spot on the field while the robot drives underneath it. */
public class Turret extends SubsystemBase {
  // #region state
  /** What the turret is doing. 190's real turret also has ZERO and UNWRAPPING states. */
  public enum TurretState {
    IDLE,
    VOLTAGE,
    POSITION,
    AUTO_AIM
  }
  // #endregion

  private final TurretIO io;
  private final TurretIOInputsAutoLogged inputs = new TurretIOInputsAutoLogged();
  private final Supplier<Pose2d> robotPose;
  private final Supplier<ChassisVelocities> robotVelocity;

  private TurretState state = TurretState.IDLE;
  private double voltageGoal = 0.0;
  private double positionGoalRadians = 0.0;
  private Translation2d aimTarget = new Translation2d();

  public Turret(TurretIO io, Supplier<Pose2d> robotPose, Supplier<ChassisVelocities> robotVelocity) {
    this.io = io;
    this.robotPose = robotPose;
    this.robotVelocity = robotVelocity;
  }

  // #region periodic
  @Override
  public void periodic() {
    io.updateInputs(inputs);
    Logger.processInputs("Turret", inputs);

    switch (state) {
      case IDLE -> io.setVoltage(0.0);
      case VOLTAGE -> io.setVoltage(voltageGoal);
      case POSITION -> io.setPositionGoal(chooseAngle(positionGoalRadians, inputs.positionRadians), 0.0);
      case AUTO_AIM -> {
        double target = angleToTarget(aimTarget, robotPose.get()).getRadians();
        io.setPositionGoal(chooseAngle(target, inputs.positionRadians), aimingFeedforward(aimTarget));
      }
    }

    Logger.recordOutput("Turret/State", state.name());
    Logger.recordOutput("Turret/AtGoal", atGoal());
    // Draw where the turret points as a second "robot" on AdvantageScope's 2D field.
    Pose2d pose = robotPose.get();
    Logger.recordOutput(
        "Turret/AimPose",
        new Pose2d(
            pose.transformBy(new Transform2d(ROBOT_TO_TURRET, Rotation2d.ZERO)).getTranslation(),
            pose.getRotation().plus(Rotation2d.fromRadians(inputs.positionRadians))));
  }
  // #endregion

  // #region angle-to-target
  /** Which way the turret has to face, relative to the robot, to point at {@code target}. */
  public static Rotation2d angleToTarget(Translation2d target, Pose2d robotPose) {
    Pose2d turretPose = robotPose.transformBy(new Transform2d(ROBOT_TO_TURRET, Rotation2d.ZERO));
    Translation2d turretToTarget = target.minus(turretPose.getTranslation());
    // getAngle() is empty when the vector has no length (turret exactly on the target): keep 0.
    Rotation2d fieldRelative = turretToTarget.getAngle().orElse(Rotation2d.ZERO);
    // Field-relative direction to the target, minus the way the robot faces = robot-relative.
    return fieldRelative.minus(turretPose.getRotation());
  }
  // #endregion

  // #region choose-angle
  /**
   * Angles repeat every turn: 10°, 370°, and -350° all point the same way. Of the ones inside the
   * turret's range, pick the one closest to where it is now. If the shortest way is past a limit,
   * this picks the long way around instead: that's "unwrapping".
   */
  public static double chooseAngle(double targetRadians, double currentRadians) {
    double closest = currentRadians + Math.IEEEremainder(targetRadians - currentRadians, 2 * Math.PI);
    double best = Double.NaN;
    for (double candidate : new double[] {closest, closest - 2 * Math.PI, closest + 2 * Math.PI}) {
      boolean inRange = candidate >= MIN_ANGLE_RADIANS && candidate <= MAX_ANGLE_RADIANS;
      if (inRange && (Double.isNaN(best) || Math.abs(candidate - currentRadians) < Math.abs(best - currentRadians))) {
        best = candidate;
      }
    }
    // The range is more than a full turn, so there's always a candidate; clamp just in case.
    return Double.isNaN(best) ? Math.clamp(closest, MIN_ANGLE_RADIANS, MAX_ANGLE_RADIANS) : best;
  }
  // #endregion

  // #region feedforward
  /**
   * While the robot moves, the direction to the target changes even if the turret holds still.
   * Feed forward the turret speed that cancels that, so the loop doesn't lag behind.
   */
  private double aimingFeedforward(Translation2d target) {
    Pose2d pose = robotPose.get();
    ChassisVelocities field = robotVelocity.get().toFieldRelative(pose.getRotation());
    double rx = target.getX() - pose.getX();
    double ry = target.getY() - pose.getY();
    double distanceSquared = rx * rx + ry * ry;
    // How fast the field-relative direction to the target is turning (same formula as 2k26 Turret).
    double targetOmega = distanceSquared < 0.01 ? 0.0 : (ry * field.vx - rx * field.vy) / distanceSquared;
    // The robot's own spin turns the turret with it, so subtract it.
    return KV * (targetOmega - field.omega);
  }
  // #endregion

  public boolean atGoal() {
    return Math.abs(inputs.goalRadians - inputs.positionRadians) < TOLERANCE_RADIANS;
  }

  public double getPositionRadians() {
    return inputs.positionRadians;
  }

  // #region commands
  /** Keep the turret pointed at a spot on the field until interrupted. */
  public Command aimAt(Supplier<Translation2d> target) {
    return runEnd(
            () -> {
              state = TurretState.AUTO_AIM;
              aimTarget = target.get();
            },
            () -> state = TurretState.IDLE)
        .withName("Turret aim");
  }

  /** Go to a robot-relative angle (0 = forward). */
  public Command goTo(Rotation2d angle) {
    return runOnce(
            () -> {
              state = TurretState.POSITION;
              positionGoalRadians = angle.getRadians();
            })
        .andThen(run(() -> {}).until(this::atGoal))
        .withName("Turret to " + Math.round(angle.getDegrees()) + "°");
  }

  public Command runVoltage(double volts) {
    return runEnd(
            () -> {
              state = TurretState.VOLTAGE;
              voltageGoal = volts;
            },
            () -> state = TurretState.IDLE)
        .withName("Turret " + volts + "V");
  }
  // #endregion
}
