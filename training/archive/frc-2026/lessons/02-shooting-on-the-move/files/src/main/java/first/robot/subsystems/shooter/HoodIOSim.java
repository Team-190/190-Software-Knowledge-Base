package first.robot.subsystems.shooter;

import static first.robot.subsystems.shooter.ShooterConstants.*;

import first.robot.Constants;
import org.wpilib.math.controller.PIDController;
import org.wpilib.math.system.Models;
import org.wpilib.simulation.DCMotorSim;

public class HoodIOSim implements HoodIO {
  private final DCMotorSim sim =
      new DCMotorSim(Models.singleJointedArmFromPhysicalConstants(HOOD_MOTOR, HOOD_MOI, HOOD_GEAR_RATIO), HOOD_MOTOR);
  private final PIDController controller = new PIDController(HOOD_KP, 0.0, 0.0);
  private double appliedVolts = 0.0;

  @Override
  public void updateInputs(HoodIOInputs inputs) {
    appliedVolts = Math.clamp(controller.calculate(sim.getAngularPosition()), -12.0, 12.0);
    sim.setInputVoltage(appliedVolts);
    sim.update(Constants.LOOP_PERIOD_SECONDS);
    inputs.positionRadians = sim.getAngularPosition();
    inputs.velocityRadiansPerSecond = sim.getAngularVelocity();
    inputs.appliedVolts = appliedVolts;
    inputs.currentAmps = Math.abs(sim.getCurrentDraw());
  }

  @Override
  public void setPositionGoal(double radians) {
    // The hood has hard stops; never ask it to go past them.
    controller.setSetpoint(Math.clamp(radians, HOOD_MIN_RADIANS, HOOD_MAX_RADIANS));
  }
}
