package first.robot.subsystems.spindexer;

import first.robot.Constants;
import org.wpilib.math.system.DCMotor;
import org.wpilib.math.system.Models;
import org.wpilib.simulation.DCMotorSim;

/** Spindexer physics plus a pretend hopper: fuel leaves while the floor and feeder both push it. */
public class SpindexerIOSim implements SpindexerIO {
  private static final DCMotor MOTOR = DCMotor.getKrakenX60(1);
  /** From 2k26 V1_DoomSpiralSpindexerConstants. */
  private static final double GEAR_RATIO = (117.0 / 10.0) * 2.5;
  private static final double MOI = 0.0271553222;
  /**
   * The floor turns this far (radians) to bring the next fuel to the feeder. At 12 V the floor
   * spins about 21 rad/s, so this works out to roughly 6 fuel per second.
   */
  private static final double RADIANS_PER_FUEL = 3.5;
  public static final int STARTING_FUEL = 8;

  private final DCMotorSim sim = new DCMotorSim(Models.singleJointedArmFromPhysicalConstants(MOTOR, MOI, GEAR_RATIO), MOTOR);
  private double spindexerVolts = 0.0;
  private double feederVolts = 0.0;
  private double travel = 0.0;
  private int fuel = STARTING_FUEL;

  @Override
  public void updateInputs(SpindexerIOInputs inputs) {
    sim.setInputVoltage(spindexerVolts);
    sim.update(Constants.LOOP_PERIOD_SECONDS);
    // Fuel only goes out when the floor turns forward AND the feeder pulls it in.
    if (feederVolts > 6.0 && sim.getAngularVelocity() > 0) {
      travel += sim.getAngularVelocity() * Constants.LOOP_PERIOD_SECONDS;
      while (travel >= RADIANS_PER_FUEL && fuel > 0) {
        travel -= RADIANS_PER_FUEL;
        fuel--;
      }
    }
    inputs.spindexerVelocityRadiansPerSecond = sim.getAngularVelocity();
    inputs.spindexerAppliedVolts = spindexerVolts;
    inputs.feederAppliedVolts = feederVolts;
    inputs.fuelCount = fuel;
  }

  @Override
  public void setVoltages(double spindexerVolts, double feederVolts) {
    this.spindexerVolts = Math.clamp(spindexerVolts, -12.0, 12.0);
    this.feederVolts = Math.clamp(feederVolts, -12.0, 12.0);
  }

  /** Refill the hopper (for practice: the real robot picks fuel up off the floor). */
  public void reload() {
    fuel = STARTING_FUEL;
  }
}
