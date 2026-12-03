package first.robot.subsystems.drive;

import static first.robot.subsystems.drive.DriveConstants.*;

import first.robot.Constants;
import org.wpilib.math.controller.PIDController;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.system.Models;
import org.wpilib.simulation.DCMotorSim;

/**
 * Physics sim of one module. The control loops a TalonFX would run (velocity for drive, position
 * for turn) run here instead, so the rest of the code can't tell the difference.
 */
public class ModuleIOSim implements ModuleIO {
  private final DCMotorSim driveSim =
      new DCMotorSim(Models.singleJointedArmFromPhysicalConstants(DRIVE_MOTOR, 0.025, DRIVE_GEAR_RATIO), DRIVE_MOTOR);
  private final DCMotorSim turnSim =
      new DCMotorSim(Models.singleJointedArmFromPhysicalConstants(TURN_MOTOR, 0.004, TURN_GEAR_RATIO), TURN_MOTOR);

  private final PIDController driveController = new PIDController(DRIVE_KP, 0.0, 0.0);
  private final PIDController turnController = new PIDController(TURN_KP, 0.0, TURN_KD);

  private boolean closedLoop = false;
  private double driveFeedforwardVolts = 0.0;
  private double driveAppliedVolts = 0.0;
  private double turnAppliedVolts = 0.0;

  public ModuleIOSim() {
    // Steering wraps around: -179° and 179° are 2° apart, not 358°.
    turnController.enableContinuousInput(-Math.PI, Math.PI);
  }

  @Override
  public void updateInputs(ModuleIOInputs inputs) {
    if (closedLoop) {
      driveAppliedVolts = driveFeedforwardVolts + driveController.calculate(driveSim.getAngularVelocity());
      turnAppliedVolts = turnController.calculate(turnSim.getAngularPosition());
    } else {
      driveController.reset();
      turnController.reset();
    }
    driveSim.setInputVoltage(Math.clamp(driveAppliedVolts, -12.0, 12.0));
    turnSim.setInputVoltage(Math.clamp(turnAppliedVolts, -12.0, 12.0));
    driveSim.update(Constants.LOOP_PERIOD_SECONDS);
    turnSim.update(Constants.LOOP_PERIOD_SECONDS);

    inputs.drivePositionRadians = driveSim.getAngularPosition();
    inputs.driveVelocityRadiansPerSecond = driveSim.getAngularVelocity();
    inputs.driveAppliedVolts = driveAppliedVolts;
    inputs.driveCurrentAmps = Math.abs(driveSim.getCurrentDraw());

    inputs.turnPosition = Rotation2d.fromRadians(turnSim.getAngularPosition());
    inputs.turnVelocityRadiansPerSecond = turnSim.getAngularVelocity();
    inputs.turnAppliedVolts = turnAppliedVolts;
    inputs.turnCurrentAmps = Math.abs(turnSim.getCurrentDraw());
  }

  @Override
  public void setDriveVelocity(double wheelRadiansPerSecond) {
    closedLoop = true;
    driveFeedforwardVolts = DRIVE_KS * Math.signum(wheelRadiansPerSecond) + DRIVE_KV * wheelRadiansPerSecond;
    driveController.setSetpoint(wheelRadiansPerSecond);
  }

  @Override
  public void setTurnPosition(Rotation2d angle) {
    closedLoop = true;
    turnController.setSetpoint(angle.getRadians());
  }

  @Override
  public void stop() {
    closedLoop = false;
    driveAppliedVolts = 0.0;
    turnAppliedVolts = 0.0;
  }
}
