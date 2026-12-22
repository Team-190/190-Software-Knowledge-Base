package first.robot.subsystems.v2_Redundancy.superstructure.manipulator;

import static org.wpilib.units.Units.*;

import edu.wpi.team190.gompeilib.subsystems.arm.Arm;
import edu.wpi.team190.gompeilib.subsystems.arm.ArmIO;
import org.wpilib.command2.Subsystem;

import first.robot.RobotState;
import first.robot.subsystems.v2_Redundancy.superstructure.V2_RedundancySuperstructure;
import first.robot.subsystems.v2_Redundancy.superstructure.V2_RedundancySuperstructureStates;
import first.robot.subsystems.v2_Redundancy.superstructure.manipulator.V2_RedundancyManipulatorConstants.ManipulatorArmState;
import first.robot.subsystems.v2_Redundancy.superstructure.manipulator.V2_RedundancyManipulatorConstants.ManipulatorRollerState;
import java.util.Set;
import lombok.Getter;
import org.littletonrobotics.junction.AutoLogOutput;
import org.littletonrobotics.junction.Logger;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.command2.sysid.SysIdRoutine;
import org.wpilib.command2.sysid.SysIdRoutine.Direction;
import org.wpilib.math.geometry.Rotation2d;

/**
 * Redundancy's algae manipulator: an {@link Arm} and a roller. Driven by the superstructure, which
 * calls {@link #periodic()}.
 */
public class V2_RedundancyManipulator implements Subsystem {
  private final Arm arm;
  private final V2_RedundancyManipulatorRollerIO rollerIO;
  private final V2_RedundancyManipulatorRollerIOInputsAutoLogged rollerInputs;
  private boolean isClosedLoop;

  @Getter
  @AutoLogOutput(key = "Manipulator/Arm Goal")
  private ManipulatorArmState armGoal;

  @Getter
  @AutoLogOutput(key = "Manipulator/Roller Goal")
  private ManipulatorRollerState rollerGoal;

  public V2_RedundancyManipulator(ArmIO armIO, V2_RedundancyManipulatorRollerIO rollerIO) {
    arm = new Arm(armIO, this, 0, V2_RedundancyManipulatorConstants.ARM_CONSTANTS);
    this.rollerIO = rollerIO;
    rollerInputs = new V2_RedundancyManipulatorRollerIOInputsAutoLogged();
    isClosedLoop = true;

    armGoal = ManipulatorArmState.STOW_DOWN;
    rollerGoal = ManipulatorRollerState.STOP;
  }

  @Override
  public String getName() {
    return "Manipulator";
  }

  @Override
  public void periodic() {
    rollerIO.updateInputs(rollerInputs);
    Logger.processInputs("Manipulator/Roller", rollerInputs);

    if (isClosedLoop) arm.setPositionGoal(armGoal.getAngle());

    if (RobotState.isHasAlgae()
        && Set.of(
                ManipulatorRollerState.STOP,
                ManipulatorRollerState.ALGAE_INTAKE,
                ManipulatorRollerState.CORAL_INTAKE)
            .contains(rollerGoal)) {
      rollerIO.setVoltage(holdVoltage());
    } else {
      rollerIO.setVoltage(rollerGoal.getVoltage());
    }

    if (hasAlgae() && RobotState.isIntakingAlgae()) {
      RobotState.setHasAlgae(true);
    }
    arm.periodic();
  }

  public Rotation2d getArmAngle() {
    return arm.getArmPosition();
  }

  public void setRollerGoal(ManipulatorRollerState rollerGoal) {
    // Remember it: periodic() runs after this and sends the roller its goal again. (The team's
    // version never stored it, so periodic() put the roller back to STOP every loop.)
    this.rollerGoal = rollerGoal;
    if (RobotState.isHasAlgae()
        && Set.of(
                ManipulatorRollerState.STOP,
                ManipulatorRollerState.ALGAE_INTAKE,
                ManipulatorRollerState.CORAL_INTAKE)
            .contains(rollerGoal)) {
      rollerIO.setVoltage(holdVoltage());
    } else {
      rollerIO.setVoltage(rollerGoal.getVoltage());
    }
  }

  @AutoLogOutput(key = "Manipulator/Has Coral")
  public boolean hasCoral() {
    return Math.abs(rollerInputs.torqueCurrentAmps)
        > V2_RedundancyManipulatorConstants.ROLLER_CURRENT_THRESHOLD;
  }

  @AutoLogOutput(key = "Manipulator/Has Algae")
  public boolean hasAlgae() {
    // #student red-manipulator-has-algae While intaking algae, a ball in the roller makes it spin slow and steady.
    return RobotState.isIntakingAlgae()
        && Math.abs(rollerInputs.accelerationRadiansPerSecondSquared) < 1000
        && Math.abs(rollerInputs.velocityRadiansPerSecond) <= 70;
    // #else
    // return false;
    // #endstudent
  }

  @AutoLogOutput(key = "Manipulator/Intaking Algae")
  public boolean isIntakingAlgae() {
    return Math.abs(rollerInputs.velocityRadiansPerSecond) >= 100.0;
  }

  public Command sysIdRoutine(V2_RedundancySuperstructure superstructure) {
    return Commands.sequence(
        superstructure.runGoal(V2_RedundancySuperstructureStates.OVERRIDE),
        Commands.runOnce(() -> isClosedLoop = false),
        arm.sysIdRoutine());
  }

  public void setAlgaeArmGoal(ManipulatorArmState goal) {
    isClosedLoop = true;
    armGoal = goal;
  }

  @AutoLogOutput(key = "Manipulator/Arm At Goal")
  public boolean algaeArmAtGoal() {
    // #student red-manipulator-at-goal Is the arm within tolerance of its goal? (Read the lesson: the team's version has a bug.)
    return arm.getArmPosition().getRadians() - armGoal.getAngle().getRadians()
        <= V2_RedundancyManipulatorConstants.CONSTRAINTS.goalTolerance().get().in(Radians);
    // #else
    // return true;
    // #endstudent
  }

  public Command waitUntilAlgaeArmAtGoal() {
    return Commands.sequence(Commands.waitSeconds(0.02), Commands.waitUntil(this::algaeArmAtGoal));
  }

  public Command homingSequence() {
    // #student red-manipulator-homing Find zero: claim the top, drive down until the motor stalls, then that is the bottom.
    return Commands.sequence(
        Commands.runOnce(
            () -> {
              isClosedLoop = false;
              // Claim the top of travel so the soft limit doesn't stop the arm driving down.
              arm.setPosition(V2_RedundancyManipulatorConstants.ARM_CONSTANTS.armParameters.maxAngle());
            }),
        Commands.runEnd(() -> arm.setVoltageGoal(Volts.of(-6)), () -> arm.setVoltageGoal(Volts.of(0)))
            .until(() -> Math.abs(arm.inputs.torqueCurrentAmps[0]) > 40),
        Commands.runOnce(() -> arm.setPosition(V2_RedundancyManipulatorConstants.ARM_CONSTANTS.armParameters.minAngle())));
    // #else
    // return Commands.none();
    // #endstudent
  }

  private double holdVoltage() {
    // #student red-manipulator-hold How hard to squeeze the algae: a curve fitted to the roller current, clamped.
    double y;
    double x = Math.abs(rollerInputs.torqueCurrentAmps);
    if (x <= 20) {
      y = -0.0003 * Math.pow(x, 3) + 0.0124286 * Math.pow(x, 2) - 0.241071 * x + 4.00643;
    } else {
      y = 0.0005 * Math.pow(x, 2) - 0.1015 * x + 3.7425;
    }
    return Math.clamp(1.25 * y, 0.10, ManipulatorRollerState.ALGAE_INTAKE.getVoltage() / 1.5);
    // #else
    // return 0.0;
    // #endstudent
  }
}
