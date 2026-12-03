package first.robot.subsystems.turret;

import static first.robot.subsystems.turret.TurretConstants.*;

import first.robot.Constants;
import org.wpilib.math.controller.PIDController;
import org.wpilib.math.system.Models;
import org.wpilib.simulation.DCMotorSim;

/** The turret's physics, plus the position loop a TalonFX would run (MotionMagic on the robot). */
public class TurretIOSim implements TurretIO {
  private final DCMotorSim sim =
      new DCMotorSim(Models.singleJointedArmFromPhysicalConstants(MOTOR, MOI, GEAR_RATIO), MOTOR);
  private final PIDController controller = new PIDController(KP, 0.0, KD);
  private boolean closedLoop = false;
  private double feedforwardVolts = 0.0;
  private double appliedVolts = 0.0;

  @Override
  public void updateInputs(TurretIOInputs inputs) {
    if (closedLoop) appliedVolts = controller.calculate(sim.getAngularPosition()) + feedforwardVolts;
    appliedVolts = Math.clamp(appliedVolts, -12.0, 12.0);
    sim.setInputVoltage(appliedVolts);
    sim.update(Constants.LOOP_PERIOD_SECONDS);

    inputs.positionRadians = sim.getAngularPosition();
    inputs.velocityRadiansPerSecond = sim.getAngularVelocity();
    inputs.appliedVolts = appliedVolts;
    inputs.currentAmps = Math.abs(sim.getCurrentDraw());
    inputs.goalRadians = controller.getSetpoint();
  }

  @Override
  public void setVoltage(double volts) {
    closedLoop = false;
    appliedVolts = volts;
  }

  @Override
  public void setPositionGoal(double radians, double feedforwardVolts) {
    closedLoop = true;
    controller.setSetpoint(radians);
    this.feedforwardVolts = feedforwardVolts;
  }
}
