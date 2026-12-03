package first.robot.v3_Horse.subsystems.rollerfloor;

import static org.wpilib.units.Units.Volts;

import edu.wpi.team190.gompeilib.core.utility.Setpoint;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRoller;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIO;
import first.robot.v3_Horse.V3_HorseRobotState;
import first.robot.v3_Horse.subsystems.rollerfloor.V3_HorseRollerFloorConstants.RollerFloorState;
import lombok.Getter;
import org.littletonrobotics.junction.Logger;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.command2.SubsystemBase;
import org.wpilib.units.VoltageUnit;
import org.wpilib.units.measure.Voltage;

public class V3_HorseRollerFloor extends SubsystemBase {
  private final GenericRoller rollerFloor;
  @Getter private RollerFloorState rollerFloorGoal;
  private final Setpoint<VoltageUnit> rollerFloorSetpoint, rollerFloorOverrideSetpoint;
  // Separate 0 V setpoint so stopping never overwrites the run or override voltage
  private final Setpoint<VoltageUnit> rollerFloorStopSetpoint;

  public V3_HorseRollerFloor(GenericRollerIO rollerFloorIO) {
    rollerFloorGoal = RollerFloorState.STOP;
    rollerFloorSetpoint =
        new Setpoint<>(
            V3_HorseRollerFloorConstants.ROLLER_FLOOR_RUN_VOLTAGE,
            V3_HorseRollerFloorConstants.ROLLER_FLOOR_CONSTANTS.voltageOffsetStep,
            Volts.of(-12),
            Volts.of(12));
    rollerFloorOverrideSetpoint =
        new Setpoint<>(
            V3_HorseRollerFloorConstants.ROLLER_FLOOR_OVERRIDE_VOLTAGE,
            V3_HorseRollerFloorConstants.ROLLER_FLOOR_CONSTANTS.voltageOffsetStep,
            Volts.of(-12),
            Volts.of(12));
    rollerFloorStopSetpoint =
        new Setpoint<>(
            Volts.of(-1.5),
            V3_HorseRollerFloorConstants.ROLLER_FLOOR_CONSTANTS.voltageOffsetStep,
            Volts.of(0),
            Volts.of(0));
    rollerFloor =
        new GenericRoller(
            rollerFloorIO,
            this,
            V3_HorseRollerFloorConstants.ROLLER_FLOOR_CONSTANTS,
            " Floor",
            rollerFloorSetpoint);
  }

  @Override
  public void periodic() {
    // #student 18-rollerfloor-states For each RollerFloorState, pick a voltage setpoint and tell RobotState whether the hopper is running.
    switch (rollerFloorGoal) {
      case RUN:
        V3_HorseRobotState.setHopperRunning(true);
        runRollerFloor(rollerFloorSetpoint);
        break;
      case OVERRIDE:
        V3_HorseRobotState.setHopperRunning(false);
        runRollerFloor(rollerFloorOverrideSetpoint);
        break;
      case STOP:
        V3_HorseRobotState.setHopperRunning(false);

        stopRollerFloor();
        break;
      default:
        V3_HorseRobotState.setHopperRunning(false);
        runRollerFloor(rollerFloorSetpoint);
        break;
    }
    // #else
    // stopRollerFloor();
    // #endstudent
    rollerFloor.periodic();
    Logger.recordOutput(
        "Elastic/Hopper/RollerFloor/Voltage Magnitude",
        String.format("%.1f", Math.abs(rollerFloor.getVoltageGoal().getSetpoint().in(Volts))));
    Logger.recordOutput(
        "Elastic/Hopper/RollerFloor/Voltage Offset",
        String.format("%.1f", rollerFloor.getVoltageGoal().getOffset().in(Volts)));
  }

  public Command setState(RollerFloorState state) {
    // #student 19-rollerfloor-command A command that changes the goal state once and finishes.
    return Commands.runOnce(() -> rollerFloorGoal = state);
    // #else
    // return Commands.none();
    // #endstudent
  }

  public void setRollerFloorVoltage(Voltage voltage) {
    rollerFloorSetpoint.setSetpoint(voltage);
  }

  public void setOverrideRollerFloorVoltage(Voltage voltage) {
    rollerFloorOverrideSetpoint.setSetpoint(voltage);
  }

  public void runRollerFloor(Setpoint<VoltageUnit> voltageSetpoint) {
    rollerFloor.setVoltageGoal(voltageSetpoint);
  }

  public void stopRollerFloor() {
    rollerFloor.setVoltageGoal(rollerFloorStopSetpoint);
  }

  public Command incrementRollerFloorVelocity() {
    return Commands.either(
        Commands.runOnce(rollerFloorSetpoint::increment),
        Commands.either(
            Commands.runOnce(rollerFloorOverrideSetpoint::increment),
            Commands.runOnce(() -> stopRollerFloor()),
            () -> rollerFloorGoal.equals(RollerFloorState.OVERRIDE)),
        () -> rollerFloorGoal.equals(RollerFloorState.RUN));
  }

  public Command decrementRollerFloorVelocity() {
    return Commands.either(
        Commands.runOnce(rollerFloorSetpoint::decrement),
        Commands.either(
            Commands.runOnce(rollerFloorOverrideSetpoint::decrement),
            Commands.runOnce(() -> stopRollerFloor()),
            () -> rollerFloorGoal.equals(RollerFloorState.OVERRIDE)),
        () -> rollerFloorGoal.equals(RollerFloorState.RUN));
  }
}
