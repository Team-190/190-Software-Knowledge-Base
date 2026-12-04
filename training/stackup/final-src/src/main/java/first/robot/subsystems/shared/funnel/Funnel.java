package first.robot.subsystems.shared.funnel;

import static org.wpilib.units.Units.*;

import edu.wpi.team190.gompeilib.subsystems.arm.Arm;
import edu.wpi.team190.gompeilib.subsystems.arm.ArmIO;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRoller;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIO;
import first.robot.subsystems.shared.funnel.FunnelConstants.FunnelState;
import lombok.Getter;
import org.littletonrobotics.junction.AutoLogOutput;
import org.littletonrobotics.junction.Logger;
import java.util.function.BooleanSupplier;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.command2.Subsystem;
import org.wpilib.command2.SubsystemBase;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.system.Timer;

/**
 * The funnel coral falls through on its way to the manipulator. The "clap daddy" ({@link Arm})
 * opens to catch coral and closes to center it; the {@link GenericRoller} pulls it down.
 *
 * <p>StackUp drives it with commands: {@link FunnelCSB} is the registered subsystem the scheduler
 * runs, and its periodic calls this one.
 */
public class Funnel implements Subsystem {
  private final Arm clapDaddy;
  private final GenericRoller roller;
  private final FunnelSensorIO sensorIO;
  private final FunnelSensorIOInputsAutoLogged sensorInputs;

  private double debounceTimestamp;
  private boolean seeded;

  @Getter
  @AutoLogOutput(key = "Funnel/ClapDaddy Goal")
  private FunnelState clapDaddyGoal;

  private double rollerVolts;

  public Funnel(ArmIO clapDaddyIO, GenericRollerIO rollerIO, FunnelSensorIO sensorIO) {
    clapDaddy = new Arm(clapDaddyIO, this, 0, FunnelConstants.CLAP_DADDY_CONSTANTS);
    roller = new GenericRoller(rollerIO, this, FunnelConstants.ROLLER_CONSTANTS, "");
    this.sensorIO = sensorIO;
    sensorInputs = new FunnelSensorIOInputsAutoLogged();

    debounceTimestamp = Timer.getTimestamp();
    clapDaddyGoal = FunnelState.OPENED;
    rollerVolts = 0.0;
  }

  @Override
  public String getName() {
    return "Funnel";
  }

  @Override
  public void periodic() {
    sensorIO.updateInputs(sensorInputs);
    Logger.processInputs("Funnel/Sensors", sensorInputs);

    // The motor's encoder starts at 0 wherever the funnel is at power-on; the CANcoder knows the
    // real angle, so copy it over once.
    // #student reef-funnel-seed Once, at startup: copy the CANcoder's absolute angle into the clap daddy motor's encoder.
    if (!seeded) {
      clapDaddy.setPosition(sensorInputs.clapDaddyAbsolutePosition);
      seeded = true;
    }
    // #else
    // seeded = true;
    // #endstudent

    // Coral has to stay in view for 50 ms before it counts (see hasCoral()).
    if (!sensorInputs.hasCoral) {
      debounceTimestamp = Timer.getTimestamp();
    }

    clapDaddy.setPositionGoal(clapDaddyGoal.getAngle());
    roller.setVoltageGoal(Volts.of(rollerVolts));
    clapDaddy.periodic();
    roller.periodic();
  }

  /** GompeiLib's characterization routine for the clap daddy motor (for tuning feedforward). */
  public Command sysIdRoutine() {
    return clapDaddy.sysIdRoutine();
  }

  public void setClapDaddyGoal(FunnelState goal) {
    clapDaddyGoal = goal;
  }

  public void setRollerVoltage(double volts) {
    rollerVolts = volts;
  }

  public boolean hasCoral() {
    // #student reef-funnel-debounce Coral counts only after the beam break has seen it for 50 ms straight.
    return sensorInputs.hasCoral && Timer.getTimestamp() > debounceTimestamp + 0.05;
    // #else
    // return false;
    // #endstudent
  }

  @AutoLogOutput(key = "Funnel/At Goal")
  public boolean atGoal() {
    return clapDaddy.atPositionGoal();
  }

  public Rotation2d getAngle() {
    return clapDaddy.getArmPosition();
  }

  /** The funnel as a command-based subsystem. */
  public class FunnelCSB extends SubsystemBase {
    @Override
    public void periodic() {
      Funnel.this.periodic();
    }

    public Command setClapDaddyGoal(FunnelState goal) {
      return Commands.runOnce(() -> Funnel.this.setClapDaddyGoal(goal));
    }

    public FunnelState getClapDaddyGoal() {
      return clapDaddyGoal;
    }

    private Command setRollerVoltage(double volts) {
      return Commands.run(() -> Funnel.this.setRollerVoltage(volts));
    }

    /** Open, wait for coral, close on it, and keep pulling until the manipulator has it. */
    public Command intakeCoral(BooleanSupplier coralLocked) {
      // #student stack-funnel-intake Open, wait for coral, close on it, keep the roller running until the manipulator has it; always open and stop at the end.
      return Commands.race(
              Commands.sequence(
                  setClapDaddyGoal(FunnelState.OPENED),
                  Commands.waitUntil(() -> hasCoral()),
                  setClapDaddyGoal(FunnelState.CLOSED),
                  Commands.waitUntil(coralLocked)),
              setRollerVoltage(12.0))
          .finallyDo(
              () -> {
                clapDaddyGoal = FunnelState.OPENED;
                Funnel.this.setRollerVoltage(0.0);
              });
      // #else
      // return Commands.none();
      // #endstudent
    }

    public Command funnelClosedOverride() {
      return this.runEnd(
          () -> {
            clapDaddyGoal = FunnelState.CLOSED;
            Funnel.this.setRollerVoltage(12);
          },
          () -> {
            clapDaddyGoal = FunnelState.OPENED;
            Funnel.this.setRollerVoltage(0);
          });
    }

    public Command sysIdRoutine() {
      return Funnel.this.sysIdRoutine();
    }

    public boolean hasCoral() {
      return Funnel.this.hasCoral();
    }

    public boolean atGoal() {
      return Funnel.this.atGoal();
    }

    public Rotation2d getAngle() {
      return Funnel.this.getAngle();
    }
  }

  public FunnelCSB getCSB() {
    return new FunnelCSB();
  }
}
