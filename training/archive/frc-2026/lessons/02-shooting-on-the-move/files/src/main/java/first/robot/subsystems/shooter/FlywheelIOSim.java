package first.robot.subsystems.shooter;

import static first.robot.subsystems.shooter.ShooterConstants.*;

import first.robot.Constants;
import org.wpilib.math.controller.PIDController;
import org.wpilib.math.system.Models;
import org.wpilib.simulation.DCMotorSim;

public class FlywheelIOSim implements FlywheelIO {
  private final DCMotorSim sim =
      new DCMotorSim(
          Models.singleJointedArmFromPhysicalConstants(FLYWHEEL_MOTOR, FLYWHEEL_MOI, FLYWHEEL_GEAR_RATIO), FLYWHEEL_MOTOR);
  private final PIDController controller = new PIDController(FLYWHEEL_KP, 0.0, 0.0);
  private boolean running = false;
  private double appliedVolts = 0.0;

  @Override
  public void updateInputs(FlywheelIOInputs inputs) {
    appliedVolts =
        running
            ? FLYWHEEL_KV * controller.getSetpoint() + controller.calculate(sim.getAngularVelocity())
            : 0.0;
    appliedVolts = Math.clamp(appliedVolts, -12.0, 12.0);
    sim.setInputVoltage(appliedVolts);
    sim.update(Constants.LOOP_PERIOD_SECONDS);
    inputs.velocityRadiansPerSecond = sim.getAngularVelocity();
    inputs.appliedVolts = appliedVolts;
    inputs.currentAmps = Math.abs(sim.getCurrentDraw());
  }

  @Override
  public void setVelocityGoal(double radiansPerSecond) {
    running = true;
    controller.setSetpoint(radiansPerSecond);
  }

  @Override
  public void stop() {
    running = false;
  }
}
