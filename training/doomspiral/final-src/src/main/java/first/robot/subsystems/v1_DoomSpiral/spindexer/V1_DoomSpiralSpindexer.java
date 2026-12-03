package first.robot.subsystems.v1_DoomSpiral.spindexer;

import static org.wpilib.units.Units.Volts;
import static first.robot.subsystems.v1_DoomSpiral.spindexer.V1_DoomSpiralSpindexerState.*;

import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.units.VoltageUnit;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.command2.SubsystemBase;
import edu.wpi.team190.gompeilib.core.logging.Trace;
import edu.wpi.team190.gompeilib.core.utility.Setpoint;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRoller;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIO;
import org.littletonrobotics.junction.Logger;

public class V1_DoomSpiralSpindexer extends SubsystemBase {
  private final V1_DoomSpiralSpindexerIO io;
  private final V1_DoomSpiralSpindexerIOInputsAutoLogged inputs;

  private V1_DoomSpiralSpindexerState state;
  private final Setpoint<VoltageUnit> voltageGoal;

  private final GenericRoller kicker;
  private final GenericRoller feeder;

  /**
   * Constructor for the DoomSpiral Spindexer subsystem.
   *
   * @param io the IO implementation
   */
  public V1_DoomSpiralSpindexer(
      V1_DoomSpiralSpindexerIO io,
      GenericRollerIO kickerIO,
      GenericRollerIO feederIO,
      String kickerName,
      String feederName) {
    setName("Spindexer");
    this.io = io;
    inputs = new V1_DoomSpiralSpindexerIOInputsAutoLogged();
    kicker =
        new GenericRoller(
            kickerIO, this, V1_DoomSpiralSpindexerConstants.KICKER_ROLLER_CONSTANTS, kickerName);
    feeder =
        new GenericRoller(
            feederIO, this, V1_DoomSpiralSpindexerConstants.FEEDER_ROLLER_CONSTANTS, feederName);

    state = STOP;
    voltageGoal =
        new Setpoint<>(
            Volts.zero(),
            V1_DoomSpiralSpindexerConstants.SPINDEXER_INCREMENT_VOLTAGE,
            Volts.of(-12),
            Volts.of(12));
  }

  /** Periodic method for the Spindexer subsystem. Updates inputs periodically. */
  @Override
  @Trace
  public void periodic() {
    io.updateInputs(inputs);
    Logger.processInputs(getName(), inputs);

    Logger.recordOutputMeasure(getName() + "/Voltage Goal", voltageGoal.getSetpoint());
    Logger.recordOutput(
        "Spindexer/RollerFeeder/Voltage Magnitude",
        Math.abs(feeder.getVoltageGoal().getSetpoint().baseUnitMagnitude()));
    Logger.recordOutput(
        "Spindexer/RollerFeeder/Voltage Offset",
        feeder.getVoltageGoal().getOffset().baseUnitMagnitude());
    Logger.recordOutput(
        getName() + "/Voltage Goal Magnitude",
        String.format("%.1f", Math.abs(voltageGoal.getSetpoint().baseUnitMagnitude())));
    Logger.recordOutput(
        getName() + "/Voltage Offset",
        String.format("%.1f", voltageGoal.getOffset().baseUnitMagnitude()));

    // #student spindexer-periodic Send the spindexer motor its voltage for the state: 0 when STOPped, the voltage goal otherwise. (A switch expression fits nicely.)
    io.setVoltage(
        switch (state) {
          case STOP -> 0.00;
          case OPEN_LOOP_VOLTAGE, SPINDEXER_ONLY_VOLTAGE -> voltageGoal.getNewSetpoint().in(Volts);
        });
    // #else
    // io.setVoltage(0.0);
    // #endstudent

    kicker.periodic();
    feeder.periodic();
  }

  /**
   * Gets the position of the spindexer subsystem.
   *
   * @return The position of the spindexer subsystem.
   */
  public Rotation2d getSpindexerPosition() {
    return inputs.position;
  }

  /**
   * Sets the voltage being passed into the spindexer, feeder, and kicker subsystems.
   *
   * @param spindexerVolts the voltage passed into the spindexer subsystem.
   * @param feederVolts the voltage passed into the feeder subsystem.
   * @param kickerVolts the voltage passed into the kicker subsystem.
   * @return A command that sets the specified voltage.
   */
  public Command setVoltage(double spindexerVolts, double feederVolts, double kickerVolts) {
    // #student spindexer-commands Once: open-loop state, and set the spindexer, kicker, and feeder voltages.
    return Commands.runOnce(
        () -> {
          state = OPEN_LOOP_VOLTAGE;
          voltageGoal.setSetpoint(Volts.of(spindexerVolts));
          kicker.setVoltageGoal(Volts.of(kickerVolts));
          feeder.setVoltageGoal(Volts.of(feederVolts));
        });
    // #else
    // return Commands.none();
    // #endstudent
  }

  /**
   * Sets the voltage being passed into the spindexer, feeder, and kicker subsystems.
   *
   * @param allVolts the voltage passed into the spindexer, feeder, and kicker.
   * @return A command that sets the specified voltage.
   */
  public Command setVoltage(double allVolts) {
    return setVoltage(allVolts, allVolts, allVolts);
  }

  /**
   * Sets the voltage being passed into the spindexer subsystem only.
   *
   * @param volts the voltage passed into the spindexer.
   * @return A command that sets the specified voltage.
   */
  public Command setSpindexerOnlyVoltage(double volts) {
    // #student spindexer-commands Once: spin only the spindexer; kicker and feeder at 0.
    return Commands.runOnce(
        () -> {
          state = SPINDEXER_ONLY_VOLTAGE;
          voltageGoal.setSetpoint(Volts.of(volts));
          kicker.setVoltageGoal(Volts.zero());
          feeder.setVoltageGoal(Volts.zero());
        });
    // #else
    // return Commands.none();
    // #endstudent
  }

  public Command stopSpindexer() {
    // #student spindexer-commands Once: STOP, kicker and feeder at 0.
    return Commands.runOnce(
        () -> {
          state = STOP;
          kicker.setVoltageGoal(Volts.zero());
          feeder.setVoltageGoal(Volts.zero());
        });
    // #else
    // return Commands.none();
    // #endstudent
  }

  public Command increaseSpindexerVoltage() {
    return Commands.runOnce(voltageGoal::increment);
  }

  public Command decreaseSpindexerVoltage() {
    return Commands.runOnce(voltageGoal::decrement);
  }

  public Command increaseFeederVoltage() {
    return Commands.runOnce(feeder.getVoltageGoal()::increment);
  }

  public Command decreaseFeederVoltage() {
    return Commands.runOnce(feeder.getVoltageGoal()::decrement);
  }

  public Command agitateSpindexer() {
    // #student spindexer-agitate Shake fuel loose: spindexer only, forward then backward at the agitation voltage, 0.25 s each, forever.
    return Commands.sequence(
            setSpindexerOnlyVoltage(V1_DoomSpiralSpindexerConstants.SPINDEXER_AGITATION_VOLTAGE),
            Commands.waitSeconds(0.25),
            setSpindexerOnlyVoltage(-V1_DoomSpiralSpindexerConstants.SPINDEXER_AGITATION_VOLTAGE),
            Commands.waitSeconds(0.25))
        .repeatedly();
    // #else
    // return Commands.none();
    // #endstudent
  }
}
