package first.robot.subsystems.shared.funnel;

import static org.wpilib.units.Units.*;

import edu.wpi.team190.gompeilib.subsystems.arm.Arm;
import edu.wpi.team190.gompeilib.subsystems.arm.ArmIO;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRoller;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIO;
import first.robot.RobotState;
import first.robot.RobotState.RobotMode;
import first.robot.subsystems.shared.funnel.FunnelConstants.FunnelRollerState;
import first.robot.subsystems.shared.funnel.FunnelConstants.FunnelState;
import lombok.Getter;
import lombok.Setter;
import org.littletonrobotics.junction.AutoLogOutput;
import org.littletonrobotics.junction.Logger;
import org.wpilib.command2.Command;
import org.wpilib.command2.Subsystem;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.system.Timer;

/**
 * The funnel coral falls through on its way to the manipulator. The "clap daddy" ({@link Arm})
 * opens to catch coral and closes to center it; the {@link GenericRoller} pulls it down. Driven by
 * the superstructure, which calls {@link #periodic()}.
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

  @Getter
  @AutoLogOutput(key = "Funnel/Roller Goal")
  private FunnelRollerState rollerGoal;

  @Setter private boolean manipulatorHasCoral;

  public Funnel(ArmIO clapDaddyIO, GenericRollerIO rollerIO, FunnelSensorIO sensorIO) {
    clapDaddy = new Arm(clapDaddyIO, this, 0, FunnelConstants.CLAP_DADDY_CONSTANTS);
    roller = new GenericRoller(rollerIO, this, FunnelConstants.ROLLER_CONSTANTS, "");
    this.sensorIO = sensorIO;
    sensorInputs = new FunnelSensorIOInputsAutoLogged();

    debounceTimestamp = Timer.getTimestamp();
    clapDaddyGoal = FunnelState.OPENED;
    rollerGoal = FunnelRollerState.STOP;
    manipulatorHasCoral = false;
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

    // #student red-funnel-auto-close While intaking: close on coral the funnel sees, open again once the manipulator has it.
    if (RobotState.isIntakingCoral()) {
      if (hasCoral()) {
        clapDaddyGoal = FunnelState.CLOSED;
      }
      if (manipulatorHasCoral) {
        clapDaddyGoal = FunnelState.OPENED;
      }
    }
    // #else
    // #endstudent
    if (RobotMode.auto() && RobotState.isAutoClapOverride()) {
      clapDaddyGoal = FunnelState.CLOSED;
    }

    clapDaddy.setPositionGoal(clapDaddyGoal.getAngle());
    roller.setVoltageGoal(Volts.of(rollerGoal.getVoltage()));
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

  public void setRollerGoal(FunnelRollerState state) {
    rollerGoal = state;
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
}
