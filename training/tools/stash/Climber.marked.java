package first.robot.subsystems.shared.climber;

import static org.wpilib.units.Units.Radians;
import static org.wpilib.units.Units.Volts;

import org.wpilib.math.controller.ProfiledPIDController;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.trajectory.TrapezoidProfile;
import org.wpilib.units.measure.Angle;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.command2.SubsystemBase;
import edu.wpi.team190.gompeilib.core.utility.phoenix.GainSlot;
import edu.wpi.team190.gompeilib.subsystems.arm.Arm;
import edu.wpi.team190.gompeilib.subsystems.arm.ArmIO;
import first.robot.subsystems.shared.climber.ClimberConstants.ClimberGoal;
import java.util.function.Supplier;
import org.littletonrobotics.junction.AutoLogOutput;
import org.littletonrobotics.junction.Logger;

public class Climber extends SubsystemBase {
  private final Arm arm;
  private final Supplier<Angle> rollSupplier;

  private Rotation2d goal;

  private ClimberGoal state;
  private final ProfiledPIDController controller;

  @AutoLogOutput(key = "Climber/isClimbed")
  private boolean isClimbed; // TODO: Update this

  public Climber(ArmIO io, Supplier<Angle> rollSupplier) {
    setName("Climber");
    arm = new Arm(io, this, 1, ClimberConstants.CLIMBER_CONSTANTS);
    this.rollSupplier = rollSupplier;

    goal = Rotation2d.ZERO;

    state = ClimberGoal.DEFAULT;
    controller =
        new ProfiledPIDController(
            ClimberConstants.SLOT_2_GAINS.kP().get(),
            0,
            ClimberConstants.SLOT_2_GAINS.kD().get(),
            // ROLL_PID_CONSTANTS is all zeros and this controller is only used in commented-out
            // code. WPILib 2026 accepted zero constraints; 2027 throws, so clamp to a tiny value.
            new TrapezoidProfile.Constraints(
                Math.max(ClimberConstants.ROLL_PID_CONSTANTS.maxVelocity(), 1e-6),
                Math.max(ClimberConstants.ROLL_PID_CONSTANTS.maxAcceleration(), 1e-6)));
    arm.setPosition(Rotation2d.ZERO);
  }

  @Override
  public void periodic() {
    arm.periodic();

    Logger.recordOutput(getName() + "/Goal", goal);
    Logger.recordOutput(getName() + "/At Goal Real", atGoal());
    Logger.recordOutput(getName() + "/State", state);
  }

  public Rotation2d getArmPosition() {
    return arm.inputs.position;
  }

  /**
   * Sets the voltage being passed into the arm subsystem.
   *
   * @param voltage the voltage passed into the arm.
   * @return A command that sets the specified voltage.
   */
  public Command setVoltage(double voltage) {
    return Commands.runOnce(() -> arm.setVoltageGoal(Volts.of(voltage)));
  }

  /**
   * Resets position of the arm subsystem to the given position.
   *
   * @param position the position to reset the arm to.
   * @return a command that resets the arm to the given position.
   */
  public Command setPosition(Rotation2d position) {
    return Commands.runOnce(() -> arm.setPosition(position));
  }

  /**
   * Sets the goal for the arm subsystem to the given position.
   *
   * @param positionGoal the Rotation2d to set the arm to.
   * @return A command that sets the arm to the given position and waits until the arm is at the
   *     goal.
   */
  public Command setPositionGoal(Rotation2d positionGoal, GainSlot gainSlot) {
    // #student shared-climber-goal Remember the goal and pick the gain slot, then send the arm to the goal, wait until it gets there, and stop.
    //    return Commands.runOnce(() -> goal = positionGoal)
    //        .andThen(
    //            Commands.either(
    //                arm.setVoltage(12),
    //                arm.setVoltage(-12),
    //                () -> positionGoal.minus(arm.getArmPosition()).getRadians() > 0),
    //            waitUntilPosition())
    //        .andThen(stop());

    return this.runOnce(
            () -> {
              goal = positionGoal;
              arm.setGainSlot(gainSlot);
            })
        .andThen(Commands.runOnce(() -> arm.setPositionGoal(positionGoal)), arm.waitUntilAtGoal())
        .andThen(stop());
    // #else
    // return Commands.none();
    // #endstudent
  }

  /**
   * Sets the goal for the arm subsystem to the given position.
   *
   * @param climberGoal the ClimberGoal to set the arm to.
   * @return A command that sets the arm to the given position and waits until the arm is at the
   *     goal.
   */
  public Command setPositionGoal(ClimberGoal climberGoal) {
    //    return Commands.runOnce(() -> goal = climberGoal.getPosition())
    //        .andThen(arm.setVoltage(12), waitUntilPosition())
    //        .andThen(setPositionGoal(climberGoal.getPosition(), GainSlot.ONE))
    //        .andThen(stop());
    return setPositionGoal(climberGoal.getPosition(), GainSlot.ONE);
  }

  public Command waitUntilPosition() {
    return Commands.waitUntil(this::atGoal);
  }

  public boolean atGoal() {
    // #student shared-climber-at-goal Is the arm within the goal tolerance (from the constraints) of the goal?
    return Math.abs(arm.getArmPosition().getRadians() - goal.getRadians())
        < ClimberConstants.CONSTRAINTS.goalTolerance().get().in(Radians);
    // #else
    // return true;
    // #endstudent
  }

  public Command stop() {
    return setVoltage(0);
  }

  /**
   * A command that either climbs to level 3, or if the robot is already at level 2, then it will
   * climb to level 3. If the robot is already at level 1, then it will climb to level 2, and then
   * climb to level 3. If the robot is already at level 3, then it will do nothing.
   *
   * @return A command that will climb to level 3 if the robot is at level 1, or if the robot is at
   *     level 2, then it will climb to level 3. If the robot is already at level 3, then it will do
   *     nothing.
   */
  public Command climbSequenceL3() {
    // return Commands.either(
    //     Commands.sequence(
    //         Commands.runOnce(() -> state = ClimberGoal.L1_POSITION_GOAL),
    //         setVoltage(12).until(this::atGoal),
    //         Commands.runOnce(() -> state = ClimberGoal.L2_FLIP_GOAL),
    //         setVoltage(12).until(this::atGoal),
    //         Commands.runOnce(() -> state = ClimberGoal.L2_POSITION_GOAL),
    //         setVoltage(controller.calculate(rollSupplier.get().in(Radians), Math.PI))
    //             .until(() -> rollSupplier.get().isNear(Radians.of(Math.PI), Degrees.of(1.0)))),
    //     Commands.either(
    //         Commands.sequence(
    //             Commands.runOnce(() -> state = ClimberGoal.L2_FLIP_GOAL),
    //             setVoltage(12).until(this::atGoal),
    //             Commands.runOnce(() -> state = ClimberGoal.L2_POSITION_GOAL),
    //             setVoltage(controller.calculate(rollSupplier.get().in(Radians), Math.PI))
    //                 .until(() -> rollSupplier.get().isNear(Radians.of(Math.PI),
    // Degrees.of(1.0)))),
    //         Commands.sequence(
    //             Commands.runOnce(() -> state = ClimberGoal.L2_POSITION_GOAL),
    //             setVoltage(controller.calculate(rollSupplier.get().in(Radians), Math.PI))
    //                 .until(() -> rollSupplier.get().isNear(Radians.of(Math.PI),
    // Degrees.of(1.0)))),
    //         () -> state.equals(ClimberGoal.L2_FLIP_GOAL)),
    //     () -> state.equals(ClimberGoal.L1_POSITION_GOAL));

    return setPositionGoal(
        ClimberGoal
            .L2_FLIP_GOAL); // .onlyWhile(()->arm.getArmPosition().getRadians()<goal.getRadians()).andThen(stop());
  }

  /**
   * A command that sets the arm to the auto position for level 1, and then waits until the arm is
   * at the goal.
   *
   * @return A command that sets the arm to the auto position for level 1, and then waits until the
   *     arm is at the goal.
   */
  public Command climbAutoSequence() {
    return Commands.sequence(
        Commands.runOnce(() -> state = ClimberGoal.L1_AUTO_POSITION_GOAL), waitUntilPosition());
  }

  public Command runZeroSequence() { // add actual zeroing later
    return Commands.sequence(
        setPosition(Rotation2d.ZERO), setPositionGoal(Rotation2d.ZERO, GainSlot.ZERO));
  }

  public Command resetClimberZero() {
    return Commands.sequence(setPosition(Rotation2d.ZERO));
  }

  public Command clockwiseSlow() {
    return setVoltage(-ClimberConstants.SLOW_VOLTAGE);
  }

  public Command counterClockwiseSlow() {
    return setVoltage(ClimberConstants.SLOW_VOLTAGE);
  }

  public Command setPositionDefault() {
    // #student shared-climber-presets Go to the DEFAULT climber goal using gain slot ZERO.
    return setPositionGoal(ClimberConstants.ClimberGoal.DEFAULT.getPosition(), GainSlot.ZERO);
    // #else
    // return Commands.none();
    // #endstudent
  }

  public Command setPositionL1() {
    // #student shared-climber-presets Go to the L1 climber goal using gain slot ZERO.
    return setPositionGoal(
        ClimberConstants.ClimberGoal.L1_POSITION_GOAL.getPosition(), GainSlot.ZERO);
    // #else
    // return Commands.none();
    // #endstudent
  }

  public Command runSysId() {
    return arm.sysIdRoutine();
  }
}
