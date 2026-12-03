package first.robot.subsystems.shared.intake;

import static org.wpilib.units.Units.*;

import org.wpilib.math.geometry.Pose3d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Rotation3d;
import org.wpilib.math.geometry.Transform3d;
import org.wpilib.units.VoltageUnit;
import org.wpilib.util.function.BooleanConsumer;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.command2.SubsystemBase;
import edu.wpi.team190.gompeilib.core.GompeiLib;
import edu.wpi.team190.gompeilib.core.logging.Trace;
import edu.wpi.team190.gompeilib.core.utility.Setpoint;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRoller;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIO;
import first.robot.subsystems.shared.fourbarlinkage.FourBarLinkage;
import first.robot.subsystems.shared.fourbarlinkage.FourBarLinkageIO;
import first.robot.subsystems.shared.intake.IntakeConstants.IntakeState;
import java.util.function.BooleanSupplier;
import lombok.Getter;
import org.littletonrobotics.junction.Logger;

public class Intake extends SubsystemBase {
  private final GenericRoller roller;
  @Getter private final FourBarLinkage linkage;

  @Getter private IntakeState intakeState;
  private boolean overrideRoller;

  private final Setpoint<VoltageUnit> overrideVoltageSetpoint;
  private final Setpoint<VoltageUnit> normalVoltageSetpoint;

  private final BooleanSupplier fastIntakeRollers;

  private final IntakeStateSetter intakeStateSetter;

  public record IntakeStateSetter(
      BooleanConsumer stowed,
      BooleanConsumer collecting,
      BooleanConsumer spitting,
      BooleanConsumer slowCollecting) {
    public IntakeStateSetter() {
      this(b -> {}, b -> {}, b -> {}, b -> {});
    }
  }

  @Getter private boolean intakeAtStow;

  public Intake(
      GenericRollerIO rollerIO,
      FourBarLinkageIO linkageIO,
      BooleanSupplier fastIntakeRollers,
      IntakeStateSetter intakeStateSetter) {
    setName("Intake");

    intakeState = IntakeState.STOW;

    overrideVoltageSetpoint =
        new Setpoint<>(
            Volts.of(0),
            IntakeConstants.INTAKE_ROLLER_CONSTANTS.voltageOffsetStep,
            Volts.of(-12),
            Volts.of(12));
    normalVoltageSetpoint =
        new Setpoint<>(
            Volts.of(0),
            IntakeConstants.INTAKE_ROLLER_CONSTANTS.voltageOffsetStep,
            Volts.of(-12),
            Volts.of(12));
    roller =
        new GenericRoller(
            rollerIO, this, IntakeConstants.INTAKE_ROLLER_CONSTANTS, "", normalVoltageSetpoint);
    linkage =
        new FourBarLinkage(
            linkageIO,
            IntakeConstants.LINKAGE_CONSTANTS,
            this,
            "",
            IntakeConstants.INTAKE_STATES.get(IntakeState.STOW));

    intakeState = IntakeState.STOW;

    this.fastIntakeRollers = fastIntakeRollers;

    this.intakeStateSetter = intakeStateSetter;

    // setDefaultCommand(defaultCommand());
  }

  // #region periodic
  @Trace
  @Override
  public void periodic() {
    roller.periodic();
    linkage.periodic();

    if (overrideRoller) roller.setVoltageGoal(normalVoltageSetpoint);
    else {
      // #student shared-intake-roller-states Pick the roller voltage for each intake state: STOW (spit while moving, then stop), INTAKE (fast or slow), AGITATE.
      switch (intakeState) {
        case STOW:
          roller.setVoltageGoal(normalVoltageSetpoint);
          if (!linkage.atPositionGoal())
            roller.setVoltageGoal(Volts.of(IntakeConstants.EXTAKE_VOLTAGE));
          else roller.setVoltageGoal(Volts.of(0.0));
          break;
        case INTAKE:
          if (fastIntakeRollers.getAsBoolean()) {
            roller.setVoltageGoal(normalVoltageSetpoint);
            roller.setVoltageGoal(Volts.of(IntakeConstants.INTAKE_VOLTAGE));
          } else {
            roller.setVoltageGoal(overrideVoltageSetpoint);
            roller.setVoltageGoal(Volts.of(5));
          }
          break;
        case AGITATE:
          roller.setVoltageGoal(normalVoltageSetpoint);
          roller.setVoltageGoal(Volts.of(3.0));
          break;
        default:
          break;
      }
      // #else
      // #endstudent
    }

    Logger.recordOutput("Intake/Intake State", intakeState);

    if (intakeState.equals(IntakeState.INTAKE)) {
      intakeStateSetter
          .collecting()
          .accept(
              roller.getVoltageGoal().getSetpoint().baseUnitMagnitude()
                  == IntakeConstants.INTAKE_VOLTAGE);
      intakeStateSetter
          .slowCollecting()
          .accept(roller.getVoltageGoal().getSetpoint().baseUnitMagnitude() == 8.0);
      intakeStateSetter.stowed().accept(false);
    } else {
      intakeStateSetter.stowed().accept(true);
      intakeStateSetter.collecting().accept(false);
    }
    intakeStateSetter
        .spitting()
        .accept(
            roller.getVoltageGoal().getSetpoint().baseUnitMagnitude()
                == IntakeConstants.EXTAKE_VOLTAGE);

    intakeAtStow =
        intakeState.equals(IntakeState.STOW)
            || linkage.getPosition().in(Radians)
                <= IntakeConstants.INTAKE_STATES
                    .get(IntakeState.STOW)
                    .getSetpoint()
                    .plus(Degrees.of(30))
                    .in(Radians);

    Logger.recordOutput(
        "Elastic/Intake/Linkage/Offset Degrees",
        String.format("%.1f", linkage.getPositionGoal().getOffset().in(Degrees)));
    Logger.recordOutput(
        "Elastic/Intake/Linkage/Angle Degrees",
        String.format("%.1f", linkage.getPositionGoal().getSetpoint().in(Degrees)));
    Logger.recordOutput(
        "Elastic/Intake/Roller/Voltage Offset", roller.getVoltageGoal().getOffset().in(Volts));
    Logger.recordOutput(
        "Elastic/Intake/Roller/Voltage Magnitude",
        Math.abs(roller.getVoltageGoal().getSetpoint().in(Volts)));
    Logger.recordOutput("Intake/At Stow", intakeAtStow);
  }
  // #endregion

  /**
   * Sets the voltage of the top and bottom rollers of the intake subsystem. The voltage is offset
   * by the roller voltage offset stored in the robot state.
   *
   * @param voltage the voltage to set the rollers to
   * @return a command that sets the voltage of the top and bottom rollers
   */
  public Command setOverrideRollerVoltage(double voltage) {
    return Commands.runOnce(
        () -> {
          normalVoltageSetpoint.setSetpoint(Volts.of(voltage));
          overrideRoller = true;
        });
  }

  /**
   * Sets the voltage of the linkage subsystem of the intake.
   *
   * @param voltage the voltage to set the linkage to
   * @return a command that sets the voltage of the linkage
   */
  public Command setLinkageVoltage(double voltage) {
    return Commands.runOnce(() -> linkage.setVoltageGoal(Volts.of(voltage)));
  }

  public Command stopRollerOverride() {
    return Commands.runOnce(
        () -> {
          overrideRoller = false;
        });
  }

  public Command deploy() {
    // #student shared-intake-deploy-stow Set the state to INTAKE and send the linkage to the INTAKE position.
    return Commands.sequence(
        Commands.runOnce(
            () -> {
              intakeState = IntakeState.INTAKE;
              linkage.setPositionGoal(IntakeConstants.INTAKE_STATES.get(IntakeState.INTAKE));
            }));
    // #else
    // return Commands.none();
    // #endstudent
  }

  public Command stow() {
    // #student shared-intake-deploy-stow Set the state to STOW and send the linkage to the STOW position.
    return Commands.runOnce(
        () -> {
          intakeState = IntakeState.STOW;
          linkage.setPositionGoal(IntakeConstants.INTAKE_STATES.get(IntakeState.STOW));
        });
    // #else
    // return Commands.none();
    // #endstudent
  }

  public Command agitate() {
    // #student shared-intake-agitate Shake fuel loose: repeatedly swing the intake out until it pushes against something (current ~35 A), then back in until it pushes the other way (~-45 A).
    return Commands.sequence(
            Commands.runOnce(
                () -> {
                  intakeState = IntakeState.AGITATE;
                  linkage.setPositionGoal(IntakeConstants.INTAKE_STATES.get(IntakeState.AGITATE));
                  linkage.setPositionGoal(Degrees.of(168.134766 + 18.0));
                }),
            linkage
                .waitUntilLinkageAtGoal()
                .until(() -> linkage.getTorqueCurrent().isNear(Amps.of(35), Milliamps.of(500))),
            Commands.runOnce(
                () -> {
                  linkage.setPositionGoal(
                      linkage
                          .getPosition()
                          .minus(Degrees.of(168.134766 + 18.0).minus(Degrees.of(90 + 5.0))));
                }),
            linkage
                .waitUntilLinkageAtGoal()
                .until(() -> linkage.getTorqueCurrent().isNear(Amps.of(-45), Milliamps.of(500))))
        .repeatedly();
    // #else
    // return Commands.none();
    // #endstudent
  }

  public Command collect() {
    // #student shared-intake-collect Collecting = deploy, and clear any roller override, at the same time.
    return Commands.parallel(deploy(), stopRollerOverride());
    // #else
    // return Commands.none();
    // #endstudent
  }

  public Command stopCollect() {
    return stow();
  }

  public Command resetIntakeZero() {
    return Commands.runOnce(
        () -> {
          linkage.setPosition(IntakeConstants.MIN_ANGLE);
          linkage.setPositionGoal(IntakeConstants.MIN_ANGLE);
        });
  }

  public Transform3d getHopperWallTransform() {
    // 1. Calculate Current Pose
    final double currentY = Math.sin(linkage.getPosition().in(Radians)) * IntakeConstants.PIN_LENGTH;
    final double currentX0 = Math.cos(linkage.getPosition().in(Radians)) * IntakeConstants.PIN_LENGTH;
    final double currentXOff = calculateXOffset(currentY);
    Pose3d currentPose = new Pose3d(-(currentX0 + currentXOff), 0, 0, new Rotation3d(0, 0, 0));

    // 2. Calculate "Zero" Pose (at Y_MIN)
    final double zeroY = IntakeConstants.LINK_BOUNDS.MIN();
    final double zeroAngle = Math.asin(zeroY / IntakeConstants.PIN_LENGTH);
    final double zeroX0 = Math.cos(zeroAngle) * IntakeConstants.PIN_LENGTH;
    final double zeroXOff = calculateXOffset(zeroY);
    Pose3d zeroPose = new Pose3d(-(zeroX0 + zeroXOff), 0, 0, new Rotation3d(0, 0, 0));

    // 3. Return the Transform (Zero -> Current)
    return currentPose.minus(zeroPose);
  }

  /** Piecewise logic for the linkage offset */
  private double calculateXOffset(double yPos) {
    final double Y_MIN = IntakeConstants.LINK_BOUNDS.MIN();
    final double Y_PHASE_1 = IntakeConstants.LINK_BOUNDS.PHASE_1();
    final double Y_PHASE_2 = IntakeConstants.LINK_BOUNDS.PHASE_2();
    final double Y_MAX = IntakeConstants.LINK_BOUNDS.MAX();

    final double RADIUS_1 = IntakeConstants.LINK_CONST.RADIUS_1();
    final double RADIUS_2 = IntakeConstants.LINK_CONST.RADIUS_2();
    final double CENTER_OFFSET = IntakeConstants.LINK_CONST.CENTER_OFFSET();

    if (yPos <= Y_PHASE_1 && yPos >= Y_MIN) {
      return Math.sqrt(Math.pow(RADIUS_1, 2) - Math.pow(yPos, 2)) - CENTER_OFFSET;
    } else if (yPos <= Y_PHASE_2 && yPos > Y_PHASE_1) {
      return 0;
    } else if (yPos <= Y_MAX && yPos > Y_PHASE_2) {
      return Math.sqrt(Math.pow(RADIUS_2, 2) - Math.pow(yPos - Y_PHASE_2, 2)) - RADIUS_2;
    }
    return 0;
  }

  public boolean atGoal() {
    // #student shared-intake-at-goal At goal when both the linkage and the roller are.
    return linkage.atPositionGoal() && roller.atVoltageGoal();
    // #else
    // return false;
    // #endstudent
  }

  public Command waitUntilIntakeAtGoal() {
    return Commands.waitSeconds(GompeiLib.getLoopPeriod())
        .andThen(linkage.waitUntilLinkageAtGoal());
  }

  public Command incrementStowOffset() {
    return Commands.sequence(
        Commands.runOnce(() -> IntakeConstants.INTAKE_STATES.get(IntakeState.STOW).increment()),
        stow());
  }

  public Command decrementStowOffset() {
    return Commands.sequence(
        Commands.runOnce(() -> IntakeConstants.INTAKE_STATES.get(IntakeState.STOW).decrement()),
        stow());
  }

  public Command incrementCollectOffset() {
    return Commands.sequence(
        Commands.runOnce(() -> IntakeConstants.INTAKE_STATES.get(IntakeState.INTAKE).increment()),
        deploy());
  }

  public Command decrementCollectOffset() {
    return Commands.sequence(
        Commands.runOnce(() -> IntakeConstants.INTAKE_STATES.get(IntakeState.INTAKE).decrement()),
        deploy());
  }

  public Command increaseSpeedOffset() {
    return Commands.runOnce(overrideVoltageSetpoint::increment);
  }

  public Command decreaseSpeedOffset() {
    return Commands.runOnce(overrideVoltageSetpoint::decrement);
  }

  public Command defaultCommand() {
    Command defaultCommand =
        Commands.either(
            Commands.either(stopRollerOverride(), Commands.none(), this::atGoal),
            Commands.none(),
            () -> (intakeState.equals(IntakeState.STOW)));
    defaultCommand.addRequirements(this);
    return defaultCommand;
  }

  public Command linkageSysId() {
    return linkage
        .runSysId()
        .alongWith(
            Commands.run(
                () -> {
                  Logger.recordOutput("SysID/Position", linkage.getPosition().in(Rotations));
                  Logger.recordOutput(
                      "SysID/Velocity", linkage.getVelocity().in(RotationsPerSecond));
                }));
  }
}
