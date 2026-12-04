package first.robot.subsystems.v3_Poot.superstructure.manipulator;

import static org.wpilib.units.Units.*;

import edu.wpi.team190.gompeilib.core.GompeiLib;
import edu.wpi.team190.gompeilib.core.utility.control.Gains;
import edu.wpi.team190.gompeilib.core.utility.control.constraints.AngularPositionConstraints;
import edu.wpi.team190.gompeilib.core.utility.phoenix.GainSlot;
import edu.wpi.team190.gompeilib.subsystems.arm.ArmConstants;
import edu.wpi.team190.gompeilib.subsystems.arm.ArmIO;
import java.util.Arrays;
import org.wpilib.math.controller.ArmFeedforward;
import org.wpilib.math.controller.ProfiledPIDController;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.system.Models;
import org.wpilib.math.trajectory.TrapezoidProfile;
import org.wpilib.simulation.SingleJointedArmSim;
import org.wpilib.units.measure.Voltage;

/**
 * Simulates Poot's manipulator arm. GompeiLib's {@code ArmIOSim} stops the arm at its min/max
 * angles, but this arm spins all the way around, so the physics here has no hard stops and the PID
 * wraps at +/-180 degrees (the shorter way around), like the real TalonFX's ContinuousWrap.
 */
public class V3_PootManipulatorArmIOSim implements ArmIO {
  private final ArmConstants constants;
  private final SingleJointedArmSim sim;
  private final ProfiledPIDController feedback;
  private final Gains[] slots;
  private ArmFeedforward feedforward;
  private GainSlot gainSlot = GainSlot.ZERO;
  private double appliedVolts = 0.0;
  private boolean isClosedLoop = true;

  public V3_PootManipulatorArmIOSim(ArmConstants constants) {
    this.constants = constants;
    var params = constants.armParameters;
    sim =
        new SingleJointedArmSim(
            Models.singleJointedArmFromPhysicalConstants(
                params.motorConfig(), params.momentOfInertia(), params.gearRatio()),
            params.motorConfig(),
            params.gearRatio(),
            params.lengthMeters(),
            Double.NEGATIVE_INFINITY,
            Double.POSITIVE_INFINITY,
            true,
            0.0);
    slots = new Gains[] {constants.slot0Gains, constants.slot1Gains, constants.slot2Gains};
    feedback =
        new ProfiledPIDController(
            constants.slot0Gains.getKP(),
            0.0,
            constants.slot0Gains.getKD(),
            new TrapezoidProfile.Constraints(
                constants.constraints.maxVelocity().get().in(RadiansPerSecond),
                constants.constraints.maxAcceleration().get().in(RadiansPerSecondPerSecond)));
    feedback.enableContinuousInput(-Math.PI, Math.PI);
    feedforward = feedforwardFor(constants.slot0Gains);
  }

  // WPILib's order is (kS, kG, kV, kA).
  private static ArmFeedforward feedforwardFor(Gains gains) {
    // #student poot-manipulator-sim-ff Build an ArmFeedforward from the gains (mind WPILib's argument order).
    return new ArmFeedforward(gains.getKS(), gains.getKG(), gains.getKV(), gains.getKA());
    // #else
    // return new ArmFeedforward(0.0, 0.0, 0.0);
    // #endstudent
  }

  @Override
  public void updateInputs(ArmIOInputs inputs) {
    // #student poot-manipulator-sim-control Closed loop: voltage = PID toward the goal + feedforward for gravity and motion.
    if (isClosedLoop) {
      appliedVolts =
          feedback.calculate(sim.getAngle())
              + feedforward.calculate(sim.getAngle(), feedback.getSetpoint().velocity);
    }
    // #else
    // #endstudent
    appliedVolts = Math.clamp(appliedVolts, -12.0, 12.0);
    sim.setInputVoltage(appliedVolts);
    sim.update(GompeiLib.getLoopPeriod());

    inputs.position = Rotation2d.fromRadians(sim.getAngle());
    inputs.velocity = RadiansPerSecond.of(sim.getVelocity());
    int n = constants.armParameters.numMotors();
    inputs.appliedVolts = new double[n];
    inputs.supplyCurrentAmps = new double[n];
    inputs.torqueCurrentAmps = new double[n];
    inputs.temperatureCelsius = new double[n];
    Arrays.fill(inputs.appliedVolts, appliedVolts);
    Arrays.fill(inputs.supplyCurrentAmps, sim.getCurrentDraw());
    Arrays.fill(inputs.torqueCurrentAmps, sim.getCurrentDraw());
    inputs.positionGoal = Rotation2d.fromRadians(feedback.getGoal().position);
    inputs.positionSetpoint = Rotation2d.fromRadians(feedback.getSetpoint().position);
    inputs.positionError = Rotation2d.fromRadians(feedback.getPositionError());
    inputs.gainSlot = gainSlot;
  }

  @Override
  public void setVoltageGoal(Voltage voltageGoal) {
    isClosedLoop = false;
    appliedVolts = voltageGoal.in(Volts);
  }

  @Override
  public void setPositionGoal(Rotation2d positionGoal) {
    if (!isClosedLoop) feedback.reset(sim.getAngle(), sim.getVelocity());
    isClosedLoop = true;
    feedback.setGoal(positionGoal.getRadians());
  }

  @Override
  public boolean atPositionGoal(Rotation2d positionReference) {
    return Math.abs(Rotation2d.fromRadians(sim.getAngle()).minus(positionReference).getRadians())
        < constants.constraints.goalTolerance().get().in(Radians);
  }

  @Override
  public void setPosition(Rotation2d position) {
    sim.setState(position.getRadians(), 0.0);
  }

  @Override
  public void setGainSlot(GainSlot slot) {
    gainSlot = slot;
    Gains gains = slots[slot.ordinal()];
    feedback.setPID(gains.getKP(), 0.0, gains.getKD());
    feedforward = feedforwardFor(gains);
  }

  @Override
  public void updateGains(Gains gains, GainSlot slot) {
    if (slot == gainSlot) setGainSlot(slot);
  }

  @Override
  public void updateConstraints(AngularPositionConstraints constraints) {
    feedback.setConstraints(
        new TrapezoidProfile.Constraints(
            constraints.maxVelocity().get().in(RadiansPerSecond),
            constraints.maxAcceleration().get().in(RadiansPerSecondPerSecond)));
  }
}
