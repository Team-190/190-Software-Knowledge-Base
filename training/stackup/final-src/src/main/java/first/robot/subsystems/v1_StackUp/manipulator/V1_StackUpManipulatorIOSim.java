package first.robot.subsystems.v1_StackUp.manipulator;

import first.robot.Constants;
import org.wpilib.math.system.DCMotor;
import org.wpilib.math.system.Models;
import org.wpilib.simulation.DCMotorSim;

public class V1_StackUpManipulatorIOSim implements V1_StackUpManipulatorIO {
  private final DCMotorSim sim;

  private double appliedVolts;

  public V1_StackUpManipulatorIOSim() {
    sim =
        new DCMotorSim(
            Models.singleJointedArmFromPhysicalConstants(DCMotor.getKrakenX60Foc(1), 0.004, 3.0),
            DCMotor.getKrakenX60Foc(1));

    appliedVolts = 0.0;
  }

  @Override
  public void updateInputs(V1_StackUpManipulatorIOInputs inputs) {
    appliedVolts = Math.clamp(appliedVolts, -12.0, 12.0);

    sim.setInputVoltage(appliedVolts);
    sim.update(Constants.LOOP_PERIOD_SECONDS);

    inputs.positionRadians = sim.getAngularPosition();
    inputs.velocityRadiansPerSecond = sim.getAngularVelocity();
    inputs.appliedVolts = appliedVolts;
    inputs.supplyCurrentAmps = sim.getCurrentDraw();
  }

  public void setVoltage(double volts) {
    appliedVolts = volts;
  }
}
