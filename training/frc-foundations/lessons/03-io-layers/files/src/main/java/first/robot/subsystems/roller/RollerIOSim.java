package first.robot.subsystems.roller;

import first.robot.Constants;
import org.wpilib.math.system.DCMotor;
import org.wpilib.math.system.Models;
import org.wpilib.simulation.DCMotorSim;

/** Physics-simulated roller: a Kraken X60 spinning a small mass through a gearbox. */
public class RollerIOSim implements RollerIO {
  private static final DCMotor GEARBOX = DCMotor.getKrakenX60(1);
  private static final double GEAR_RATIO = 3.0;
  /** Moment of inertia of the rollers, kg·m². */
  private static final double MOI = 0.001;

  // #region sim
  private final DCMotorSim sim =
      new DCMotorSim(Models.singleJointedArmFromPhysicalConstants(GEARBOX, MOI, GEAR_RATIO), GEARBOX);
  private double appliedVolts = 0.0;

  @Override
  public void updateInputs(RollerIOInputs inputs) {
    // #student 03-io-layers Feed the applied voltage to the physics sim, step it one loop, then copy position, velocity, volts, and current into inputs.
    sim.setInputVoltage(appliedVolts);
    sim.update(Constants.LOOP_PERIOD_SECONDS);

    inputs.positionRadians = sim.getAngularPosition();
    inputs.velocityRadiansPerSecond = sim.getAngularVelocity();
    inputs.appliedVolts = appliedVolts;
    inputs.currentAmps = Math.abs(sim.getCurrentDraw());
    // #else
    // #endstudent
  }

  @Override
  public void setVoltage(double volts) {
    // #student 03-io-layers Remember the voltage to apply, limited to -12..12 V.
    appliedVolts = Math.clamp(volts, -12.0, 12.0);
    // #else
    // #endstudent
  }
  // #endregion
}
