package first.robot.subsystems.shared.elevator;

import static org.wpilib.units.Units.*;

import edu.wpi.team190.gompeilib.core.utility.phoenix.GainSlot;
import edu.wpi.team190.gompeilib.subsystems.extension.Extension;
import edu.wpi.team190.gompeilib.subsystems.extension.ExtensionIO;
import first.robot.Constants;
import first.robot.Constants.Mode;
import first.robot.FieldConstants.Reef.ReefState;
import first.robot.RobotState;
import first.robot.subsystems.shared.elevator.ElevatorConstants.ElevatorPositions;
import java.util.function.BooleanSupplier;
import java.util.function.Supplier;
import org.littletonrobotics.junction.AutoLogOutput;
import org.littletonrobotics.junction.Logger;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.command2.Subsystem;
import org.wpilib.command2.SubsystemBase;

/**
 * Poot's elevator. The motors, profile and PID live in a GompeiLib {@link Extension}; this class
 * adds what Poot needs on top: named heights, the reef-height lookup, and the stow gain slot.
 *
 * <p>StackUp drives it with commands: {@link ElevatorCSB} is the registered subsystem the scheduler
 * runs, and its periodic calls this one. (Elevator itself is a {@link Subsystem} only so the
 * Extension has a name to log under.)
 */
public class Elevator implements Subsystem {
  private final Extension extension;

  private double positionGoalMeters;
  private ElevatorPositions lastKnownPositionEnum; // the last named height, or null if custom
  private boolean isClosedLoop = true; // false while something drives the motors by voltage

  public Elevator(ExtensionIO io) {
    extension = new Extension(ElevatorConstants.ELEVATOR_CONSTANTS, this, 0, io);
    setPositionFromEnum(ElevatorPositions.STOW);
  }

  @Override
  public void periodic() {
    // #student reef-elevator-periodic While holding a height: pick the gain slot (stow vs moving) and send the height goal to the Extension.
    if (isClosedLoop) {
      // Settle into stow with the soft slot-1 gains, move everywhere else with slot 0.
      extension.setGainSlot(positionGoalMeters == 0.0 ? GainSlot.ONE : GainSlot.ZERO);
      extension.setPositionGoal(Meters.of(positionGoalMeters));
    }
    // #else
    // #endstudent
    extension.periodic();

    Logger.recordOutput(
        "Elevator/Position",
        lastKnownPositionEnum != null ? lastKnownPositionEnum.name() : "CUSTOM");
  }

  private void setPositionFromEnum(ElevatorPositions newPosition) {
    isClosedLoop = true;
    lastKnownPositionEnum = newPosition;
    positionGoalMeters = newPosition.getPosition();
  }

  public ElevatorPositions getPosition() {
    return lastKnownPositionEnum;
  }

  public void setPosition(ElevatorPositions newPosition) {
    setPositionFromEnum(newPosition);
  }

  public void setPosition(double newPositionMeters) {
    isClosedLoop = true;
    positionGoalMeters = newPositionMeters;
    lastKnownPositionEnum = null; // a raw height has no name
  }

  public void setPosition(Supplier<ReefState> newPosition) {
    // #student reef-elevator-reef-height Look up the elevator height for a reef selection and go there.
    setPositionFromEnum(ElevatorConstants.REEF_STATE_ELEVATOR_POSITION_MAP.get(newPosition.get()));
    // #else
    // #endstudent
  }

  /** Goes to the height the operator has selected. */
  public void setPosition() {
    setPosition(() -> RobotState.getOIData().currentReefHeight());
  }

  /** Drives the motors at a voltage instead of to a height, until a height is set again. */
  public void setVoltage(double volts) {
    isClosedLoop = false;
    extension.setVoltageGoal(Volts.of(volts));
  }

  public double getPositionMeters() {
    return extension.getExtensionPosition().in(Meters);
  }

  public double getVelocityMetersPerSecond() {
    return extension.getVelocity().in(MetersPerSecond);
  }

  public boolean inTolerance(double toleranceMeters) {
    // #student reef-elevator-at-goal Is the elevator within this many meters of its goal?
    return Math.abs(positionGoalMeters - getPositionMeters()) <= toleranceMeters;
    // #else
    // return true;
    // #endstudent
  }

  @AutoLogOutput(key = "Elevator/At Goal")
  public boolean atGoal() {
    return inTolerance(ElevatorConstants.CONSTRAINTS.goalTolerance().get().in(Meters));
  }

  public boolean atGoal(ReefState position) {
    return Math.abs(
            ElevatorConstants.REEF_STATE_ELEVATOR_POSITION_MAP.get(position).getPosition()
                - getPositionMeters())
        <= ElevatorConstants.CONSTRAINTS.goalTolerance().get().in(Meters);
  }

  public Command waitUntilAtGoal() {
    return Commands.waitSeconds(0.02).andThen(Commands.waitUntil(this::atGoal));
  }

  public BooleanSupplier inFastScoringTolerance() {
    return () -> inTolerance(0.03);
  }

  @AutoLogOutput(key = "Elevator/Past Barge Threshold")
  public boolean pastBargeThreshold() {
    return Constants.getMode() == Mode.REAL
        ? getPositionMeters() >= ElevatorPositions.L4.getPosition()
        : getPositionMeters() > .95;
  }

  /** GompeiLib's characterization routine for the elevator motors (for tuning feedforward). */
  public Command sysIdRoutine() {
    return extension.runSysIdRoutine();
  }

  /** Re-zeroes the encoder at the bottom of travel. */
  public Command resetPosition() {
    return Commands.runOnce(
        () -> {
          lastKnownPositionEnum = ElevatorPositions.STOW;
          extension.setPosition(ElevatorConstants.ELEVATOR_CONSTANTS.extensionParameters.MIN_LENGTH());
        });
  }

  /** The elevator as a command-based subsystem. */
  public class ElevatorCSB extends SubsystemBase {
    @Override
    public void periodic() {
      Elevator.this.periodic();
    }

    public ElevatorPositions getPosition() {
      return Elevator.this.getPosition();
    }

    public Command setPosition(ElevatorPositions newPosition) {
      // #student stack-elevator-command A command (that requires the elevator) which sets the height goal once.
      return this.runOnce(() -> Elevator.this.setPosition(newPosition));
      // #else
      // return Commands.none();
      // #endstudent
    }

    public Command setPosition(double newPositionMeters) {
      return this.runOnce(() -> Elevator.this.setPosition(newPositionMeters));
    }

    public Command setPosition(Supplier<ReefState> newPosition) {
      return this.runOnce(() -> Elevator.this.setPosition(newPosition));
    }

    /** Goes to the height the operator has selected. */
    public Command setPosition() {
      return Commands.runOnce(() -> Elevator.this.setPosition());
    }

    public Command setVoltage(double volts) {
      // #student stack-elevator-voltage Drive by voltage while the command runs, and stop (0 V) when it ends.
      return this.runEnd(() -> Elevator.this.setVoltage(volts), () -> Elevator.this.setVoltage(0.0));
      // #else
      // return Commands.none();
      // #endstudent
    }

    public Command resetPosition() {
      return Elevator.this.resetPosition();
    }

    public Command sysIdRoutine() {
      return Extension.runSysIdRoutine(this, extension);
    }

    public double getPositionMeters() {
      return Elevator.this.getPositionMeters();
    }

    public boolean atGoal() {
      return Elevator.this.atGoal();
    }

    public Command waitUntilAtGoal() {
      return Elevator.this.waitUntilAtGoal();
    }

    public BooleanSupplier inFastScoringTolerance() {
      return Elevator.this.inFastScoringTolerance();
    }
  }

  public ElevatorCSB getCSB() {
    return new ElevatorCSB();
  }
}
