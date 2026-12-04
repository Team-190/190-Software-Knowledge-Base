package first.robot.subsystems.v2_Redundancy.superstructure.intake;

import static org.wpilib.units.Units.*;

import edu.wpi.team190.gompeilib.subsystems.extension.Extension;
import edu.wpi.team190.gompeilib.subsystems.extension.ExtensionIO;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRoller;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIO;
import first.robot.subsystems.v2_Redundancy.superstructure.V2_RedundancySuperstructure;
import first.robot.subsystems.v2_Redundancy.superstructure.V2_RedundancySuperstructureStates;
import first.robot.subsystems.v2_Redundancy.superstructure.intake.V2_RedundancyIntakeConstants.IntakeExtensionState;
import first.robot.subsystems.v2_Redundancy.superstructure.intake.V2_RedundancyIntakeConstants.IntakeRollerState;
import lombok.Getter;
import org.littletonrobotics.junction.AutoLogOutput;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.command2.Subsystem;

/**
 * Redundancy's floor intake: an {@link Extension} slide and a {@link GenericRoller}. Driven by the
 * superstructure, which calls {@link #periodic()}.
 */
public class V2_RedundancyIntake implements Subsystem {
  private final Extension extension;
  private final GenericRoller roller;

  @Getter
  @AutoLogOutput(key = "Intake/Extension Goal")
  private IntakeExtensionState extensionGoal;

  @Getter
  @AutoLogOutput(key = "Intake/Roller Goal")
  private IntakeRollerState intakeRollerGoal;

  private boolean isClosedLoop;

  public V2_RedundancyIntake(ExtensionIO extensionIO, GenericRollerIO rollerIO) {
    extension = new Extension(V2_RedundancyIntakeConstants.EXTENSION_CONSTANTS, this, 0, extensionIO);
    roller = new GenericRoller(rollerIO, this, V2_RedundancyIntakeConstants.ROLLER_CONSTANTS, "");
    extensionGoal = IntakeExtensionState.STOW;
    intakeRollerGoal = IntakeRollerState.STOP;
    isClosedLoop = true;
  }

  @Override
  public String getName() {
    return "Intake";
  }

  @Override
  public void periodic() {
    // #student red-intake-periodic Send the slide its goal (when holding a position) and the roller its voltage, then run both components.
    if (isClosedLoop) {
      extension.setPositionGoal(Meters.of(extensionGoal.getDistance()));
    }
    roller.setVoltageGoal(Volts.of(intakeRollerGoal.getVoltage()));
    extension.periodic();
    roller.periodic();
    // #else
    // extension.periodic();
    // roller.periodic();
    // #endstudent
  }

  public double getExtension() {
    return extension.getExtensionPosition().in(Meters);
  }

  public void setExtensionGoal(IntakeExtensionState goal) {
    isClosedLoop = true;
    extensionGoal = goal;
  }

  public void setRollerGoal(IntakeRollerState state) {
    intakeRollerGoal = state;
  }

  /** A coral jammed against the rollers pushes back on the slide motor. */
  public boolean hasCoral() {
    // #student red-intake-has-coral No sensor: a coral jammed against the rollers makes the slide motor push hard.
    return Math.abs(extension.getTorqueCurrent().in(Amps)) >= 30.0;
    // #else
    // return false;
    // #endstudent
  }

  @AutoLogOutput(key = "Intake/At Goal")
  public boolean atGoal() {
    return extension.atPositionGoal();
  }

  public Command waitUntilExtensionAtGoal() {
    return Commands.sequence(Commands.waitSeconds(0.02), Commands.waitUntil(this::atGoal));
  }

  /** Pull the slide in until it stalls against the hard stop, then call that zero. */
  public Command homingSequence() {
    // #student red-intake-homing Find zero: drive the slide in until it stalls, then call that position zero.
    return Commands.sequence(
        Commands.runOnce(() -> isClosedLoop = false),
        Commands.run(() -> extension.setVoltageGoal(Volts.of(-6)))
            .until(() -> Math.abs(extension.getTorqueCurrent().in(Amps)) > 45),
        Commands.runOnce(
            () -> {
              extension.setVoltageGoal(Volts.zero());
              extension.setPosition(Meters.zero());
            }));
    // #else
    // return Commands.none();
    // #endstudent
  }

  public Command sysIdRoutine(V2_RedundancySuperstructure superstructure) {
    return Commands.sequence(
        superstructure.runGoal(V2_RedundancySuperstructureStates.OVERRIDE),
        Commands.runOnce(() -> isClosedLoop = false),
        extension.runSysIdRoutine());
  }
}
