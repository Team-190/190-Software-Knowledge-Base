package first.robot.subsystems.v2_Redundancy.superstructure.manipulator;

import edu.wpi.team190.gompeilib.core.GompeiLib;
import org.wpilib.math.system.DCMotor;
import org.wpilib.math.system.Models;
import org.wpilib.simulation.DCMotorSim;

public class V2_RedundancyManipulatorRollerIOSim implements V2_RedundancyManipulatorRollerIO {
  private final DCMotorSim sim =
      new DCMotorSim(
          Models.singleJointedArmFromPhysicalConstants(DCMotor.getKrakenX60Foc(1), 0.004, 3.0),
          DCMotor.getKrakenX60Foc(1));
  private double appliedVolts = 0.0;

  @Override
  public void updateInputs(V2_RedundancyManipulatorRollerIOInputs inputs) {
    // #student red-manipulator-roller-sim Simulate the roller: clamp and apply the voltage, step the motor model, report speed and acceleration.
    appliedVolts = Math.clamp(appliedVolts, -12.0, 12.0);
    sim.setInputVoltage(appliedVolts);
    sim.update(GompeiLib.getLoopPeriod());
    inputs.velocityRadiansPerSecond = sim.getAngularVelocity();
    inputs.accelerationRadiansPerSecondSquared = sim.getAngularAcceleration();
    inputs.appliedVolts = appliedVolts;
    inputs.supplyCurrentAmps = sim.getCurrentDraw();
    // Like the team's sim, torque current stays 0: nothing in sim pushes back on the roller.
    // #else
    // #endstudent
  }

  @Override
  public void setVoltage(double volts) {
    appliedVolts = volts;
  }
}
