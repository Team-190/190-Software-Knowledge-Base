package first.robot.subsystems.v3_Poot.climber;

import edu.wpi.team190.gompeilib.core.GompeiLib;
import org.wpilib.math.system.Models;
import org.wpilib.simulation.DCMotorSim;

public class V3_PootClimberIOSim implements V3_PootClimberIO {
  private final DCMotorSim sim;
  private double appliedVolts = 0.0;

  public V3_PootClimberIOSim() {
    sim =
        new DCMotorSim(
            Models.singleJointedArmFromPhysicalConstants(
                V3_PootClimberConstants.MOTOR_PARAMETERS.MOTOR_CONFIG(),
                0.004,
                V3_PootClimberConstants.MOTOR_PARAMETERS.GEAR_RATIO()),
            V3_PootClimberConstants.MOTOR_PARAMETERS.MOTOR_CONFIG());
  }

  @Override
  public void updateInputs(V3_PootClimberIOInputs inputs) {
    appliedVolts = Math.clamp(appliedVolts, -12.0, 12.0);
    sim.setInputVoltage(appliedVolts);
    sim.update(GompeiLib.getLoopPeriod());

    inputs.deploymentPositionRadians = sim.getAngularPosition();
    inputs.deploymentVelocityRadiansPerSecond = sim.getAngularVelocity();
    inputs.deploymentAppliedVolts = appliedVolts;
    inputs.deploymentSupplyCurrentAmps =
        sim.getCurrentDraw() / V3_PootClimberConstants.MOTOR_PARAMETERS.GEARBOX_EFFICIENCY();
    inputs.deploymentTorqueCurrentAmps = sim.getCurrentDraw();
  }

  @Override
  public void setDeploymentVoltage(double volts) {
    appliedVolts = volts;
  }
}
