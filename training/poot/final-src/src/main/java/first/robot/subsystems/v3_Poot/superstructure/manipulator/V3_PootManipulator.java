package first.robot.subsystems.v3_Poot.superstructure.manipulator;

import static org.wpilib.units.Units.*;

import edu.wpi.team190.gompeilib.core.utility.phoenix.GainSlot;
import edu.wpi.team190.gompeilib.subsystems.arm.Arm;
import edu.wpi.team190.gompeilib.subsystems.arm.ArmIO;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRoller;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIO;
import first.robot.subsystems.shared.elevator.Elevator;

import first.robot.FieldConstants.Reef.ReefState;
import first.robot.RobotState;
import first.robot.RobotState.ScoreSide;

import first.robot.subsystems.v3_Poot.superstructure.V3_PootSuperstructure;
import first.robot.subsystems.v3_Poot.superstructure.V3_PootSuperstructureStates;
import first.robot.subsystems.v3_Poot.superstructure.manipulator.V3_PootManipulatorConstants.ManipulatorArmState;
import first.robot.subsystems.v3_Poot.superstructure.manipulator.V3_PootManipulatorConstants.ManipulatorRollerState;
import java.util.Set;
import lombok.Getter;
import org.littletonrobotics.junction.AutoLogOutput;
import org.littletonrobotics.junction.Logger;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.command2.Subsystem;
import org.wpilib.command2.sysid.SysIdRoutine;
import org.wpilib.command2.sysid.SysIdRoutine.Direction;
import org.wpilib.math.geometry.Rotation2d;

/**
 * Poot's manipulator: a continuous {@link Arm}, a {@link GenericRoller} and a CANrange. Driven by
 * the superstructure, which calls {@link #periodic()}.
 */
public class V3_PootManipulator implements Subsystem {
  private final Arm arm;
  private final GenericRoller roller;
  private final V3_PootManipulatorSensorIO sensorIO;
  private final V3_PootManipulatorSensorIOInputsAutoLogged sensorInputs;

  @AutoLogOutput(key = "Manipulator/Arm Goal")
  @Getter
  private Rotation2d armGoal;

  @AutoLogOutput(key = "Manipulator/Roller Goal")
  @Getter
  private ManipulatorRollerState rollerGoal;

  private boolean isClosedLoop;

  Set<ManipulatorArmState> algaeStates;

  public V3_PootManipulator(
      ArmIO armIO, GenericRollerIO rollerIO, V3_PootManipulatorSensorIO sensorIO) {
    arm = new Arm(armIO, this, 0, V3_PootManipulatorConstants.ARM_CONSTANTS);
    roller = new GenericRoller(rollerIO, this, V3_PootManipulatorConstants.ROLLER_CONSTANTS, "");
    this.sensorIO = sensorIO;
    sensorInputs = new V3_PootManipulatorSensorIOInputsAutoLogged();

    isClosedLoop = true;
    armGoal = ManipulatorArmState.VERTICAL_UP.getAngle(RobotState.getScoreSide());
    rollerGoal = ManipulatorRollerState.STOP;

    algaeStates =
        Set.of(
            ManipulatorArmState.ALGAE_INTAKE_FLOOR,
            ManipulatorArmState.REEF_INTAKE,
            ManipulatorArmState.ALGAE_SCORE,
            ManipulatorArmState.PRE_SCORE);
  }

  @Override
  public String getName() {
    return "Manipulator";
  }

  @Override
  public void periodic() {
    sensorIO.updateInputs(sensorInputs);
    Logger.processInputs("Manipulator/Sensor", sensorInputs);

    if (isClosedLoop) {
      arm.setPositionGoal(armGoal);
    }

    // #student poot-manipulator-hold Hold game pieces: algae gets a strong hold voltage, coral a gentle one; otherwise run the goal.
    if (rollerGoal.equals(ManipulatorRollerState.SCORE_ALGAE)) {
      roller.setVoltageGoal(Volts.of(ManipulatorRollerState.SCORE_ALGAE.getVoltage()));
    } else if (hasAlgae()
        && Set.of(
                ManipulatorRollerState.CORAL_INTAKE,
                ManipulatorRollerState.STOP,
                ManipulatorRollerState.ALGAE_INTAKE)
            .contains(rollerGoal)
        && !rollerGoal.equals(ManipulatorRollerState.SCORE_ALGAE)) {
      RobotState.setHasAlgae(true);
      roller.setVoltageGoal(Volts.of(holdVoltage()));
    } else if (hasCoral()) {
      roller.setVoltageGoal(Volts.of(holdVoltage()));
    } else {
      roller.setVoltageGoal(Volts.of(rollerGoal.getVoltage()));
    }
    // #else
    // roller.setVoltageGoal(Volts.of(rollerGoal.getVoltage()));
    // #endstudent

    arm.periodic();
    roller.periodic();

    Logger.recordOutput("Manipulator/Arm In Tolerance", armInTolerance(Rotation2d.fromDegrees(15)));
  }

  /**
   * Checks if the manipulator is currently detecting coral. This is done by checking if the CAN
   * range sensor is detecting a distance less than the coral detection threshold and greater than
   * 0.
   *
   * @return True if the manipulator is detecting coral, false otherwise.
   */
  @AutoLogOutput(key = "Manipulator/Has Coral")
  public boolean hasCoral() {
    return sensorInputs.canRangeGot;
  }

  /**
   * Checks if the manipulator is currently detecting algae. This is done by checking if the CAN
   * range sensor is detecting a distance less than the algae detection threshold and greater than
   * 0.
   *
   * @return True if the manipulator is detecting algae, false otherwise.
   */
  @AutoLogOutput(key = "Manipulator/Has Algae")
  public boolean hasAlgae() {
    boolean hasAlgae = rollerGoal.equals(ManipulatorRollerState.ALGAE_INTAKE) && sensorInputs.canRangeGot;
    return hasAlgae;
  }

  /**
   * Creates a command to run the manipulator arm at a specified voltage.
   *
   * @param volts The voltage to set the arm to.
   * @return A command to run the arm.
   */
  public Command runArm(double volts) {
    return Commands.runEnd(
        () -> {
          isClosedLoop = false;
          arm.setVoltageGoal(Volts.of(volts));
        },
        () -> arm.setVoltageGoal(Volts.of(0)));
  }

  /**
   * Sets the goal for the manipulator arm to reach.
   *
   * @param goal The goal state to set the arm to.
   */
  public void setArmGoal(ManipulatorArmState goal) {
    // #student poot-manipulator-side Algae states point the same way every time; coral states mirror to the side the robot scores on.
    isClosedLoop = true;
    if (!algaeStates.contains(goal)) {
      armGoal = goal.getAngle(RobotState.getScoreSide());
    } else {
      armGoal = goal.getAngle(ScoreSide.CENTER);
    }
    // #else
    // isClosedLoop = true;
    // armGoal = goal.getAngle(ScoreSide.CENTER);
    // #endstudent
  }

  public void setArmGoal(Rotation2d goal) {
    isClosedLoop = true;
    armGoal = goal;
  }

  /**
   * Checks if the arm is at the goal position.
   *
   * <p>This function checks if the arm is within the goal tolerance of the currently set arm goal
   * position. If the arm is within the tolerance, it returns true. Otherwise, it returns false.
   *
   * @return If the arm is at the goal position.
   */
  @AutoLogOutput(key = "Manipulator/Arm At Goal")
  public boolean armAtGoal() {
    return armAtGoal(armGoal);
  }

  public boolean armAtGoal(Rotation2d state) {
    // #student poot-manipulator-at-goal Is the arm within tolerance of this angle? (Careful: angles wrap.)
    return Math.abs(arm.getArmPosition().minus(state).getRadians())
        <= V3_PootManipulatorConstants.CONSTRAINTS.goalTolerance().get().in(Radians);
    // #else
    // return true;
    // #endstudent
  }

  public boolean armInTolerance(Rotation2d tolerance) {
    return Math.abs(arm.getArmPosition().minus(armGoal).getRadians()) <= tolerance.getRadians();
  }

  /**
   * Waits until the arm is at the goal position.
   *
   * <p>This command waits for 0.02 seconds and then checks if the arm is at the goal position. If
   * the arm is not at the goal position, it waits for 0.02 seconds and checks again. This process
   * repeats until the arm is at the goal position.
   *
   * @return A command that waits until the arm is at the goal position.
   */
  public Command waitUntilArmAtGoal() {
    return Commands.sequence(Commands.waitSeconds(0.02), Commands.waitUntil(this::armAtGoal));
  }

  /**
   * Returns a voltage to hold the roller at the current position. The voltage is calculated based
   * on the current torque current of the roller. The calculation is done using a piecewise
   * polynomial function. The function first checks if the current torque current is less than or
   * equal to 20. If it is, it uses one set of coefficients to calculate the voltage. Otherwise, it
   * uses another set of coefficients.
   */
  private double holdVoltage() {
    return RobotState.isHasAlgae() ? -12.0 : -1;
  }

  /**
   * Sets the current slot of the manipulator arm based on the current state of the subsystem. If
   * the subsystem has algae, it sets the slot to 2. If the subsystem has coral, it sets the slot to
   * 1. Otherwise, it sets the slot to 0.
   */
  public void setSlot() {
    // #student poot-manipulator-slots Pick the gain slot for what the arm is holding: algae, coral, or nothing.
    if (RobotState.isHasAlgae()) {
      arm.setGainSlot(GainSlot.TWO);
    } else if (hasCoral()) {
      arm.setGainSlot(GainSlot.ONE);
    } else {
      arm.setGainSlot(GainSlot.ZERO);
    }
    // #else
    // #endstudent
  }

  /**
   * Creates a command to run the SysId routine for the manipulator arm, generating the constants
   * and gains for a PID.
   *
   * @param superstructure The V3 Epsiolon Superstructure.
   * @return A command to run the SysId routine for the manipulator arm.
   */
  public Command sysIdRoutine(V3_PootSuperstructure superstructure, Elevator elevator) {
    SysIdRoutine algaeCharacterizationRoutine =
        new SysIdRoutine(
            new SysIdRoutine.Config(
                Volts.of(0.5).per(Second),
                Volts.of(8),
                Seconds.of(10),
                (state) -> Logger.recordOutput("Manipulator/SysID State", state.toString())),
            new SysIdRoutine.Mechanism(
                (volts) -> arm.setVoltageGoal(volts), null, superstructure));
    return Commands.sequence(
        superstructure.runGoal(V3_PootSuperstructureStates.OVERRIDE),
        Commands.runOnce(() -> elevator.setPosition(() -> ReefState.L4)),
        Commands.runOnce(() -> isClosedLoop = false),
        algaeCharacterizationRoutine.quasistatic(Direction.FORWARD),
        Commands.waitSeconds(.25),
        algaeCharacterizationRoutine.quasistatic(Direction.REVERSE),
        Commands.waitSeconds(.25),
        algaeCharacterizationRoutine.dynamic(Direction.FORWARD),
        Commands.waitSeconds(.25),
        algaeCharacterizationRoutine.dynamic(Direction.REVERSE));
  }

  /**
   * Sets the roller goal state of the manipulator. If the subsystem has algae or coral and the goal
   * is one of the intake states, it sets the roller voltage to the hold voltage. Otherwise, it sets
   * the roller voltage to the goal voltage.
   *
   * @param rollerGoal The desired state of the roller.
   */
  public void setRollerGoal(V3_PootManipulatorConstants.ManipulatorRollerState rollerGoal) {
    this.rollerGoal = rollerGoal;
    if ((hasAlgae() || hasCoral())
        && Set.of(
                V3_PootManipulatorConstants.ManipulatorRollerState.ALGAE_INTAKE,
                V3_PootManipulatorConstants.ManipulatorRollerState.CORAL_INTAKE,
                V3_PootManipulatorConstants.ManipulatorRollerState.STOP)
            .contains(rollerGoal)) {

      roller.setVoltageGoal(Volts.of(holdVoltage()));
    } else {
      roller.setVoltageGoal(Volts.of(rollerGoal.getVoltage()));
    }
  }

  /**
   * Gets the current angle of the manipulator arm.
   *
   * @return The current angle of the manipulator arm, in radians.
   */
  public Rotation2d getArmAngle() {
    return arm.getArmPosition();
  }

  public double getArmVelocity() {
    return arm.inputs.velocity.in(RadiansPerSecond);
  }
}
