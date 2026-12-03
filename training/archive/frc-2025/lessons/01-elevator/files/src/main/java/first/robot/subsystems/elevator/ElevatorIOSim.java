package first.robot.subsystems.elevator;

import static first.robot.subsystems.elevator.ElevatorConstants.*;

import first.robot.Constants;
import org.wpilib.math.controller.ElevatorFeedforward;
import org.wpilib.math.controller.ProfiledPIDController;
import org.wpilib.math.system.Models;
import org.wpilib.math.trajectory.TrapezoidProfile;
import org.wpilib.simulation.ElevatorSim;

/** Elevator physics (gravity included) plus the profiled loop the TalonFX runs as MotionMagic. */
public class ElevatorIOSim implements ElevatorIO {
  // #region sim
  private final ElevatorSim sim =
      new ElevatorSim(
          Models.elevatorFromPhysicalConstants(MOTORS, CARRIAGE_MASS_KG, DRUM_RADIUS_METERS, GEAR_RATIO),
          MOTORS,
          MIN_HEIGHT_METERS,
          MAX_HEIGHT_METERS,
          true, // simulate gravity
          MIN_HEIGHT_METERS);
  // #endregion

  // #region control
  private final ProfiledPIDController feedback =
      new ProfiledPIDController(KP, 0.0, KD, new TrapezoidProfile.Constraints(CRUISE_VELOCITY, MAX_ACCELERATION));
  private final ElevatorFeedforward feedforward = new ElevatorFeedforward(KS, KG, KV);
  private boolean closedLoop = true;
  private double appliedVolts = 0.0;

  @Override
  public void updateInputs(ElevatorIOInputs inputs) {
    if (closedLoop) {
      // Feedback chases the profile's setpoint; feedforward supplies what the setpoint's *velocity*
      // needs, plus kG to hold up the carriage.
      double feedbackVolts = feedback.calculate(sim.getPosition());
      appliedVolts = feedbackVolts + feedforward.calculate(feedback.getSetpoint().velocity);
    }
    appliedVolts = Math.clamp(appliedVolts, -12.0, 12.0);
    sim.setInputVoltage(appliedVolts);
    sim.update(Constants.LOOP_PERIOD_SECONDS);
    // #endregion

    inputs.positionMeters = sim.getPosition();
    inputs.velocityMetersPerSecond = sim.getVelocity();
    inputs.appliedVolts = appliedVolts;
    inputs.currentAmps = Math.abs(sim.getCurrentDraw());
    inputs.goalMeters = feedback.getGoal().position;
    inputs.setpointMeters = feedback.getSetpoint().position;
  }

  @Override
  public void setPositionGoal(double meters) {
    if (!closedLoop) feedback.reset(sim.getPosition(), sim.getVelocity());
    closedLoop = true;
    feedback.setGoal(Math.clamp(meters, MIN_HEIGHT_METERS, MAX_HEIGHT_METERS));
  }

  @Override
  public void setVoltage(double volts) {
    closedLoop = false;
    appliedVolts = volts;
  }
}
