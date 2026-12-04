package first.robot.subsystems.roller;

import org.littletonrobotics.junction.Logger;
import org.wpilib.command2.Command;
import org.wpilib.command2.SubsystemBase;
import org.wpilib.math.controller.PIDController;
import org.wpilib.math.controller.SimpleMotorFeedforward;
import org.wpilib.tunable.TunableDouble;
import org.wpilib.tunable.Tunables;

/** A roller (intake, feeder, ...). It only talks to RollerIO, never to a motor directly. */
public class Roller extends SubsystemBase {
  private final RollerIO io;
  private final RollerIOInputsAutoLogged inputs = new RollerIOInputsAutoLogged();

  // #region tunables
  // Published to NetworkTables under /Tunables/Roller/. Edit them live from AdvantageScope.
  private final TunableDouble kS = Tunables.addDouble("Roller/kS", 0.0);
  private final TunableDouble kV = Tunables.addDouble("Roller/kV", 0.0);
  private final TunableDouble kP = Tunables.addDouble("Roller/kP", 0.0);
  // #endregion

  private final PIDController pid = new PIDController(0.0, 0.0, 0.0);
  private SimpleMotorFeedforward feedforward = new SimpleMotorFeedforward(0.0, 0.0);
  private double lastKS = Double.NaN;
  private double lastKV = Double.NaN;

  public Roller(RollerIO io) {
    this.io = io;
  }

  @Override
  public void periodic() {
    io.updateInputs(inputs);
    // Records every input to the log, or in replay, *reads* them from the log instead.
    Logger.processInputs("Roller", inputs);

    // #region apply-gains
    // #student 05-tuning Every loop, copy kP into the PID; rebuild the feedforward only when kS or kV changed.
    // Gains can change at any moment, so pick up new values every loop.
    pid.setP(kP.get());
    if (kS.get() != lastKS || kV.get() != lastKV) {
      lastKS = kS.get();
      lastKV = kV.get();
      feedforward = new SimpleMotorFeedforward(lastKS, lastKV);
    }
    // #else
    // #endstudent
    // #endregion
  }

  /** Runs the roller at {@code volts} while scheduled, and stops it when interrupted. */
  public Command runVoltage(double volts) {
    return runEnd(() -> io.setVoltage(volts), () -> io.setVoltage(0.0)).withName("Roller " + volts + "V");
  }

  // #region velocity
  /** Holds the roller at {@code radiansPerSecond} using feedforward plus feedback. */
  public Command runVelocity(double radiansPerSecond) {
    // #student 05-tuning While scheduled: volts = feedforward for the target speed + PID correction from the measured speed; log the setpoint and error. Stop at the end.
    return runEnd(
            () -> {
              // Feedforward: the voltage we *expect* to need. Feedback: a correction for the rest.
              double volts =
                  feedforward.calculate(radiansPerSecond)
                      + pid.calculate(inputs.velocityRadiansPerSecond, radiansPerSecond);
              io.setVoltage(volts);
              Logger.recordOutput("Roller/SetpointRadiansPerSecond", radiansPerSecond);
              Logger.recordOutput("Roller/ErrorRadiansPerSecond", radiansPerSecond - inputs.velocityRadiansPerSecond);
            },
            () -> io.setVoltage(0.0))
        .withName("Roller " + radiansPerSecond + " rad/s");
    // #else
    // return runOnce(() -> {});
    // #endstudent
  }
  // #endregion
}
