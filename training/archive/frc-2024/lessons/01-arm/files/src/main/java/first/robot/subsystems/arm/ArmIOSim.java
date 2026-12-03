package first.robot.subsystems.arm;

import static first.robot.subsystems.arm.ArmConstants.*;

import first.robot.Constants;
import org.wpilib.math.controller.ArmFeedforward;
import org.wpilib.math.controller.ProfiledPIDController;
import org.wpilib.math.system.Models;
import org.wpilib.math.trajectory.TrapezoidProfile;
import org.wpilib.simulation.SingleJointedArmSim;

public class ArmIOSim implements ArmIO {
  private final SingleJointedArmSim sim =
      new SingleJointedArmSim(
          Models.singleJointedArmFromPhysicalConstants(MOTOR, MOI, GEAR_RATIO),
          MOTOR,
          GEAR_RATIO,
          LENGTH_METERS,
          MIN_ANGLE,
          MAX_ANGLE,
          true, // simulate gravity
          MIN_ANGLE);
  private final ProfiledPIDController feedback =
      new ProfiledPIDController(KP, 0.0, 0.0, new TrapezoidProfile.Constraints(MAX_VELOCITY, MAX_ACCELERATION));
  private final ArmFeedforward feedforward = new ArmFeedforward(KS, KG, KV);
  private double appliedVolts = 0.0;

  public ArmIOSim() {
    feedback.reset(MIN_ANGLE);
    feedback.setGoal(MIN_ANGLE);
  }

  // #region control
  @Override
  public void updateInputs(ArmIOInputs inputs) {
    double feedbackVolts = feedback.calculate(sim.getAngle());
    TrapezoidProfile.State setpoint = feedback.getSetpoint();
    // ArmFeedforward uses kG·cos(angle): full kG when level, none when straight up.
    appliedVolts = Math.clamp(feedbackVolts + feedforward.calculate(setpoint.position, setpoint.velocity), -12.0, 12.0);
    sim.setInputVoltage(appliedVolts);
    sim.update(Constants.LOOP_PERIOD_SECONDS);

    inputs.positionRadians = sim.getAngle();
    inputs.velocityRadiansPerSecond = sim.getVelocity();
    inputs.appliedVolts = appliedVolts;
    inputs.currentAmps = Math.abs(sim.getCurrentDraw());
    inputs.goalRadians = feedback.getGoal().position;
    inputs.setpointRadians = setpoint.position;
  }
  // #endregion

  @Override
  public void setPositionGoal(double radians) {
    feedback.setGoal(Math.clamp(radians, MIN_ANGLE, MAX_ANGLE));
  }
}
