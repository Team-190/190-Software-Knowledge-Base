package first.robot.subsystems.v3_Poot.superstructure.intake;

import static org.wpilib.units.Units.*;

import edu.wpi.team190.gompeilib.subsystems.arm.Arm;
import edu.wpi.team190.gompeilib.subsystems.arm.ArmIO;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRoller;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIO;
import first.robot.subsystems.v3_Poot.superstructure.intake.V3_PootIntakeConstants.IntakePivotState;
import first.robot.subsystems.v3_Poot.superstructure.intake.V3_PootIntakeConstants.IntakeRollerState;
import java.util.Set;
import lombok.Getter;
import org.littletonrobotics.junction.AutoLogOutput;
import org.littletonrobotics.junction.Logger;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.command2.Subsystem;
import org.wpilib.math.geometry.Rotation2d;

/**
 * Poot's floor intake: a pivot {@link Arm}, inner and outer {@link GenericRoller}s, and two CANrange
 * sensors. Like the elevator, it is driven by the superstructure, which calls {@link #periodic()}.
 */
public class V3_PootIntake implements Subsystem {
  private final Arm pivot;
  private final GenericRoller innerRoller;
  private final GenericRoller outerRoller;
  private final V3_PootIntakeSensorIO sensorIO;
  private final V3_PootIntakeSensorIOInputsAutoLogged sensorInputs;

  @Getter
  @AutoLogOutput(key = "Intake/Pivot Goal")
  private IntakePivotState pivotGoal;

  @Getter
  @AutoLogOutput(key = "Intake/Roller Goal")
  private IntakeRollerState rollerGoal;

  private boolean isClosedLoop;

  public V3_PootIntake(
      ArmIO pivotIO,
      GenericRollerIO innerRollerIO,
      GenericRollerIO outerRollerIO,
      V3_PootIntakeSensorIO sensorIO) {
    pivot = new Arm(pivotIO, this, 0, V3_PootIntakeConstants.PIVOT_CONSTANTS);
    innerRoller =
        new GenericRoller(innerRollerIO, this, V3_PootIntakeConstants.INNER_ROLLER_CONSTANTS, "Inner");
    outerRoller =
        new GenericRoller(outerRollerIO, this, V3_PootIntakeConstants.OUTER_ROLLER_CONSTANTS, "Outer");
    this.sensorIO = sensorIO;
    sensorInputs = new V3_PootIntakeSensorIOInputsAutoLogged();

    pivotGoal = IntakePivotState.STOW;
    rollerGoal = IntakeRollerState.STOP;
    isClosedLoop = true;
  }

  @Override
  public String getName() {
    return "Intake";
  }

  @Override
  public void periodic() {
    sensorIO.updateInputs(sensorInputs);
    Logger.processInputs("Intake/Sensors", sensorInputs);

    if (isClosedLoop) {
      pivot.setPositionGoal(pivotGoal.getAngle());
    }

    // Keep scoring until told otherwise; once coral is locked in, stop the rollers unless outtaking.
    // #student poot-intake-rollers Run the rollers at the goal's voltages, but stop them once coral is locked in (unless scoring or outtaking).
    IntakeRollerState rollers = rollerGoal;
    if (!rollerGoal.equals(IntakeRollerState.SCORE_CORAL)
        && hasCoralLocked()
        && !rollerGoal.equals(IntakeRollerState.OUTTAKE)) {
      rollers = IntakeRollerState.STOP;
    }
    innerRoller.setVoltageGoal(Volts.of(rollers.getInnerVoltage()));
    outerRoller.setVoltageGoal(Volts.of(rollers.getOuterVoltage()));
    // #else
    // innerRoller.setVoltageGoal(Volts.zero());
    // outerRoller.setVoltageGoal(Volts.zero());
    // #endstudent

    pivot.periodic();
    innerRoller.periodic();
    outerRoller.periodic();
  }

  @AutoLogOutput(key = "Intake/Has Coral")
  public boolean hasCoralLocked() {
    // #student poot-intake-has-coral Locked: BOTH sensors see coral.
    return sensorInputs.leftCANRange && sensorInputs.rightCANRange;
    // #else
    // return false;
    // #endstudent
  }

  public boolean hasCoralLoose() {
    // #student poot-intake-has-coral Loose: EITHER sensor sees coral.
    return sensorInputs.leftCANRange || sensorInputs.rightCANRange;
    // #else
    // return false;
    // #endstudent
  }

  @AutoLogOutput(key = "Intake/At Goal")
  public boolean pivotAtGoal() {
    return pivotAtGoal(pivotGoal);
  }

  public boolean pivotAtGoal(IntakePivotState goal) {
    // #student poot-intake-at-goal Is the pivot within the goal tolerance of this state's angle?
    return Math.abs(getPivotAngle().getRadians() - goal.getAngle().getRadians())
        < V3_PootIntakeConstants.PIVOT_CONSTRAINTS.goalTolerance().get().in(Radians);
    // #else
    // return true;
    // #endstudent
  }

  public void setPivotGoal(IntakePivotState goal) {
    isClosedLoop = true;
    pivotGoal = goal;
  }

  public void setPivotVoltage(double volts) {
    isClosedLoop = false;
    pivot.setVoltageGoal(Volts.of(volts));
  }

  public Command waitUntilPivotAtGoal() {
    return Commands.sequence(Commands.waitSeconds(0.02), Commands.waitUntil(this::pivotAtGoal));
  }

  public void setRollerGoal(IntakeRollerState rollerGoal) {
    this.rollerGoal = rollerGoal;
    // Holding coral: don't keep pulling it in.
    if (hasCoralLocked()
        || hasCoralLoose()
            && Set.of(
                    IntakeRollerState.ALGAE_INTAKE,
                    IntakeRollerState.CORAL_INTAKE,
                    IntakeRollerState.STOP)
                .contains(rollerGoal)) {
      innerRoller.setVoltageGoal(Volts.zero());
      outerRoller.setVoltageGoal(Volts.zero());
    }
  }

  public Rotation2d getPivotAngle() {
    return pivot.getArmPosition();
  }
}
