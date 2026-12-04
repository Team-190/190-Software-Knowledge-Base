package first.robot.commands;

import static first.robot.subsystems.drive.DriveConstants.MAX_ANGULAR_SPEED;
import static first.robot.subsystems.drive.DriveConstants.MAX_LINEAR_SPEED;

import first.robot.subsystems.drive.Drive;
import java.util.function.DoubleSupplier;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.math.kinematics.ChassisVelocities;
import org.wpilib.math.util.MathUtil;

public final class DriveCommands {
  private static final double DEADBAND = 0.1;

  private DriveCommands() {}

  /**
   * Field-relative joystick drive: pushing the stick "up" always drives away from the driver,
   * whichever way the robot faces. Inputs are -1..1; +x forward, +y left, +omega counter-clockwise.
   */
  public static Command joystickDrive(Drive drive, DoubleSupplier x, DoubleSupplier y, DoubleSupplier omega) {
    return Commands.run(
            () -> {
              // Deadband, then square the input (keeping its sign) for finer control at low speed.
              double vx = MathUtil.copyDirectionPow(MathUtil.applyDeadband(x.getAsDouble(), DEADBAND), 2);
              double vy = MathUtil.copyDirectionPow(MathUtil.applyDeadband(y.getAsDouble(), DEADBAND), 2);
              double w = MathUtil.copyDirectionPow(MathUtil.applyDeadband(omega.getAsDouble(), DEADBAND), 2);
              ChassisVelocities fieldRelative =
                  new ChassisVelocities(vx * MAX_LINEAR_SPEED, vy * MAX_LINEAR_SPEED, w * MAX_ANGULAR_SPEED);
              drive.runVelocity(fieldRelative.toRobotRelative(drive.getRotation()));
            },
            drive)
        .withName("Joystick drive");
  }
}
