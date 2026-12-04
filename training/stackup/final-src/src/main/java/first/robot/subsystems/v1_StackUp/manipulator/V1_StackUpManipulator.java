package first.robot.subsystems.v1_StackUp.manipulator;

import org.littletonrobotics.junction.AutoLogOutput;
import org.littletonrobotics.junction.Logger;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.command2.SubsystemBase;
import org.wpilib.system.Timer;

/** The subsystem for the manipulator on the V1 StackUp robot. */
public class V1_StackUpManipulator extends SubsystemBase {
  private final V1_StackUpManipulatorIO io;
  private final V1_StackUpManipulatorIOInputsAutoLogged inputs;

  private final Timer currentTimer;
  private double previousPositionRadians;
  private double desiredRadians;

  private boolean assAtSetpoint;

  /**
   * Creates a new V1_StackUpManipulator.
   *
   * @param io The hardware interface for the manipulator.
   */
  public V1_StackUpManipulator(V1_StackUpManipulatorIO io) {
    this.io = io;
    inputs = new V1_StackUpManipulatorIOInputsAutoLogged();

    currentTimer = new Timer();
    previousPositionRadians = inputs.positionRadians;
    desiredRadians = 0.0;
  }

  @Override
  public void periodic() {
    io.updateInputs(inputs);
    Logger.processInputs("Manipulator", inputs);
    Logger.recordOutput("Manipulator/ASS At Setpoint", assAtSetpoint);
    Logger.recordOutput("Manipulator/ASS Setpoint", previousPositionRadians - desiredRadians);
  }

  /**
   * Checks if the manipulator is holding a coral.
   *
   * @return True if the manipulator is holding a coral, false otherwise.
   */
  @AutoLogOutput(key = "Manipulator/Has Coral")
  public boolean hasCoral() {
    // #student stack-manipulator-has-coral No sensor: coral in the roller makes the motor draw extra current.
    return Math.abs(inputs.torqueCurrentAmps)
        > V1_StackUpManipulatorConstants.MANIPULATOR_CURRENT_THRESHOLD;
    // #else
    // return false;
    // #endstudent
  }

  /**
   * Creates a command to run the manipulator at a specified voltage.
   *
   * @param volts The voltage to run the manipulator at.
   * @return A command to run the manipulator.
   */
  public Command runManipulator(double volts) {
    return this.runEnd(() -> io.setVoltage(volts), () -> io.setVoltage(0));
  }

  /**
   * Creates a command to intake a coral.
   *
   * @return A command to intake a coral.
   */
  public Command intakeCoral() {
    // #student stack-manipulator-intake Run the intake voltage until coral is in (ignore the first 0.25 s, when the motor current spikes anyway).
    return Commands.sequence(
        Commands.runOnce(() -> currentTimer.restart()),
        runManipulator(V1_StackUpManipulatorConstants.VOLTAGES.INTAKE_VOLTS().get())
            .until(() -> hasCoral() && currentTimer.hasElapsed(0.25)));
    // #else
    // return Commands.none();
    // #endstudent
  }

  /**
   * Creates a command to score a coral in L4.
   *
   * @return A command to score a coral in L4.
   */
  public Command scoreL4Coral() {
    return runManipulator(V1_StackUpManipulatorConstants.VOLTAGES.L4_VOLTS().get());
  }

  /**
   * Creates a command to score a coral.
   *
   * @return A command to score a coral.
   */
  public Command scoreCoral() {
    return runManipulator(V1_StackUpManipulatorConstants.VOLTAGES.SCORE_VOLTS().get());
  }

  /**
   * Creates a command to score a coral in L1.
   *
   * @return A command to score a coral in L1.
   */
  public Command scoreL1Coral() {
    return runManipulator(V1_StackUpManipulatorConstants.VOLTAGES.L1_VOLTS().get());
  }

  /**
   * Creates a command to remove algae.
   *
   * @return A command to remove algae.
   */
  public Command removeAlgae() {
    return runManipulator(V1_StackUpManipulatorConstants.VOLTAGES.REMOVE_ALGAE().get());
  }

  /**
   * Creates a command to half score a coral.
   *
   * @return A command to half score a coral.
   */
  public Command halfScoreCoral() {
    return runManipulator(V1_StackUpManipulatorConstants.VOLTAGES.HALF_VOLTS().get());
  }

  /**
   * Creates a command to un-half score a coral.
   *
   * @return A command to un-half score a coral.
   */
  public Command unHalfScoreCoral() {
    return runManipulator(-V1_StackUpManipulatorConstants.VOLTAGES.HALF_VOLTS().get());
  }

  /**
   * Checks if the manipulator has rotated out by a certain amount.
   *
   * @param radians The amount of rotation to check for, in radians.
   * @return True if the manipulator has rotated out by the specified amount, false otherwise.
   */
  public boolean getManipulatorRotationsOut(double radians) {
    return Math.abs(inputs.positionRadians) >= Math.abs(this.previousPositionRadians) + radians;
  }

  /**
   * Checks if the manipulator has rotated in by a certain amount.
   *
   * @param radians The amount of rotation to check for, in radians.
   * @return True if the manipulator has rotated in by the specified amount, false otherwise.
   */
  public boolean getManipulatorRotationsIn(double radians) {
    // #student stack-manipulator-rotations Has the roller turned backward this far since the toggle started?
    return inputs.positionRadians <= this.previousPositionRadians - radians;
    // #else
    // return true;
    // #endstudent
  }

  /**
   * Creates a command to toggle the algae arm.
   *
   * @return A command to toggle the algae arm.
   */
  public Command toggleAlgaeArm() {
    // #student stack-manipulator-algae-arm The algae arm rides on the roller: run it backward a fixed number of radians to flip the arm.
    return Commands.sequence(
        Commands.waitSeconds(0.05),
        Commands.runOnce(
            () -> {
              assAtSetpoint = false;
              desiredRadians =
                  V1_StackUpManipulatorConstants.MANIPULATOR_TOGGLE_ARM_ROTATION_RADIANS;
            }),
        Commands.runOnce(() -> this.previousPositionRadians = inputs.positionRadians),
        runManipulator(-2)
            .until(
                () ->
                    getManipulatorRotationsIn(
                        V1_StackUpManipulatorConstants.MANIPULATOR_TOGGLE_ARM_ROTATION_RADIANS)),
        Commands.runOnce(() -> assAtSetpoint = true));
    // #else
    // return Commands.none();
    // #endstudent
  }
}
