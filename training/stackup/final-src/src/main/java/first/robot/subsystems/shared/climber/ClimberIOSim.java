package first.robot.subsystems.shared.climber;

import first.robot.Constants;
import org.wpilib.math.system.Models;
import org.wpilib.simulation.DCMotorSim;

public class ClimberIOSim implements ClimberIO {
  private final DCMotorSim sim;

  private double appliedVolts;

  public ClimberIOSim() {
    sim =
        new DCMotorSim(
            Models.singleJointedArmFromPhysicalConstants(
                ClimberConstants.MOTOR_PARAMETERS.MOTOR_CONFIG(),
                0.004,
                ClimberConstants.MOTOR_PARAMETERS.GEAR_RATIO()),
            ClimberConstants.MOTOR_PARAMETERS.MOTOR_CONFIG());

    appliedVolts = 0.0;
  }

  @Override
  public void updateInputs(ClimberIOInputs inputs) {
    appliedVolts = Math.clamp(appliedVolts, -12.0, 12.0);
    sim.setInputVoltage(appliedVolts);
    sim.update(Constants.LOOP_PERIOD_SECONDS);

    // Update in standardized order
    inputs.positionRadians = sim.getAngularPosition();
    inputs.velocityRadiansPerSecond = sim.getAngularVelocity();
    inputs.appliedVolts = appliedVolts;
    inputs.supplyCurrentAmps =
        sim.getCurrentDraw() / ClimberConstants.MOTOR_PARAMETERS.GEARBOX_EFFICIENCY();
    inputs.torqueCurrentAmps = sim.getCurrentDraw();
  }

  @Override
  public void setVoltage(double volts) {
    appliedVolts = volts;
  }

  @Override
  public boolean isClimbed() {
    return false;
  }
}
